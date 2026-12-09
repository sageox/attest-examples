#!/usr/bin/env node
// Host-side helper for scripts/haos.sh: talks to Home Assistant OS inside the
// VM the way its own UI does. No dependencies: Node >= 22 only.
//
//   haos-fixture.mjs wait-core <origin> <seconds>       block until Core (not the landing page) serves
//   haos-fixture.mjs onboard   <origin> <owner.json>    finish onboarding over REST, write the owner
//   haos-fixture.mjs pin       <origin> <owner.json> <version>   make Core run exactly <version>
//   haos-fixture.mjs version   <origin> <owner.json>    print the running Core version
//   haos-fixture.mjs shutdown  <origin> <owner.json>    shut the whole HA OS host down cleanly
//
// `onboard` drives the REST endpoints HA's onboarding UI calls, in the order of
// its STEPS constant (user -> core_config -> analytics -> integration), like
// scripts/ha-fixture.mjs does for the containers. The owner password is
// generated here, written only to <owner.json> (mode 0600, inside the
// gitignored .ha/ dir), and never printed.
//
// `pin` and `shutdown` send the same Supervisor requests the frontend sends
// (websocket `supervisor/api`, src/data/hassio/*.ts); `pin` is what
// `ha core update --version <v>` does from the Terminal app.

import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

// Mirrors persona `jordan` (tests/bdd/acceptance/personas.md); synthetic.
const OWNER_NAME = process.env.HA_OWNER_NAME ?? 'Jordan Example';
const POLL_MS = 2_000;
// A Core update pulls a ~600 MB image over the VM's user-mode network, then
// restarts Core; 15 min covers a slow link without hiding a stuck update.
const PIN_TIMEOUT_MS = 15 * 60_000;
const PIN_ATTEMPTS = 4;
const PIN_RETRY_WAIT_MS = 30_000;
const WS_TIMEOUT_MS = 30_000;

function log(message) {
  process.stderr.write(`haos-fixture: ${message}\n`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(origin, path, { method = 'GET', token, json, form } = {}) {
  const headers = {};
  let body;
  if (token) headers.authorization = `Bearer ${token}`;
  if (json !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(json);
  }
  if (form !== undefined) {
    headers['content-type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(form).toString();
  }
  // Redirects are not followed: behind a forwarded host port the target
  // would be the wrong place.
  const response = await fetch(new URL(path, origin), { method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(20_000) });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

async function expectOk(origin, path, options) {
  const { status, data } = await request(origin, path, options);
  // Never echo the request body: the user step carries the password.
  if (status !== 200) throw new Error(`${options?.method ?? 'GET'} ${path} returned HTTP ${status}: ${JSON.stringify(data)}`);
  return data;
}

async function until(what, timeoutMs, probe) {
  const deadline = Date.now() + timeoutMs;
  let lastError = 'no response yet';
  while (Date.now() < deadline) {
    try {
      const value = await probe();
      if (value !== undefined) return value;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await sleep(POLL_MS);
  }
  throw new Error(`timed out after ${Math.round(timeoutMs / 1000)}s waiting for ${what} (last: ${lastError})`);
}

/**
 * Core is up once it serves its web manifest. HA OS's landing page (shown
 * while the Supervisor installs Core) answers on the same port but 404s
 * /manifest.json, so this never mistakes one for the other.
 */
async function waitCore(origin, seconds) {
  await until(`${origin} Home Assistant Core`, seconds * 1000, async () => {
    const { status } = await request(origin, '/manifest.json');
    return status === 200 ? true : undefined;
  });
  log(`ready: origin=${origin} core=serving`);
}

async function onboard(origin, ownerPath) {
  const { status, data: steps } = await request(origin, '/api/onboarding');
  if (status !== 200 || !Array.isArray(steps) || steps.every((step) => step.done)) {
    throw new Error(`${origin} is already onboarded but its credentials are gone; run scripts/haos.sh down, then up`);
  }
  // HA's frontend uses its own origin as the IndieAuth client id.
  const clientId = new URL('/', origin).href;
  const redirectUri = new URL('/?auth_callback=1', origin).href;
  const owner = {
    name: OWNER_NAME,
    // Lowercase alphanumerics: HA rejects usernames that change when normalized.
    username: `owner${randomBytes(3).toString('hex')}`,
    password: randomBytes(18).toString('base64url'),
  };
  // Written before the user exists, so an interrupted run never strands an
  // owner whose password nobody kept.
  writeFileSync(ownerPath, `${JSON.stringify(owner, null, 2)}\n`, { mode: 0o600 });
  const { auth_code: code } = await expectOk(origin, '/api/onboarding/users', {
    method: 'POST',
    json: { ...owner, client_id: clientId, language: 'en' },
  });
  const tokens = await expectOk(origin, '/auth/token', { method: 'POST', form: { grant_type: 'authorization_code', code, client_id: clientId } });
  const token = tokens.access_token;
  await expectOk(origin, '/api/onboarding/core_config', { method: 'POST', token, json: {} });
  await expectOk(origin, '/api/onboarding/analytics', { method: 'POST', token, json: {} });
  await expectOk(origin, '/api/onboarding/integration', { method: 'POST', token, json: { client_id: clientId, redirect_uri: redirectUri } });
  const config = await expectOk(origin, '/api/config', { token });
  log(`ready: origin=${origin} state=onboarded version=${config.version} owner=${owner.username}`);
}

/** Sign in through the login flow the frontend uses; returns an access token. */
async function signIn(origin, ownerPath) {
  const { username, password } = JSON.parse(readFileSync(ownerPath, 'utf8'));
  const clientId = new URL('/', origin).href;
  const flow = await expectOk(origin, '/auth/login_flow', {
    method: 'POST',
    json: { client_id: clientId, handler: ['homeassistant', null], redirect_uri: new URL('/?auth_callback=1', origin).href },
  });
  const step = await expectOk(origin, `/auth/login_flow/${flow.flow_id}`, { method: 'POST', json: { client_id: clientId, username, password } });
  if (step.type !== 'create_entry') throw new Error(`owner sign-in was refused (step=${step.type})`);
  const tokens = await expectOk(origin, '/auth/token', { method: 'POST', form: { grant_type: 'authorization_code', code: step.result, client_id: clientId } });
  return tokens.access_token;
}

/** A minimal client for HA's websocket API (Node >= 22 ships WebSocket). */
async function openWebsocket(origin, token) {
  const url = new URL('/api/websocket', origin);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(url);
  const pending = new Map();
  let authResolve;
  const authenticated = new Promise((resolve, reject) => {
    authResolve = { resolve, reject };
  });
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data));
    if (message.type === 'auth_required') socket.send(JSON.stringify({ type: 'auth', access_token: token }));
    else if (message.type === 'auth_ok') authResolve.resolve();
    else if (message.type === 'auth_invalid') authResolve.reject(new Error('websocket: authentication failed'));
    else if (message.type === 'result' && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  });
  socket.addEventListener('error', () => authResolve.reject(new Error(`websocket: could not connect to ${url.href}`)), { once: true });
  await authenticated;
  let id = 0;
  return {
    call(command, timeoutMs = WS_TIMEOUT_MS) {
      id += 1;
      const mine = id;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(mine);
          reject(new Error(`websocket: no reply to ${command.type} within ${timeoutMs} ms`));
        }, timeoutMs);
        pending.set(mine, (reply) => {
          clearTimeout(timer);
          if (!reply.success) reject(new Error(`${command.type} failed: ${reply.error?.code ?? 'unknown'} ${reply.error?.message ?? ''}`));
          else resolve(reply.result);
        });
        socket.send(JSON.stringify({ id: mine, ...command }));
      });
    },
    close() {
      socket.close();
    },
  };
}

async function supervisor(origin, ownerPath, endpoint, method = 'get', data = undefined) {
  const ws = await openWebsocket(origin, await signIn(origin, ownerPath));
  try {
    return await ws.call({ type: 'supervisor/api', endpoint, method, ...(data ? { data } : {}) });
  } finally {
    ws.close();
  }
}

async function coreVersion(origin, ownerPath) {
  const token = await signIn(origin, ownerPath);
  const config = await expectOk(origin, '/api/config', { token });
  return config.version;
}

async function pin(origin, ownerPath, version) {
  const running = await coreVersion(origin, ownerPath);
  if (running === version) {
    log(`ready: origin=${origin} core=${running} pinned=yes`);
    return;
  }
  log(`pinning: origin=${origin} core=${running} target=${version}`);
  // The request returns once the update finishes or fails; Core restarts in
  // between, which drops this socket. Either way the poll below is the verdict.
  // On a first boot the Supervisor can still be running Core's own install job
  // ("Another job is running for job group home_assistant_core"), which makes
  // the first request fail at once. Ask again a few times, 30 s apart, before
  // settling into the long poll.
  for (let attempt = 1; attempt <= PIN_ATTEMPTS; attempt += 1) {
    await supervisor(origin, ownerPath, '/core/update', 'post', { version, backup: false }).catch((error) => {
      log(`pinning: update request ${attempt}/${PIN_ATTEMPTS} ended early (${error instanceof Error ? error.message : error}); polling the running version`);
    });
    const settled = await until(`Core ${version}`, attempt === PIN_ATTEMPTS ? PIN_TIMEOUT_MS : PIN_RETRY_WAIT_MS, async () => ((await coreVersion(origin, ownerPath)) === version ? true : undefined)).catch(() => undefined);
    if (settled !== undefined) break;
    if (attempt === PIN_ATTEMPTS) throw new Error(`Core did not reach ${version} after ${PIN_ATTEMPTS} update requests`);
  }
  log(`ready: origin=${origin} core=${version} pinned=yes`);
}

async function shutdown(origin, ownerPath) {
  // The host goes away mid-request; a dropped socket is the expected answer.
  await supervisor(origin, ownerPath, '/host/shutdown', 'post').catch(() => undefined);
  log(`shutdown: origin=${origin} requested`);
}

const [command, origin, arg1, arg2] = process.argv.slice(2);
try {
  if (command === 'wait-core' && origin) await waitCore(origin, Number(arg1 ?? 600));
  else if (command === 'onboard' && origin && arg1) await onboard(origin, arg1);
  else if (command === 'pin' && origin && arg1 && arg2) await pin(origin, arg1, arg2);
  else if (command === 'version' && origin && arg1) process.stdout.write(`${await coreVersion(origin, arg1)}\n`);
  else if (command === 'shutdown' && origin && arg1) await shutdown(origin, arg1);
  else {
    log('usage: haos-fixture.mjs wait-core <origin> <s> | onboard <origin> <owner.json> | pin <origin> <owner.json> <v> | version <origin> <owner.json> | shutdown <origin> <owner.json>');
    process.exit(64);
  }
} catch (error) {
  log(`failed: command=${command} origin=${origin} error=${error instanceof Error ? error.message : error}`);
  process.exit(1);
}

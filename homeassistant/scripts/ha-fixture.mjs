#!/usr/bin/env node
// Host-side fixture helper for scripts/ha.sh. No dependencies: Node >= 22 only.
//
//   ha-fixture.mjs wait-fresh <origin>              block until onboarding is servable
//   ha-fixture.mjs probe      <origin>              print "fresh" or "onboarded" once HA answers
//   ha-fixture.mjs onboard    <origin> <out.json>   finish onboarding over REST
//   ha-fixture.mjs household  <origin> <state-dir>  add Casey + the observer token (idempotent)
//   ha-fixture.mjs seed       <origin> <state-dir>  give "ready" a past: energy, history, a tracked person (idempotent)
//
// `onboard` drives the same REST endpoints HA's own onboarding UI calls
// (homeassistant/components/onboarding/views.py), in the order of its STEPS
// constant: user -> core_config -> analytics -> integration. The owner's
// password is generated here, written only to <out.json> (mode 0600, inside
// the gitignored .ha/ dir), and never printed.
//
// `household` signs in as the owner and makes the rest of the household with
// the websocket commands HA's own Settings > People "Add person" + "Allow
// login" flow sends (frontend src/data/user.ts, src/data/auth.ts, person):
// config/auth/create -> config/auth_provider/homeassistant/create ->
// person/create. It also mints one long-lived access token for the owner
// (auth/long_lived_access_token) that the ha-ui executor uses for read-only
// REST observation. Every secret lands in a 0600 file and is never printed.

import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The fixture owner the "ready" slot is onboarded with. Mirrors persona
// `jordan` in tests/bdd/acceptance/personas.md; synthetic, not a real person.
const OWNER_NAME = process.env.HA_OWNER_NAME ?? 'Jordan Example';
// The household member without admin rights. Mirrors persona `casey`.
const MEMBER_NAME = process.env.HA_MEMBER_NAME ?? 'Casey Example';
// HA's non-admin group: what "Administrator" off means in the Add user dialog.
const MEMBER_GROUP = 'system-users';
// Shown in the owner's Profile > Security > Long-lived access tokens.
const OBSERVER_TOKEN_NAME = 'Attest observer (read-only)';
// Days. It dies with the container long before this; HA requires a lifespan.
const OBSERVER_TOKEN_DAYS = 3650;
const WS_TIMEOUT_MS = 30_000;

// HA's first boot (pip-free, but it still sets up ~40 default integrations)
// takes 20-60 s on a laptop; 180 s leaves room for a cold image cache.
const READY_TIMEOUT_MS = 180_000;
const POLL_MS = 1_000;

function log(message) {
  process.stderr.write(`ha-fixture: ${message}\n`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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
  const response = await fetch(new URL(path, origin), { method, headers, body });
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
  if (status !== 200) {
    // Never echo the request body: the user step carries the password.
    throw new Error(`${options?.method ?? 'GET'} ${path} returned HTTP ${status}: ${JSON.stringify(data)}`);
  }
  return data;
}

/** Poll until `probe` returns a non-undefined value or the deadline passes. */
async function until(what, probe) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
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
  throw new Error(`timed out after ${READY_TIMEOUT_MS / 1000}s waiting for ${what} (last: ${lastError})`);
}

/** The onboarding step list, once HA's onboarding component is serving it. */
async function onboardingSteps(origin) {
  const { status, data } = await request(origin, '/api/onboarding');
  if (status === 200 && Array.isArray(data)) return data;
  // 401 is HA's answer once onboarding is complete.
  if (status === 401) return [];
  return undefined;
}

async function waitFresh(origin) {
  const steps = await until(`${origin} onboarding API`, () => onboardingSteps(origin));
  const userStep = steps.find((step) => step.step === 'user');
  if (!userStep || userStep.done) {
    throw new Error(`${origin} is not a fresh install (user step already done); run scripts/ha.sh reset`);
  }
  log(`ready: origin=${origin} state=fresh`);
}

/** "fresh" when nobody has started onboarding, else "onboarded"; waits for HA to answer either way. */
async function probe(origin) {
  const steps = await until(`${origin} onboarding API`, () => onboardingSteps(origin));
  const userStep = steps.find((step) => step.step === 'user');
  process.stdout.write(userStep && !userStep.done ? 'fresh\n' : 'onboarded\n');
}

async function onboard(origin, outPath) {
  const steps = await until(`${origin} onboarding API`, () => onboardingSteps(origin));
  if (steps.length === 0 || steps.every((step) => step.done)) {
    throw new Error(`${origin} is already onboarded but its credentials are gone; run scripts/ha.sh reset`);
  }

  // HA's frontend uses its own origin as the IndieAuth client id; the
  // integration step requires the redirect URI to share that host.
  const clientId = new URL('/', origin).href;
  const redirectUri = new URL('/?auth_callback=1', origin).href;
  const owner = {
    name: OWNER_NAME,
    // Lowercase alphanumerics: HA rejects usernames that change when normalized.
    username: `owner${randomBytes(3).toString('hex')}`,
    password: randomBytes(18).toString('base64url'),
  };

  const { auth_code: userCode } = await expectOk(origin, '/api/onboarding/users', {
    method: 'POST',
    json: { ...owner, client_id: clientId, language: 'en' },
  });
  const tokens = await expectOk(origin, '/auth/token', {
    method: 'POST',
    form: { grant_type: 'authorization_code', code: userCode, client_id: clientId },
  });
  const token = tokens.access_token;
  await expectOk(origin, '/api/onboarding/core_config', { method: 'POST', token, json: {} });
  await expectOk(origin, '/api/onboarding/analytics', { method: 'POST', token, json: {} });
  await expectOk(origin, '/api/onboarding/integration', {
    method: 'POST',
    token,
    json: { client_id: clientId, redirect_uri: redirectUri },
  });

  // Written before the entity wait so a slow demo setup never strands an
  // onboarded instance whose password nobody kept.
  writeFileSync(outPath, `${JSON.stringify(owner, null, 2)}\n`, { mode: 0o600 });

  // The demo integration sets itself up through an import flow after boot;
  // scenarios need its lights to exist, not merely the integration to load.
  const lights = await until(`${origin} demo light entities`, async () => {
    const states = await expectOk(origin, '/api/states', { token });
    const found = states.filter((entity) => entity.entity_id.startsWith('light.'));
    return found.length > 0 ? found.length : undefined;
  });
  const config = await expectOk(origin, '/api/config', { token });
  log(`ready: origin=${origin} state=onboarded version=${config.version} lights=${lights} owner=${owner.username}`);
}

function writeSecret(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
}

/** Sign in through the login flow the frontend uses; returns an access token. */
async function signIn(origin, { username, password }) {
  const clientId = new URL('/', origin).href;
  const flow = await expectOk(origin, '/auth/login_flow', {
    method: 'POST',
    json: { client_id: clientId, handler: ['homeassistant', null], redirect_uri: new URL('/?auth_callback=1', origin).href },
  });
  const step = await expectOk(origin, `/auth/login_flow/${flow.flow_id}`, {
    method: 'POST',
    json: { client_id: clientId, username, password },
  });
  if (step.type !== 'create_entry') throw new Error(`owner sign-in was refused (step=${step.type}, errors=${JSON.stringify(step.errors ?? {})})`);
  const tokens = await expectOk(origin, '/auth/token', {
    method: 'POST',
    form: { grant_type: 'authorization_code', code: step.result, client_id: clientId },
  });
  return tokens.access_token;
}

/**
 * A minimal client for HA's websocket API: authenticate, then send commands one
 * at a time. Node >= 22 ships a browser-compatible global WebSocket.
 */
async function openWebsocket(origin, token) {
  const url = new URL('/api/websocket', origin);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(url);
  const inbox = [];
  const waiters = [];
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data));
    const waiter = waiters.shift();
    if (waiter) waiter(message);
    else inbox.push(message);
  });
  const next = () =>
    new Promise((resolve, reject) => {
      if (inbox.length > 0) return resolve(inbox.shift());
      const timer = setTimeout(() => reject(new Error(`websocket: no reply within ${WS_TIMEOUT_MS} ms`)), WS_TIMEOUT_MS);
      waiters.push((message) => {
        clearTimeout(timer);
        resolve(message);
      });
    });
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error(`websocket: could not connect to ${url.href}`)), { once: true });
  });
  if ((await next()).type !== 'auth_required') throw new Error('websocket: expected auth_required');
  socket.send(JSON.stringify({ type: 'auth', access_token: token }));
  const auth = await next();
  if (auth.type !== 'auth_ok') throw new Error(`websocket: authentication failed (${auth.type})`);

  let id = 0;
  return {
    async call(command) {
      id += 1;
      socket.send(JSON.stringify({ id, ...command }));
      // Commands are sent one at a time and HA subscribes us to nothing, so
      // the next message is this command's result.
      const reply = await next();
      if (reply.id !== id || reply.type !== 'result') throw new Error(`websocket: unexpected reply to ${command.type}`);
      if (!reply.success) throw new Error(`${command.type} failed: ${reply.error?.code ?? 'unknown'} ${reply.error?.message ?? ''}`);
      return reply.result;
    },
    close() {
      socket.close();
    },
  };
}

/**
 * Make sure the household member exists exactly once. Credentials are written
 * BEFORE anything is created, so an interrupted run never strands a user whose
 * password nobody kept; a re-run reconciles against what HA already has.
 */
async function ensureMember(ws, memberPath) {
  const member = existsSync(memberPath)
    ? JSON.parse(readFileSync(memberPath, 'utf8'))
    : {
        name: MEMBER_NAME,
        // Lowercase alphanumerics: HA rejects usernames that change when normalized.
        username: `member${randomBytes(3).toString('hex')}`,
        password: randomBytes(18).toString('base64url'),
      };
  writeSecret(memberPath, member);

  const users = await ws.call({ type: 'config/auth/list' });
  let user = users.find((candidate) => candidate.username === member.username);
  if (!user) {
    ({ user } = await ws.call({ type: 'config/auth/create', name: member.name, group_ids: [MEMBER_GROUP], local_only: false }));
    await ws.call({
      type: 'config/auth_provider/homeassistant/create',
      user_id: user.id,
      username: member.username,
      password: member.password,
    });
  }
  if (user.group_ids?.includes('system-admin')) throw new Error(`user ${member.username} is an administrator; run scripts/ha.sh reset`);

  const people = await ws.call({ type: 'person/list' });
  const linked = [...(people.storage ?? []), ...(people.config ?? [])].some((person) => person.user_id === user.id);
  if (!linked) await ws.call({ type: 'person/create', name: member.name, user_id: user.id });
  return member;
}

/** One long-lived owner token for read-only REST observation; re-minted if HA no longer accepts it. */
async function ensureObserverToken(origin, ws, observerPath) {
  if (existsSync(observerPath)) {
    const { token } = JSON.parse(readFileSync(observerPath, 'utf8'));
    const { status } = await request(origin, '/api/', { token });
    if (status === 200) return;
  }
  const token = await ws.call({ type: 'auth/long_lived_access_token', client_name: OBSERVER_TOKEN_NAME, lifespan: OBSERVER_TOKEN_DAYS });
  writeSecret(observerPath, { token });
}

// --- Seeded data -------------------------------------------------------------
//
// A fresh container has no past: no energy used yesterday, no history before
// it booted, nobody's phone reporting where they are. `seed` gives `ready`
// that past through Home Assistant's own APIs, never its config: the
// recorder's `recorder/import_statistics` (what HA's statistics importers
// use), `device_tracker.see` (what a phone or router integration reports
// through) and `person/*` (Settings > People). Every value is a function of
// the hour it belongs to, so re-running `seed` rewrites identical rows; the
// documented names and numbers live in the ha-bdd-author skill.

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
// Fourteen days covers "this week" and "the week before" on any weekday.
const SEED_DAYS = 14;
// Per hour of the day (UTC), so any 24 consecutive hours hold each value
// exactly once and every day totals the same whatever the home's time zone.
// Grid: 12.0 kWh a day, an evening peak. Solar: 8.0 kWh a day, around noon.
// Gas: 3.6 m³ a day, mornings and evenings.
const GRID_KWH = [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.6, 0.6, 0.6, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 1.0, 1.0, 1.0, 1.0, 1.0, 0.5, 0.5];
const SOLAR_KWH = [0, 0, 0, 0, 0, 0, 0, 0, 0.2, 0.5, 0.8, 1.1, 1.4, 1.4, 1.1, 0.8, 0.5, 0.2, 0, 0, 0, 0, 0, 0];
const GAS_M3 = [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.4, 0.4, 0.4, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2];
// Water, litres: the garden is watered mornings and evenings (120 L a day),
// the pool pump tops up around midday (80 L), and the house meter counts both
// plus the home's own use (200 L), since both are fed from the house supply.
const GARDEN_L = [0, 0, 0, 0, 0, 0, 30, 30, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 30, 0, 0, 0];
const POOL_L = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 15, 15, 15, 15, 10, 0, 0, 0, 0, 0, 0, 0, 0];
const HOME_L = [2, 1, 1, 1, 1, 4, 20, 25, 15, 6, 6, 8, 10, 8, 6, 6, 8, 12, 18, 16, 12, 8, 4, 2];
const HOUSE_L = HOME_L.map((home, hour) => home + GARDEN_L[hour] + POOL_L[hour]);
// The demo's meters the energy rows belong to ("Total energy 1", "Total
// energy 2", "Total gas 1"). Total energy 2 counts in MWh, so solar is
// recorded in MWh and HA converts it back for display.
const METERS = [
  { statistic_id: 'sensor.total_energy_kwh', unit: 'kWh', unit_class: 'energy', perHour: GRID_KWH, scale: 1 },
  { statistic_id: 'sensor.total_energy_mwh', unit: 'MWh', unit_class: 'energy', perHour: SOLAR_KWH, scale: 1 / 1000 },
  { statistic_id: 'sensor.total_gas_m3', unit: 'm³', unit_class: 'volume', perHour: GAS_M3, scale: 1 },
  // Template sensors in ha/config/ready/configuration.yaml.
  { statistic_id: 'sensor.house_water_meter', unit: 'L', unit_class: 'volume', perHour: HOUSE_L, scale: 1 },
  { statistic_id: 'sensor.garden_water_meter', unit: 'L', unit_class: 'volume', perHour: GARDEN_L, scale: 1 },
  { statistic_id: 'sensor.pool_water_meter', unit: 'L', unit_class: 'volume', perHour: POOL_L, scale: 1 },
];
// Energy statistics with no entity behind them ("external" statistics, the
// kind a utility importer writes): they show in the Energy settings' pickers
// by name and in the dashboard like any meter, but nothing else can claim or
// change them, and the recorder never overwrites their rows. They are the
// breaker, home-meter and inverter-export cases of the Energy docs. kWh per
// day, whole numbers in the cents so totals read back exactly.
//   Workshop breaker 12.0 (0.5/h)   Table saw 4.8 (0.2/h)   Whole-home meter 30.0 (1.25/h)
//   Low home meter 4.8 (0.2/h)      Inverter export 2.0 (a quarter of the solar hour)
const FLAT = (perHour) => Array.from({ length: 24 }, () => perHour);
const EXTERNAL_METERS = [
  { statistic_id: 'attest:workshop_breaker', name: 'Workshop breaker', unit: 'kWh', unit_class: 'energy', perHour: FLAT(0.5), scale: 1 },
  { statistic_id: 'attest:table_saw', name: 'Table saw', unit: 'kWh', unit_class: 'energy', perHour: FLAT(0.2), scale: 1 },
  { statistic_id: 'attest:whole_home_meter', name: 'Whole-home meter', unit: 'kWh', unit_class: 'energy', perHour: FLAT(1.25), scale: 1 },
  { statistic_id: 'attest:low_home_meter', name: 'Low home meter', unit: 'kWh', unit_class: 'energy', perHour: FLAT(0.2), scale: 1 },
  { statistic_id: 'attest:inverter_export', name: 'Inverter export', unit: 'kWh', unit_class: 'energy', perHour: SOLAR_KWH.map((kwh) => Math.round(kwh * 0.25 * 1e6) / 1e6), scale: 1 },
];
// "Outside Temperature": hourly mean 9.0 °C at 03:00 to 19.0 °C at 15:00
// (UTC), min and max half a degree either side.
const TEMPERATURE_ID = 'sensor.outside_temperature';
const temperatureAt = (hour) => Math.round((14 + 5 * Math.cos((2 * Math.PI * (hour - 15)) / 24)) * 10) / 10;
// A household member with a phone, so the Map has someone to show. Not a
// persona: nobody signs in as Taylor, and no login is created.
const SEEDED_PERSON = 'Taylor Example';
const SEEDED_TRACKER = { dev_id: 'taylors_phone', host_name: "Taylor's phone" };
// Meters. Well inside the home zone's 100 m radius, so Taylor reads as home.
const SEEDED_GPS_ACCURACY = 10;
const SEED_CHECK_TIMEOUT_MS = 30_000;

const round6 = (value) => Math.round(value * 1e6) / 1e6;

/**
 * The meter's running total at the END of the hour starting at `start`,
 * counted from `anchor` (both on the hour). A statistics row's `sum` is the
 * total at the end of its hour, and HA reads use as the difference between
 * rows; anchoring at the first seeded hour means the first row holds only
 * that hour's use, with no spike at the start of the data.
 */
function meterSum(meter, anchor, start) {
  const days = Math.floor((start - anchor) / DAY_MS);
  const daily = meter.perHour.reduce((total, value) => total + value, 0);
  let sum = days * daily;
  const fromHour = new Date(anchor).getUTCHours();
  // Hours of the partial day after the last whole day, wrapping past midnight.
  const hoursIntoDay = Math.round((start - anchor - days * DAY_MS) / HOUR_MS);
  for (let i = 0; i <= hoursIntoDay; i += 1) sum += meter.perHour[(fromHour + i) % 24];
  return round6(sum * meter.scale);
}

/** Where the seeded hours begin: chosen once per instance and kept, so every re-seed writes the same rows. */
function seedAnchor(stateDir, now) {
  const path = join(stateDir, 'seed.json');
  if (existsSync(path)) {
    const { anchor } = JSON.parse(readFileSync(path, 'utf8'));
    if (Number.isInteger(anchor) && anchor % HOUR_MS === 0) return anchor;
  }
  const anchor = Math.floor(now / HOUR_MS) * HOUR_MS - SEED_DAYS * DAY_MS;
  writeFileSync(path, `${JSON.stringify({ anchor, startsAt: new Date(anchor).toISOString() }, null, 2)}\n`);
  return anchor;
}

async function seedStatistics(ws, anchor, now) {
  // Up to the last completed hour, overwriting what the recorder compiled
  // since boot: a meter's sum must never step back between two rows, or the
  // Energy dashboard shows negative use. Every row's `state` is 0, the
  // reading the demo meters hold. The recorder does NOT continue from these
  // rows, though: it continues from its own 5-minute rows, which
  // alignShortTerm moves onto the seeded totals afterwards.
  const lastHour = Math.floor(now / HOUR_MS) * HOUR_MS - HOUR_MS;
  const hours = [];
  for (let start = anchor; start <= lastHour; start += HOUR_MS) hours.push(start);
  for (const meter of METERS) {
    await ws.call({
      type: 'recorder/import_statistics',
      metadata: { statistic_id: meter.statistic_id, source: 'recorder', name: null, has_sum: true, mean_type: 0, unit_class: meter.unit_class, unit_of_measurement: meter.unit },
      stats: hours.map((start) => ({ start: new Date(start).toISOString(), state: 0, sum: meterSum(meter, anchor, start) })),
    });
  }
  for (const meter of EXTERNAL_METERS) {
    await ws.call({
      type: 'recorder/import_statistics',
      metadata: { statistic_id: meter.statistic_id, source: 'attest', name: meter.name, has_sum: true, mean_type: 0, unit_class: meter.unit_class, unit_of_measurement: meter.unit },
      stats: hours.map((start) => ({ start: new Date(start).toISOString(), state: 0, sum: meterSum(meter, anchor, start) })),
    });
  }
  // Temperature: whole days before today (UTC) only, so the hours the
  // recorder measured itself today stay as measured.
  const today = Math.floor(now / DAY_MS) * DAY_MS;
  const past = hours.filter((start) => start < today);
  await ws.call({
    type: 'recorder/import_statistics',
    metadata: { statistic_id: TEMPERATURE_ID, source: 'recorder', name: null, has_sum: false, mean_type: 1, unit_class: 'temperature', unit_of_measurement: '°C' },
    stats: past.map((start) => {
      const mean = temperatureAt(new Date(start).getUTCHours());
      return { start: new Date(start).toISOString(), mean, min: round6(mean - 0.5), max: round6(mean + 0.5) };
    }),
  });
  return { energyRows: hours.length, temperatureRows: past.length, today, lastHour };
}

/**
 * The import is queued on the recorder's thread; read yesterday back until it
 * shows, so `up` fails loudly instead of handing scenarios an empty past.
 */
async function checkStatistics(ws, today) {
  const yesterday = { start_time: new Date(today - DAY_MS).toISOString(), end_time: new Date(today).toISOString() };
  const ids = [...METERS.map((meter) => meter.statistic_id), ...EXTERNAL_METERS.map((meter) => meter.statistic_id), TEMPERATURE_ID];
  const deadline = Date.now() + SEED_CHECK_TIMEOUT_MS;
  let totals = null;
  while (Date.now() < deadline) {
    const rows = await ws.call({ type: 'recorder/statistics_during_period', ...yesterday, statistic_ids: ids, period: 'hour', types: ['change', 'mean'] });
    const change = (id) => round6((rows[id] ?? []).reduce((total, row) => total + (row.change ?? 0), 0));
    const means = (rows[TEMPERATURE_ID] ?? []).map((row) => row.mean);
    totals = {
      grid_kwh: change('sensor.total_energy_kwh'),
      solar_mwh: change('sensor.total_energy_mwh'),
      gas_m3: change('sensor.total_gas_m3'),
      house_l: change('sensor.house_water_meter'),
      garden_l: change('sensor.garden_water_meter'),
      pool_l: change('sensor.pool_water_meter'),
      temperature_hours: means.length,
      external: Object.fromEntries(EXTERNAL_METERS.map((meter) => [meter.statistic_id, change(meter.statistic_id)])),
    };
    const externalOk = EXTERNAL_METERS.every((meter) => totals.external[meter.statistic_id] === round6(meter.perHour.reduce((total, value) => total + value, 0)));
    const water = totals.house_l === 400 && totals.garden_l === 120 && totals.pool_l === 80;
    if (totals.grid_kwh === 12 && totals.solar_mwh === 0.008 && totals.gas_m3 === 3.6 && water && externalOk && totals.temperature_hours === 24) return totals;
    await sleep(POLL_MS);
  }
  throw new Error(`seeded statistics did not read back for yesterday within ${SEED_CHECK_TIMEOUT_MS / 1000}s (last: ${JSON.stringify(totals)})`);
}

// The recorder's first 5-minute compile runs at the next :00/:05/... tick
// (plus 10 s) after boot, so a just-booted instance waits at most this long.
const SHORT_TERM_WAIT_MS = 6 * 60_000;
const SHORT_TERM_POLL_MS = 5_000;

/** A meter's 5-minute statistics rows of the last two hours, oldest first. */
async function shortTermRows(ws, statisticId) {
  const rows = await ws.call({
    type: 'recorder/statistics_during_period',
    start_time: new Date(Date.now() - 2 * HOUR_MS).toISOString(),
    statistic_ids: [statisticId],
    period: '5minute',
    types: ['sum'],
  });
  return rows[statisticId] ?? [];
}

/** The newest 5-minute statistics row of a meter, or undefined while there is none. */
async function latestShortTerm(ws, statisticId) {
  const list = await shortTermRows(ws, statisticId);
  return list.length ? list[list.length - 1] : undefined;
}

/**
 * Continue each meter's live statistics from the seeded total.
 *
 * The recorder compiles a meter every 5 minutes from its own newest 5-minute
 * row, and the hourly row is the last
 * 5-minute row of the hour. Imported hourly rows never reach that table, so
 * without this the first hourly compile after seeding wrote the recorder's own
 * small total (0 for the demo meters) right after the seeded one: "Total
 * energy 1" fell by its whole seeded total (168 kWh) and today's and this
 * week's totals went negative. This moves the recorder's 5-minute totals up
 * by the difference, with the same `recorder/adjust_sum_statistics` command
 * Developer tools > Statistics uses to fix a meter, starting at its newest
 * 5-minute row: that row and later ones only, never a seeded hourly row (the
 * newest 5-minute row always starts after the last seeded hour).
 *
 * Only ever upward: a recorder total already at or past the seeded one holds
 * real use since (the demo meters count up every 5 minutes, and a re-seed
 * rewrites the hours compiled since with the seeded pattern), and moving it
 * down would make the 5-minute rows step back. Re-seeding (every `up`) runs
 * this again; a just-booted instance first waits for the recorder's first
 * 5-minute rows.
 */
async function alignShortTerm(ws, meters, lastHour) {
  const aligned = [];
  for (const { meter, total } of meters) {
    const deadline = Date.now() + SHORT_TERM_WAIT_MS;
    let latest = await latestShortTerm(ws, meter.statistic_id);
    if (!latest) log(`seed: waiting up to ${SHORT_TERM_WAIT_MS / 60_000} min for the recorder's first 5-minute row of ${meter.statistic_id}`);
    while (!latest && Date.now() < deadline) {
      await sleep(SHORT_TERM_POLL_MS);
      latest = await latestShortTerm(ws, meter.statistic_id);
    }
    if (!latest) throw new Error(`the recorder wrote no 5-minute statistics for ${meter.statistic_id} within ${SHORT_TERM_WAIT_MS / 60_000} min; is the entity there?`);
    if (latest.start <= lastHour) {
      throw new Error(`${meter.statistic_id}: the newest 5-minute row (${new Date(latest.start).toISOString()}) is not after the last seeded hour; the recorder is behind, try again`);
    }
    const adjustment = Math.max(0, round6(total - (latest.sum ?? 0)));
    if (adjustment > 0) {
      await ws.call({
        type: 'recorder/adjust_sum_statistics',
        statistic_id: meter.statistic_id,
        start_time: new Date(latest.start).toISOString(),
        adjustment,
        adjustment_unit_of_measurement: meter.unit,
      });
    }
    // The adjustment is queued on the recorder's thread; read it back.
    const settled = await until(`${meter.statistic_id} to continue from the seeded total`, async () => {
      const row = (await shortTermRows(ws, meter.statistic_id)).find((candidate) => candidate.start === latest.start);
      return row && row.sum >= total - 1e-6 ? row : undefined;
    });
    aligned.push(`${meter.statistic_id}=+${adjustment}@${new Date(settled.start).toISOString().slice(11, 16)}`);
  }
  return aligned;
}

/** Taylor's phone reports at home, and Taylor is a person tracked by it. */
async function seedPerson(ws) {
  const config = await ws.call({ type: 'get_config' });
  await ws.call({
    type: 'call_service',
    domain: 'device_tracker',
    service: 'see',
    service_data: { ...SEEDED_TRACKER, gps: [config.latitude, config.longitude], gps_accuracy: SEEDED_GPS_ACCURACY },
  });
  const trackerId = `device_tracker.${SEEDED_TRACKER.dev_id}`;
  const people = await ws.call({ type: 'person/list' });
  const person = (people.storage ?? []).find((candidate) => candidate.name === SEEDED_PERSON);
  if (!person) {
    await ws.call({ type: 'person/create', name: SEEDED_PERSON, user_id: null, device_trackers: [trackerId], picture: null });
  } else if (!(person.device_trackers ?? []).includes(trackerId)) {
    await ws.call({
      type: 'person/update',
      person_id: person.id,
      name: person.name,
      user_id: person.user_id ?? null,
      picture: person.picture ?? null,
      device_trackers: [...(person.device_trackers ?? []), trackerId],
    });
  }
  const state = await until(`${SEEDED_PERSON} at home`, async () => {
    const states = await ws.call({ type: 'get_states' });
    const found = states.find((entity) => entity.entity_id.startsWith('person.') && entity.attributes.friendly_name === SEEDED_PERSON);
    return found?.state === 'home' ? found.state : undefined;
  });
  return { trackerId, state };
}

async function seed(origin, stateDir) {
  const ownerPath = join(stateDir, 'owner.json');
  if (!existsSync(ownerPath)) throw new Error(`${ownerPath} is missing; run scripts/ha.sh reset`);
  const owner = JSON.parse(readFileSync(ownerPath, 'utf8'));
  const ws = await openWebsocket(origin, await signIn(origin, owner));
  try {
    const now = Date.now();
    const anchor = seedAnchor(stateDir, now);
    const { energyRows, temperatureRows, today, lastHour } = await seedStatistics(ws, anchor, now);
    const yesterday = await checkStatistics(ws, today);
    const aligned = await alignShortTerm(ws, METERS.map((meter) => ({ meter, total: meterSum(meter, anchor, lastHour) })), lastHour);
    const person = await seedPerson(ws);
    log(
      `seeded: origin=${origin} from=${new Date(anchor).toISOString()} energy_rows=${energyRows} temperature_rows=${temperatureRows} ` +
        `yesterday_grid_kwh=${yesterday.grid_kwh} yesterday_solar_mwh=${yesterday.solar_mwh} yesterday_gas_m3=${yesterday.gas_m3} ` +
        `yesterday_water_l=house:${yesterday.house_l},garden:${yesterday.garden_l},pool:${yesterday.pool_l} ` +
        `live_continues_from_seed=${aligned.join(',')} tracker=${person.trackerId} person="${SEEDED_PERSON}" state=${person.state}`,
    );
  } finally {
    ws.close();
  }
}

async function household(origin, stateDir) {
  const ownerPath = join(stateDir, 'owner.json');
  if (!existsSync(ownerPath)) throw new Error(`${ownerPath} is missing; run scripts/ha.sh reset`);
  const owner = JSON.parse(readFileSync(ownerPath, 'utf8'));
  const ws = await openWebsocket(origin, await signIn(origin, owner));
  try {
    const member = await ensureMember(ws, join(stateDir, 'member.json'));
    await ensureObserverToken(origin, ws, join(stateDir, 'observer.json'));
    log(`ready: origin=${origin} member=${member.username} group=${MEMBER_GROUP} observer_token=present`);
  } finally {
    ws.close();
  }
}

const [command, origin, outPath] = process.argv.slice(2);
try {
  if (command === 'wait-fresh' && origin) await waitFresh(origin);
  else if (command === 'probe' && origin) await probe(origin);
  else if (command === 'onboard' && origin && outPath) await onboard(origin, outPath);
  else if (command === 'household' && origin && outPath) await household(origin, outPath);
  else if (command === 'seed' && origin && outPath) await seed(origin, outPath);
  else {
    log('usage: ha-fixture.mjs wait-fresh <origin> | probe <origin> | onboard <origin> <out.json> | household <origin> <state-dir> | seed <origin> <state-dir>');
    process.exit(64);
  }
} catch (error) {
  log(`failed: command=${command} origin=${origin} error=${error instanceof Error ? error.message : error}`);
  process.exit(1);
}

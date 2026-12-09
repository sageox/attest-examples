import { randomBytes } from 'node:crypto';

import type { JsonObject, VerbContext } from '@sageox/attest';

import type { HaUiAction } from '../../../executors/ha-ui.js';

import {
  DASHBOARD_PATH,
  attemptToOpen,
  capture,
  goto,
  origin,
  press,
  read,
  target,
  type,
  typeFromEnv,
  until,
  verbs as homeVerbs,
  waitFor,
  waitForPath,
} from './home.js';
import { verbs as networkVerbs } from './network.js';
import { TEXT, TEXT_INPUT, present, pressFound, required, slugify, unique } from './settings.js';

// Settings > People > Users: the accounts that can sign in.
//
// Scenarios here create their own accounts ("Sam Example" plus a per-run
// tag) and sign in as them inside the scenario's one browser: the owner signs
// out, the new account signs in, and the owner signs back in before the next
// owner step. Casey, the shared household member, is never changed here.

/** An account a scenario created: who it is, and how to sign in as it. */
export interface Account extends JsonObject {
  name: string;
  username: string;
  password: string;
  oldPassword: string | null;
}

/** Remember an account under the name the step used (without the per-run tag). */
export function rememberAccount(ctx: VerbContext, stepName: string, account: Account): void {
  // Registered as session secrets first, so no output can carry them.
  // exportPrivate keys must be camelCase identifiers.
  const key = slugify(stepName).replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
  ctx.exportPrivate(`${key}Password`, account.password);
  if (account.oldPassword) ctx.exportPrivate(`${key}OldPassword`, account.oldPassword);
  ctx.state.set(`account:${stepName}`, account);
}

export function accountFor(ctx: VerbContext, stepName: string): Account {
  const account = ctx.state.get(`account:${stepName}`) as Account | undefined;
  if (!account || typeof account !== 'object') throw new Error(`no account for "${stepName}": an earlier step must create it`);
  return account;
}

/** A password HA accepts, new per run. */
export function newPassword(): string {
  return randomBytes(18).toString('base64url');
}

/** Log out whoever is signed in, from their profile; true once the sign-in form shows. */
export async function signOut(ctx: VerbContext): Promise<boolean> {
  await goto(ctx, '/profile/dashboard', 'Open the profile');
  await press(ctx, target('ha-button', { text: 'Log out', within: 'ha-profile-dashboard' }), 'Press Log out');
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Log out', within: 'dialog-box' }), 'Confirm Log out');
  return present(ctx, target('input[name="username"]'), 'Wait for the sign-in form', 15_000);
}

const KEEP_LOGGED_IN = target('ha-checkbox', { textIncludes: 'Keep me logged in' });

/**
 * Type a username and password into the sign-in form and press Log in.
 * `signedIn` is reaching a dashboard; otherwise `error` is what the form said.
 * `keepLoggedIn` ticks "Keep me logged in": without it the frontend keeps the
 * session in memory only, and the next page load at that address asks to sign
 * in again (as at the outside address).
 */
export async function signInWith(ctx: VerbContext, username: string, password: string, keepLoggedIn = false): Promise<{ signedIn: boolean; error: string }> {
  await waitFor(ctx, target('input[name="username"]'), 'Wait for the sign-in form');
  await type(ctx, target('input[name="username"]'), username, 'Type the username');
  await type(ctx, target('input[name="password"]'), password, 'Type the password');
  if (keepLoggedIn) await press(ctx, KEEP_LOGGED_IN, 'Tick Keep me logged in');
  await press(ctx, target('ha-button', { text: 'Log in' }), 'Press Log in');
  // Either outcome is something the person sees: their dashboard, or the form
  // telling them why not. Wait for whichever comes first.
  const outcome = await until<{ done: boolean; signedIn: boolean; error: string }>(
    ctx,
    `(ha) => {
      const signedIn = new RegExp(${JSON.stringify(DASHBOARD_PATH)}).test(location.pathname);
      const alert = ha.deepAll('ha-auth-flow ha-alert, ha-alert').filter(ha.visible).map((a) => (${TEXT})(a)).find(Boolean) ?? '';
      return { done: signedIn || alert !== '', signedIn, error: alert };
    }`,
    'Wait to be let in or told why not',
    20_000,
  );
  await capture(ctx, outcome.data?.signedIn ? 'Signed in' : 'The sign-in form after Log in');
  return { signedIn: outcome.data?.signedIn === true, error: outcome.data?.error ?? '' };
}

/** Sign the scenario's owner back in after another account used the browser. */
export async function signBackInAsOwner(ctx: VerbContext): Promise<boolean> {
  const { signedIn } = await homeVerbs.signIn(ctx, { as: 'owner' });
  return signedIn;
}

/** Run `check` signed in as `account`, then hand the browser back to the owner. */
async function asAccount<T>(ctx: VerbContext, account: Account, password: string, check: (signedIn: boolean, error: string) => Promise<T>): Promise<T> {
  await signOut(ctx);
  const { signedIn, error } = await signInWith(ctx, account.username, password);
  const result = await check(signedIn, error);
  if (signedIn) await signOut(ctx);
  else await goto(ctx, '/', 'Back to the sign-in page');
  await signBackInAsOwner(ctx);
  return result;
}

/** Add a user from Settings > People > Users > Add user. */
export async function addUser(ctx: VerbContext, stepName: string, admin: boolean): Promise<{ added: boolean; account: Account }> {
  const name = unique(stepName);
  const account: Account = { name, username: slugify(name).replace(/_/g, ''), password: newPassword(), oldPassword: null };
  rememberAccount(ctx, stepName, account);
  await goto(ctx, '/config/users', 'Open Users');
  await press(ctx, target('ha-button', { text: 'Add user', within: 'ha-config-users' }), 'Press Add user');
  const form = { within: 'dialog-add-user' };
  await waitFor(ctx, target('input[name="name"]', form), 'Wait for the new user form');
  await type(ctx, target('input[name="name"]', form), name, 'Type the display name');
  await type(ctx, target('input[name="username"]', form), account.username, 'Type a username');
  await type(ctx, target('input[name="password"]', form), account.password, 'Type a password');
  await type(ctx, target('input[name="passwordConfirm"]', form), account.password, 'Confirm the password');
  if (admin) await pressFound(ctx, adminSwitchIn('dialog-add-user'), 'Make them an administrator');
  await press(ctx, target('ha-button', { text: 'Create', ...form }), 'Press Create');
  const added = await present(ctx, target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-users' }), 'Find them in Users', 15_000);
  return { added, account };
}

/** Finder source for the switch in the dialog row whose headline starts with `headline`. */
function switchIn(dialog: string, headline: string): string {
  return `(ha) => {
    const row = ha.deepAll('ha-row-item', ha.deepAll(${JSON.stringify(dialog)})[0] ?? document)
      .find((r) => ha.text(r).startsWith(${JSON.stringify(headline)}));
    return row ? row.querySelector('ha-switch') : null;
  }`;
}

function adminSwitchIn(dialog: string): string {
  return switchIn(dialog, 'Administrator');
}

/** Open a user's details from a freshly loaded Users list. */
async function openUser(ctx: VerbContext, name: string): Promise<void> {
  await goto(ctx, '/config/users', 'Open Users');
  const row = target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-users' });
  await waitFor(ctx, row, `Find ${name}`, 15_000);
  await press(ctx, row, `Open ${name}`);
  await waitFor(ctx, target(TEXT_INPUT, { within: 'dialog-user-detail' }), `Wait for ${name}'s details`);
}

/** Flip one switch in a user's details and save; true once the list reloads. */
async function setUserSwitch(ctx: VerbContext, name: string, headline: string, on: boolean): Promise<boolean> {
  await openUser(ctx, name);
  const state = await read<{ checked: boolean | null }>(
    ctx,
    `(ha) => { const s = (${switchIn('dialog-user-detail', headline)})(ha); return { checked: s ? s.checked === true : null }; }`,
    `Read ${headline}`,
  );
  if (state.checked === null) throw new Error(`no "${headline}" switch in the user's details`);
  if (state.checked !== on) await pressFound(ctx, switchIn('dialog-user-detail', headline), `Turn ${headline} ${on ? 'on' : 'off'}`);
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: 'dialog-user-detail' }), 'Press Save');
  return until(
    ctx,
    `(ha) => ({ done: !ha.deepAll('input', ha.deepAll('dialog-user-detail')[0] ?? document.createElement('div')).some(ha.visible) })`,
    'Wait for the details to close',
    10_000,
  ).then((r) => r.satisfied);
}

/** A user's row in a freshly loaded Users list, read by column header. */
async function userRow(ctx: VerbContext, name: string): Promise<{ listed: boolean; active: boolean | null; group: string }> {
  await goto(ctx, '/config/users', 'Open Users');
  const listed = await present(ctx, target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-users' }), `Find ${name}`, 15_000);
  if (!listed) return { listed, active: null, group: '' };
  const row = await read<{ active: boolean | null; group: string }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('ha-config-users')[0];
      const headers = ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h));
      const row = ha.deepAll('.mdc-data-table__row', page).find((r) => ha.text(r).includes(${JSON.stringify(name)}));
      const cells = row ? [...row.querySelectorAll('.mdc-data-table__cell')] : [];
      const at = (title) => cells[headers.indexOf(title)];
      const active = at('Active');
      return {
        active: active ? !!active.querySelector('ha-svg-icon') : null,
        group: at('Group') ? ha.text(at('Group')) : '',
      };
    }`,
    `Read ${name}'s row`,
  );
  await capture(ctx, 'Users');
  return { listed, ...row };
}

// --- From outside the home --------------------------------------------------
//
// Home Assistant decides "outside" from the address a sign-in comes from, and
// every address the test browser reaches it from is private. The way in from
// outside is the suite's reverse proxy (ha/compose.yaml outside-proxy): it
// forwards to the classic `ready` and names a public address as the client.
// Home Assistant believes that only while its web server settings trust the
// proxy, which these verbs set and undo the way Jordan would, in Settings >
// System > Network (network.ts). Saving those restarts Home Assistant.

// ha-ui `origin` { slot: 'ready', port: 80 } is the proxy's address (session
// env HA_URL_READY_PORT_80, attest.server.ts): port 80, as a router forwards it.
const OUTSIDE_PORT = 80;

interface OutsideProxy extends JsonObject {
  /** Where the browser reaches it. */
  origin: string;
  /** Its own address on the home network: what Home Assistant must trust. */
  address: string;
}

/** The outside proxy, checked to front the instance this scenario holds. */
async function outsideProxy(ctx: VerbContext): Promise<OutsideProxy> {
  const known = ctx.state.get('outsideProxy') as OutsideProxy | undefined;
  if (known) return known;
  const action: HaUiAction = { executor: 'ha-ui', kind: 'origin', payload: { slot: 'ready', port: OUTSIDE_PORT } };
  const outcome = await ctx.dispatch(action);
  const found = outcome.raw as { origin?: string; forwarded?: boolean } | undefined;
  if (outcome.status !== 'completed' || !found?.origin || found.forwarded !== true) {
    throw new Error('no address for the outside proxy in this session; run scripts/ha.sh up (it records the proxy port)');
  }
  const proxyOrigin = new URL(found.origin).origin;
  await goto(ctx, `${proxyOrigin}/__attest/proxy`, 'Ask the reverse proxy for its address');
  const said = await until<{ address: string; homePort: number }>(
    ctx,
    `() => { try { const r = JSON.parse(document.body.innerText); return { done: !!r.address, address: String(r.address), homePort: Number(r.home_port) }; } catch (error) { return { done: false }; } }`,
    "Read the proxy's answer",
    10_000,
  );
  const address = said.data?.address ?? '';
  const holding = Number(new URL(origin(ctx)).port);
  if (!address) throw new Error('the outside proxy did not say its address');
  // The proxy fronts the classic `ready` only; the scenario is @restart, so it
  // runs alone and holds that one. Anything else would sign in elsewhere.
  if (said.data?.homePort !== holding) {
    throw new Error(`the outside proxy reaches the instance on host port ${said.data?.homePort}, but this scenario holds ${holding}; tag it @restart so it runs alone on the classic ready`);
  }
  const proxy: OutsideProxy = { origin: proxyOrigin, address };
  ctx.state.set('outsideProxy', proxy);
  return proxy;
}

/** Run `step` in this browser at the outside address, then point later steps back home. */
async function fromOutside<T>(ctx: VerbContext, step: (proxy: OutsideProxy) => Promise<T>): Promise<T> {
  const proxy = await outsideProxy(ctx);
  const home = origin(ctx);
  // home.ts helpers (goto, waitForPath, signIn) follow haOrigin, as
  // network.ts does for another port.
  ctx.state.set('haOrigin', proxy.origin);
  try {
    return await step(proxy);
  } finally {
    ctx.state.set('haOrigin', home);
  }
}

// Removing it can take a second try under load: a press on the trash button
// while the "Reverse proxy" section is still opening may not register. A
// second try is what a person does on seeing it still listed.
const UNTRUST_ATTEMPTS = 2;

/** Remove the proxy and stop trusting X-Forwarded-For, saved and kept; checked on a fresh read. */
async function untrust(ctx: VerbContext, address: string): Promise<{ untrusted: boolean; restarted: boolean; kept: boolean; attempts: number }> {
  let restarted = true;
  let kept = true;
  for (let attempt = 1; ; attempt += 1) {
    const saved = await networkVerbs.removeTrustedProxy(ctx, { proxy: address });
    restarted &&= saved.wentAway && saved.cameBack;
    kept &&= (await networkVerbs.confirmHttp(ctx)).confirmed;
    const after = await proxyTrusted(ctx, address);
    const untrusted = !after.listed && after.forwardedFor === false;
    if (untrusted || !after.listed || attempt >= UNTRUST_ATTEMPTS) return { untrusted, restarted, kept, attempts: attempt };
  }
}

/** Whether the outside proxy is in the web server's trusted proxies, and X-Forwarded-For trusted. */
async function proxyTrusted(ctx: VerbContext, address: string): Promise<{ listed: boolean; forwardedFor: boolean | null }> {
  const seen = await networkVerbs.proxyListed(ctx, { proxy: address });
  return { listed: seen.listed, forwardedFor: seen.forwardedFor };
}

// --- Verbs -----------------------------------------------------------------

export const verbs = {
  async addUser(ctx: VerbContext, body?: { name?: string; admin?: string }): Promise<{ added: boolean; name: string }> {
    const { added, account } = await addUser(ctx, required(body?.name, 'user name'), body?.admin === 'yes');
    return { added, name: account.name };
  },

  async userListed(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean; group: string }> {
    const account = accountFor(ctx, required(body?.name, 'user name'));
    const { listed, group } = await userRow(ctx, account.name);
    return { listed, group };
  },

  async userInactive(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean; inactive: boolean }> {
    const account = accountFor(ctx, required(body?.name, 'user name'));
    const { listed, active } = await userRow(ctx, account.name);
    return { listed, inactive: active === false };
  },

  // The owner hands the browser over: signs out, and the user signs in.
  async userSignsIn(ctx: VerbContext, body?: { name?: string }): Promise<{ signedOut: boolean; signedIn: boolean }> {
    const account = accountFor(ctx, required(body?.name, 'user name'));
    const signedOut = await signOut(ctx);
    const { signedIn } = await signInWith(ctx, account.username, account.password);
    return { signedOut, signedIn };
  },

  async userOnOverview(ctx: VerbContext, body?: { name?: string }): Promise<{ onOverview: boolean; greetedByName: boolean; path: string }> {
    const account = accountFor(ctx, required(body?.name, 'user name'));
    const onOverview = await waitForPath(ctx, DASHBOARD_PATH, 'Wait for the Overview', 10_000);
    const greetedByName = await present(ctx, target('h1, h2', { textIncludes: account.name }), 'Wait for the greeting', 15_000);
    const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Read the address');
    await capture(ctx, 'Their Overview');
    return { onOverview, greetedByName, path };
  },

  // The same attempt the shared "opens <Screen>" step makes; the shared
  // kept-out verb judges it.
  async userOpens(ctx: VerbContext, body?: { screen?: string }) {
    const attempt = await attemptToOpen(ctx, required(body?.screen, 'screen'));
    return { ...attempt, answered: attempt.outcome !== 'nothing' };
  },

  async userKeptOut(ctx: VerbContext, body?: { screen?: string }) {
    return homeVerbs.keptOut(ctx, { screen: required(body?.screen, 'screen') });
  },

  async hasUser(ctx: VerbContext, body?: { name?: string; admin?: string }): Promise<{ added: boolean }> {
    const { added } = await addUser(ctx, required(body?.name, 'user name'), body?.admin === 'yes');
    return { added };
  },

  async setNewPassword(ctx: VerbContext, body?: { name?: string }): Promise<{ changed: boolean }> {
    const stepName = required(body?.name, 'user name');
    const account = accountFor(ctx, stepName);
    const updated: Account = { ...account, oldPassword: account.password, password: newPassword() };
    rememberAccount(ctx, stepName, updated);
    await openUser(ctx, account.name);
    await pressFound(ctx, `(ha) => ha.deepAll('ha-icon-button', ha.deepAll('dialog-user-detail')[0] ?? document).filter(ha.visible).find((b) => b.label === 'Change password') ?? null`, 'Press Change password');
    const dialog = { within: 'dialog-admin-change-password' };
    await waitFor(ctx, target('input[name="new_password"]', dialog), 'Wait for the new password form');
    await type(ctx, target('input[name="new_password"]', dialog), updated.password, 'Type the new password');
    await type(ctx, target('input[name="password_confirm"]', dialog), updated.password, 'Confirm the new password');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Change', ...dialog }), 'Press Change');
    const changed = await present(ctx, target('p', { textIncludes: 'changed', ...dialog }), 'Wait for the confirmation', 10_000);
    await capture(ctx, 'Password changed');
    return { changed };
  },

  async canSignIn(ctx: VerbContext, body?: { name?: string; password?: string }): Promise<{ signedIn: boolean; refused: boolean; error: string }> {
    const account = accountFor(ctx, required(body?.name, 'user name'));
    const which = body?.password === 'old' ? account.oldPassword : account.password;
    if (!which) throw new Error('no old password recorded: the password must be changed first');
    return asAccount(ctx, account, which, async (signedIn, error) => ({ signedIn, refused: !signedIn && error !== '', error }));
  },

  async makeAdmin(ctx: VerbContext, body?: { name?: string }): Promise<{ saved: boolean; group: string }> {
    const account = accountFor(ctx, required(body?.name, 'user name'));
    const saved = await setUserSwitch(ctx, account.name, 'Administrator', true);
    const { group } = await userRow(ctx, account.name);
    return { saved, group };
  },

  async canOpenSettings(ctx: VerbContext, body?: { name?: string }): Promise<{ signedIn: boolean; opened: boolean }> {
    const account = accountFor(ctx, required(body?.name, 'user name'));
    return asAccount(ctx, account, account.password, async (signedIn) => {
      if (!signedIn) return { signedIn, opened: false };
      const attempt = await attemptToOpen(ctx, 'Integrations');
      return { signedIn, opened: attempt.outcome === 'opened' };
    });
  },

  async deactivate(ctx: VerbContext, body?: { name?: string }): Promise<{ saved: boolean }> {
    const account = accountFor(ctx, required(body?.name, 'user name'));
    return { saved: await setUserSwitch(ctx, account.name, 'Active', false) };
  },

  // The user's details, "Local access only" on ("Can only log in from the
  // local network"), saved.
  async localOnly(ctx: VerbContext, body?: { name?: string }): Promise<{ saved: boolean; localOnly: boolean | null }> {
    const account = accountFor(ctx, required(body?.name, 'user name'));
    const saved = await setUserSwitch(ctx, account.name, 'Local access only', true);
    // Read back from a fresh copy of the details, the way the next visit sees it.
    await openUser(ctx, account.name);
    const state = await read<{ checked: boolean | null }>(
      ctx,
      `(ha) => { const s = (${switchIn('dialog-user-detail', 'Local access only')})(ha); return { checked: s ? s.checked === true : null }; }`,
      'Read Local access only',
    );
    // Left open: the next step navigates away, which closes it unsaved.
    await capture(ctx, 'Local access only');
    return { saved, localOnly: state.checked };
  },

  // Settings > System > Network: the outside proxy's address added to the
  // trusted proxies (with X-Forwarded-For trusted), saved, Home Assistant
  // restarted, the new settings kept. A run that stopped before undoing it
  // left it trusted (then nothing changes) or half undone (then it is removed
  // first, since adding needs an empty list).
  async trustOutsideProxy(ctx: VerbContext): Promise<{ proxy: string; trusted: boolean; restarted: boolean; kept: boolean }> {
    const proxy = await outsideProxy(ctx);
    await goto(ctx, '/', 'Back to Home Assistant');
    const before = await proxyTrusted(ctx, proxy.address);
    let restarted = true;
    let kept = true;
    if (!(before.listed && before.forwardedFor === true)) {
      if (before.listed) await untrust(ctx, proxy.address);
      const saved = await networkVerbs.addTrustedProxy(ctx, { proxy: proxy.address });
      restarted = saved.wentAway && saved.cameBack;
      kept = (await networkVerbs.confirmHttp(ctx)).confirmed;
    }
    const after = await proxyTrusted(ctx, proxy.address);
    return { proxy: proxy.address, trusted: after.listed && after.forwardedFor === true, restarted, kept };
  },

  // The proxy removed again and X-Forwarded-For no longer trusted: the web
  // server settings the fixture starts with.
  async untrustOutsideProxy(ctx: VerbContext): Promise<{ proxy: string; untrusted: boolean; restarted: boolean; kept: boolean; attempts: number }> {
    const proxy = await outsideProxy(ctx);
    const undone = await untrust(ctx, proxy.address);
    return { proxy: proxy.address, ...undone };
  },

  // The owner hands the browser over; the user opens Home Assistant at the
  // outside address and signs in with their own, correct password. The
  // outcome is kept for the Then; the owner signs back in at home.
  async signInFromOutside(ctx: VerbContext, body?: { name?: string }): Promise<{ answered: boolean }> {
    const stepName = required(body?.name, 'user name');
    const account = accountFor(ctx, stepName);
    await signOut(ctx);
    const attempt = await fromOutside(ctx, async () => {
      await goto(ctx, '/', 'Open Home Assistant from outside the home');
      const tried = await signInWith(ctx, account.username, account.password, true);
      if (tried.signedIn) await signOut(ctx);
      return tried;
    });
    ctx.state.set(`outsideAttempt:${stepName}`, attempt);
    await goto(ctx, '/', 'Back to Home Assistant at home');
    await signBackInAsOwner(ctx);
    return { answered: attempt.signedIn || attempt.error !== '' };
  },

  // What the user was told at the outside address. Home Assistant's own
  // words (auth/login_flow.py): "Login blocked: User cannot authenticate
  // remotely"; a wrong password would say "Invalid username or password".
  async refusedFromOutside(ctx: VerbContext, body?: { name?: string }): Promise<{ signedIn: boolean; error: string; toldOutside: boolean }> {
    const stepName = required(body?.name, 'user name');
    const attempt = ctx.state.get(`outsideAttempt:${stepName}`) as { signedIn: boolean; error: string } | undefined;
    if (!attempt) throw new Error(`no sign-in from outside recorded for "${stepName}": an earlier step must try it`);
    return { signedIn: attempt.signedIn, error: attempt.error, toldOutside: /cannot authenticate remotely/i.test(attempt.error) };
  },

  // The owner, who has no such limit, signs in at the outside address; then
  // back home as the owner.
  async ownerFromOutside(ctx: VerbContext): Promise<{ signedIn: boolean; isAdmin: boolean | null; atOutsideAddress: boolean }> {
    await signOut(ctx);
    const result = await fromOutside(ctx, async (proxy) => {
      await goto(ctx, '/', 'Open Home Assistant from outside the home');
      await waitFor(ctx, target('input[name="username"]'), 'Wait for the sign-in form');
      await typeFromEnv(ctx, target('input[name="username"]'), 'HA_OWNER_USERNAME', 'Enter the username');
      await typeFromEnv(ctx, target('input[name="password"]'), 'HA_OWNER_PASSWORD', 'Enter the password');
      await press(ctx, KEEP_LOGGED_IN, 'Tick Keep me logged in');
      await press(ctx, target('ha-button', { text: 'Log in' }), 'Press Log in');
      // Who Home Assistant signed in, from the frontend's own user record.
      const seen = await until<{ origin: string; admin: boolean | null }>(
        ctx,
        `() => {
          const user = document.querySelector('home-assistant')?.hass?.user;
          const onDashboard = new RegExp(${JSON.stringify(DASHBOARD_PATH)}).test(location.pathname);
          return { done: onDashboard && !!user, origin: location.origin, admin: user ? user.is_admin === true : null };
        }`,
        'Wait for the dashboard',
        20_000,
      );
      await capture(ctx, 'Jordan signed in from outside the home');
      if (seen.satisfied) await signOut(ctx);
      return { signedIn: seen.satisfied, isAdmin: seen.data?.admin ?? null, atOutsideAddress: seen.data?.origin === proxy.origin };
    });
    await signBackInAsOwner(ctx);
    return result;
  },
};

export const verbsMeta = {
  addUser: { title: 'Add a user' },
  userListed: { title: 'Find the user in Users' },
  userInactive: { title: 'Check the user is inactive' },
  userSignsIn: { title: 'Sign in as the user' },
  userOnOverview: { title: "Check the user's Overview" },
  userOpens: { title: 'The user opens a screen' },
  userKeptOut: { title: 'Check the user was kept out' },
  hasUser: { title: 'Add a user to work with' },
  setNewPassword: { title: 'Set a new password' },
  canSignIn: { title: 'Try signing in as the user' },
  makeAdmin: { title: 'Make the user an administrator' },
  canOpenSettings: { title: 'Check the user can open Settings' },
  deactivate: { title: 'Deactivate the user' },
  localOnly: { title: 'Allow the user to log in only from the home network' },
  trustOutsideProxy: { title: 'Trust the reverse proxy in front of Home Assistant' },
  untrustOutsideProxy: { title: 'Stop trusting the reverse proxy' },
  signInFromOutside: { title: 'The user tries to sign in from outside the home' },
  refusedFromOutside: { title: 'What the user was told outside the home' },
  ownerFromOutside: { title: 'The owner signs in from outside the home' },
};

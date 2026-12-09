import { createHmac, randomBytes } from 'node:crypto';

import type { VerbContext, WebAction } from '@sageox/attest';

import type { HaTarget, HaUiAction } from '../../../executors/ha-ui.js';
import { verbs as automations } from './automations.js';
import { DASHBOARD_PATH, capture, goto, verbs as home, origin, paste, press, read, target, type, typeFromEnv, until, useSlot, waitFor, waitForPath } from './home.js';
import { DEEP_TEXT, removeDownloader, setUpDownloader } from './tools.js';

// Signing in and out (/auth/authorize), and the household accounts a scenario
// makes for itself. Casey is one shared account (personas.md): a scenario that
// changes a member's own password, name, two-factor, language or landing
// dashboard adds a fresh account here instead, so no concurrent Casey
// scenario ever sees the change.

const AUTH_PATH = '/auth/authorize';
const PROFILE = 'ha-profile-dashboard';
// HA's generic confirmation dialog (showConfirmationDialog).
const CONFIRM = 'dialog-box';
const PERSON_DIALOG = 'dialog-person-detail';
const ADD_USER_DIALOG = 'dialog-add-user';
const LOGIN_FORM = 'ha-auth-flow';

/** Where a person is, as the sign-in page or the app sees it. Page-side source for `until`. */
const SIGN_IN_STATE = `(ha) => {
  const root = document.querySelector('home-assistant');
  const hass = root ? root.hass : undefined;
  const onSignIn = location.pathname.startsWith('${AUTH_PATH}');
  const form = ha.deepAll('${LOGIN_FORM}').some(ha.visible);
  const app = ha.deepAll('home-assistant-main').some(ha.visible);
  const user = hass && hass.user ? hass.user.name : null;
  return {
    done: (onSignIn && form) || (!!user && app && !!hass.connected),
    onSignIn: onSignIn || form,
    signedIn: !!user && app,
    user,
    path: location.pathname,
  };
}`;

interface SignInState {
  [key: string]: string | boolean | null;
  done: boolean;
  onSignIn: boolean;
  signedIn: boolean;
  user: string | null;
  path: string;
}

/** What the sign-in form shows right now: which step, and the error it reports. */
const FORM_STATE = `(ha) => {
  const flow = ha.deepAll('${LOGIN_FORM}').find(ha.visible);
  if (!flow) return { done: false, step: null, error: null, codeAsked: false, onSignIn: location.pathname.startsWith('${AUTH_PATH}') };
  const step = flow.step ? flow.step.step_id : null;
  const errors = ha.deepAll('ha-alert[alert-type="error"]', flow).filter(ha.visible).map(ha.text).join(' | ');
  const codeAsked = ha.deepAll('input[name="code"]', flow).some(ha.visible);
  const submitting = flow._submitting === true;
  return { done: !submitting && !!step, step, error: errors || null, codeAsked, onSignIn: location.pathname.startsWith('${AUTH_PATH}') };
}`;

interface FormState {
  [key: string]: string | boolean | null;
  done: boolean;
  step: string | null;
  error: string | null;
  codeAsked: boolean;
  onSignIn: boolean;
}

/** A short random tag: the `ready` instance outlives one scenario. */
export function runTag(): string {
  return randomBytes(2).toString('hex');
}

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must create it`);
  return value;
}

/** Wait without failing the verb: whether the control showed up. */
export async function appears(ctx: VerbContext, control: HaTarget, label: string, timeoutMs: number): Promise<boolean> {
  const action: HaUiAction = { executor: 'ha-ui', kind: 'wait', payload: { target: control, timeoutMs, label } };
  const outcome = await ctx.dispatch(action);
  if (outcome.status === 'completed') return true;
  if (outcome.diagnostics?.some((diagnostic) => diagnostic.code === 'ha-ui.missing')) return false;
  throw new Error(`${label}: wait ${outcome.status} (${outcome.diagnostics?.[0]?.message ?? 'no detail'})`);
}

/**
 * Tag the one visible element matching `css` whose text includes `text`, so
 * a press can be scoped to it (`within: '[data-bdd-mark="<mark>"]'`) where
 * several look alike (a Dismiss button on every notification). Only an
 * attribute is written; nothing is clicked. Returns how many matched.
 */
export async function markOne(ctx: VerbContext, css: string, text: string, mark: string): Promise<number> {
  const { count } = await read<{ count: number }>(
    ctx,
    `(ha) => {
      const found = ha.deepAll(${JSON.stringify(css)}).filter(ha.visible).filter((el) => (el.innerText || '').includes(${JSON.stringify(text)}) || ha.deepAll('*', el).some((child) => child.shadowRoot && (child.shadowRoot.textContent || '').includes(${JSON.stringify(text)})));
      if (found.length === 1) found[0].setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      return { count: found.length };
    }`,
    `Find the one showing "${text}"`,
  );
  return count;
}

// --- One-time codes (RFC 6238 TOTP, what HA's "Authenticator app" module uses) ---

// HA's TOTP module: 30 s steps, six digits, HMAC-SHA1 (pyotp defaults).
const TOTP_STEP_SECONDS = 30;

function base32Decode(text: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const char of text.replace(/[\s=]/g, '').toUpperCase()) {
    const index = alphabet.indexOf(char);
    if (index < 0) throw new Error('The two-factor setup code is not base32');
    bits += index.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

function totp(secret: string, at: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / TOTP_STEP_SECONDS)));
  const digest = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const value = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(value).padStart(6, '0');
}

/** The code an authenticator app shows now. */
export function currentCode(secret: string): string {
  return totp(secret, Date.now());
}

/** Six digits HA cannot accept: not the code for this step or either neighbor it tolerates. */
export function wrongCode(secret: string): string {
  const now = Date.now();
  const valid = new Set([-1, 0, 1].map((step) => totp(secret, now + step * TOTP_STEP_SECONDS * 1000)));
  for (let candidate = 0; ; candidate += 1) {
    const code = String((123456 + candidate * 7919) % 1_000_000).padStart(6, '0');
    if (!valid.has(code)) return code;
  }
}

// --- Signing in and out ---

/** Profile > Log out, confirmed; true once the sign-in form is showing. */
export async function signOutHere(ctx: VerbContext): Promise<boolean> {
  await goto(ctx, '/profile', 'Open your profile');
  const logOut = target('ha-button', { text: 'Log out', within: PROFILE });
  await waitFor(ctx, logOut, 'Wait for the Log out button', 20_000);
  await press(ctx, logOut, 'Press Log out');
  const confirm = target('ha-button[slot="primaryAction"]', { text: 'Log out', within: CONFIRM });
  await waitFor(ctx, confirm, 'Wait for "Log out?"');
  await press(ctx, confirm, 'Confirm Log out');
  const where = await until<SignInState>(ctx, `(ha) => { const s = (${SIGN_IN_STATE})(ha); return { ...s, done: s.onSignIn && !s.signedIn }; }`, 'Wait for the sign-in page', 20_000);
  await capture(ctx, 'The sign-in page');
  return where.data?.onSignIn === true && where.data?.signedIn === false;
}

/** Type a username and a password into the sign-in form and press Log in. */
async function submitCredentials(ctx: VerbContext, username: { env?: 'HA_OWNER_USERNAME' | 'HA_MEMBER_USERNAME'; text?: string }, password: { env?: 'HA_OWNER_PASSWORD' | 'HA_MEMBER_PASSWORD'; text?: string }) {
  const user = target('input[name="username"]');
  await waitFor(ctx, user, 'Wait for the sign-in form', 20_000);
  if (username.env) await typeFromEnv(ctx, user, username.env, 'Enter the username');
  else await type(ctx, user, String(username.text), 'Enter the username');
  const secret = target('input[name="password"]');
  if (password.env) await typeFromEnv(ctx, secret, password.env, 'Enter the password');
  else await type(ctx, secret, String(password.text), 'Enter the password');
  await press(ctx, target('ha-button', { text: 'Log in' }), 'Press Log in');
}

/** After Log in: the dashboard, a code request, or a refusal. */
async function afterLogIn(ctx: VerbContext): Promise<{ outcome: 'signed-in' | 'code-asked' | 'refused' | 'nothing'; error: string | null }> {
  const watch = await until<FormState & { app: boolean }>(
    ctx,
    `(ha) => {
      const form = (${FORM_STATE})(ha);
      const app = new RegExp(${JSON.stringify(DASHBOARD_PATH)}).test(location.pathname) && ha.deepAll('home-assistant-main').some(ha.visible);
      return { ...form, app, done: app || form.codeAsked || !!form.error };
    }`,
    'Wait for Home Assistant to answer',
    20_000,
  );
  await capture(ctx, 'After pressing Log in');
  const data = watch.data;
  if (data?.app) return { outcome: 'signed-in', error: null };
  if (data?.codeAsked) return { outcome: 'code-asked', error: data.error };
  if (data?.error) return { outcome: 'refused', error: data.error };
  return { outcome: 'nothing', error: null };
}

/** Whether the sign-in form still shows, and what error it shows. */
async function stillOnSignIn(ctx: VerbContext): Promise<{ onSignIn: boolean; error: string | null; signedIn: boolean }> {
  const form = await read<FormState & { signedIn: boolean }>(
    ctx,
    `(ha) => ({ ...(${FORM_STATE})(ha), signedIn: ha.deepAll('home-assistant-main').some(ha.visible) })`,
    'Read the sign-in page',
  );
  await capture(ctx, 'The sign-in page');
  return { onSignIn: form.onSignIn && !form.signedIn, error: form.error, signedIn: form.signedIn };
}

// --- Household accounts a scenario makes for itself ---

/**
 * Settings > People > Add person, with "Allow person to login": what an
 * owner does to give someone in the household their own sign-in. Returns the
 * credentials it chose; the password is registered private before typing.
 */
async function addHouseholdAccount(ctx: VerbContext, name: string): Promise<{ username: string; password: string; created: boolean }> {
  const tag = runTag();
  const display = `${name} ${tag}`;
  // Lowercase alphanumerics: HA rejects usernames that change when normalized.
  const username = `member${randomBytes(3).toString('hex')}`;
  const password = randomBytes(15).toString('base64url');
  ctx.exportPrivate('householdPassword', password);

  await goto(ctx, '/config/person', 'Open Settings > People');
  const add = target('ha-button[slot="fab"]', { within: 'ha-config-person' });
  await waitFor(ctx, add, 'Wait for Add person', 20_000);
  await press(ctx, add, 'Press Add person');
  // ha-input delegates focus to its native input, so the host is the target.
  const nameField = target('ha-input', { within: PERSON_DIALOG });
  await waitFor(ctx, nameField, 'Wait for the new person dialog');
  await type(ctx, nameField, display, 'Name the person');
  await press(ctx, target('ha-switch', { within: PERSON_DIALOG }), 'Turn on "Allow person to login"');
  // HA asks for the new user's sign-in in a second dialog. If a user that can
  // sign in is not linked to anyone yet, it first offers to link that user
  // instead; this scenario wants its own, new one.
  const userField = (name: string) => target('input', { within: `ha-input[name="${name}"]` });
  const createNew = target('ha-list-item-button, ha-md-list-item, ha-list-item', { textIncludes: 'Create a new username', within: 'dialog-list-items' });
  if (!(await appears(ctx, userField('username'), 'Wait for the new user dialog', 5_000))) {
    await press(ctx, createNew, 'Choose "Create a new username"');
    await waitFor(ctx, userField('username'), 'Wait for the new user dialog');
  }
  await type(ctx, userField('username'), username, 'Choose a username');
  await type(ctx, userField('password'), password, 'Choose a password');
  await type(ctx, userField('passwordConfirm'), password, 'Confirm the password');
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: ADD_USER_DIALOG }), 'Press Create');
  // Back in the person dialog, now linked to the user: add the person.
  const addPerson = target('ha-button[slot="primaryAction"]', { text: 'Add', within: PERSON_DIALOG });
  await waitFor(ctx, addPerson, 'Wait for the person dialog to show the new user');
  await press(ctx, addPerson, 'Press Add');
  const listed = await appears(ctx, target('ha-list-item-button, ha-md-list-item, ha-list-item, .person, ha-card', { textIncludes: display, within: 'ha-config-person' }), `Wait for ${display} under People`, 15_000);
  ctx.state.set('householdName', display);
  ctx.state.set('householdUsername', username);
  return { username, password, created: listed };
}

function householdPassword(ctx: VerbContext, key = 'householdPasswordValue'): string {
  return remembered(ctx, key, 'household account password');
}

/**
 * Profile > Security > Multi-factor authentication modules > Authenticator
 * app > Enable, then confirm with the code an authenticator app would show
 * for the secret HA offers for manual setup. The secret is registered
 * private before anything else sees it.
 */
async function enableTwoFactor(ctx: VerbContext): Promise<{ enabled: boolean; error: string | null }> {
  await goto(ctx, '/profile/security', 'Open Profile > Security');
  const enable = target('ha-button', { text: 'Enable', within: 'ha-mfa-modules-card' });
  await waitFor(ctx, enable, 'Wait for "Authenticator app"', 20_000);
  await press(ctx, enable, 'Enable the authenticator app');
  const dialog = 'ha-mfa-module-setup-flow';
  await waitFor(ctx, target('code', { within: dialog }), 'Wait for the setup code', 15_000);
  const { secret } = await read<{ secret: string }>(
    ctx,
    `(ha) => {
      const d = ha.deepAll('${dialog}')[0];
      // "do a manual setup with code **SECRET**": the last code shown.
      const codes = d ? ha.deepAll('code', d).map((c) => (c.textContent || '').trim()).filter((t) => /^[A-Z2-7]{16,}$/.test(t)) : [];
      return { secret: codes[codes.length - 1] || '' };
    }`,
    'Read the manual setup code',
  );
  if (!secret) throw new Error('No manual setup code in the two-factor dialog');
  ctx.exportPrivate('totpSecret', secret);
  ctx.state.set('totpSecretValue', secret);
  const field = target('input', { within: dialog });
  await type(ctx, field, currentCode(secret), 'Enter the code the authenticator app shows');
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: dialog }), 'Press Submit');
  const done = await until<{ done: boolean; error: string | null }>(
    ctx,
    `(ha) => {
      const d = ha.deepAll('${dialog}')[0];
      const text = d && d.shadowRoot ? d.shadowRoot.textContent || '' : '';
      const error = d ? ha.deepAll('ha-alert[alert-type="error"]', d).filter(ha.visible).map(ha.text).join(' | ') : '';
      return { done: /Setup done/.test(text) || !!error, error: error || null, success: /Setup done/.test(text) };
    }`,
    'Wait for the setup to finish',
    10_000,
    ['success'],
  );
  await capture(ctx, 'Two-factor setup');
  if (done.ever.success) await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Close', within: dialog }), 'Close');
  return { enabled: done.ever.success === true, error: done.data?.error ?? null };
}

/** What Profile > Security says about the authenticator app: its button reads Disable once it is on. */
export async function twoFactorShownOn(ctx: VerbContext): Promise<boolean> {
  await goto(ctx, '/profile/security', 'Open Profile > Security');
  return appears(ctx, target('ha-button', { text: 'Disable', within: 'ha-mfa-modules-card' }), 'Look for the authenticator app turned on', 15_000);
}

// --- Lockout after failed sign-ins (Settings > System > Network) -----------
//
// Home Assistant bans the ADDRESS a failed sign-in comes from, not the
// account, and every browser in this suite reaches Home Assistant from one
// address (the Docker host's). So a ban locks out the whole instance until
// the address leaves ip_bans.yaml and Home Assistant restarts: HA offers no
// way to lift a ban in its UI ("delete the IP address from ip_bans.yaml").
// Before anyone is banned, the owner therefore prepares the way back: the
// Downloader integration (saving into the configuration directory) and an
// automation that, 90 seconds after HA announces a ban, saves an empty
// ip_bans.yaml from the corpus (fixtures/blueprints/config-ip-bans-none.yaml)
// and restarts. It also lifts the ban if the scenario stops early, so the
// next scenario on the instance is never locked out.
//
// One browser does it all, as at a shared family computer: Attest runs a
// @restart scenario with one session, so the owner signs in and out at the
// household member's browser instead of using one of their own.

const NETWORK_PAGE = '/config/network';
const HTTP_FORM = 'ha-config-http-form';
const HTTP_PENDING = 'dialog-http-pending-config';
// Long enough for the person's two looks at the ban (a refused sign-in, a
// refused page) on a loaded host, which take seconds; short enough that the
// wait for the restart afterwards stays well inside one step.
const LIFT_AFTER = '00:01:30';
// The ban lifts LIFT_AFTER after it starts, then Home Assistant restarts.
const LIFT_WAIT_MS = 300_000;

/** The frontend is usable: connected to a running HA, a user, the shell drawn. */
const USABLE = `(ha) => {
  const root = document.querySelector('home-assistant');
  const hass = root ? root.hass : undefined;
  return { done: !!(hass && hass.connected && hass.config && hass.config.state === 'RUNNING' && hass.user) && ha.deepAll('home-assistant-main').some(ha.visible) };
}`;

/**
 * The IP banning switches and threshold as the HTTP server card draws them.
 * Built on call, not at load: DEEP_TEXT comes from tools.ts, which imports
 * this module back.
 */
const banning = () => `(ha) => {
  const form = ha.deepAll('${HTTP_FORM}')[0];
  const sw = (label) => { const s = form ? ha.deepAll('ha-switch', form).find((x) => ha.visible(x) && ha.text(x).includes(label)) : null; return s ? s.checked === true : null; };
  const field = form ? ha.deepAll('ha-selector-number', form).find((n) => ha.visible(n) && (${DEEP_TEXT})(n).includes('Login attempts before ban')) : null;
  const input = field ? ha.deepAll('input', field).find(ha.visible) : null;
  const enabled = sw('Enable IP banning');
  const unlimited = sw('Unlimited login attempts');
  return { done: enabled !== null && unlimited !== null, enabled, unlimited, threshold: input ? input.value : null };
}`;

interface Banning {
  [key: string]: boolean | string | null;
  enabled: boolean | null;
  unlimited: boolean | null;
  threshold: string | null;
}

/** Settings > System > Network, with the HTTP server card's "IP banning" section open. */
async function openIpBanning(ctx: VerbContext): Promise<Banning> {
  await goto(ctx, NETWORK_PAGE, 'Open Settings > System > Network');
  await waitFor(ctx, target('ha-button', { text: 'Save', within: HTTP_FORM }), 'Wait for the HTTP server settings', 20_000);
  const open = await read<{ expanded: boolean }>(
    ctx,
    `(ha) => { const form = ha.deepAll('${HTTP_FORM}')[0]; const panel = form ? ha.deepAll('ha-expansion-panel', form).find((p) => ha.text(p).startsWith('IP banning')) : null; return { expanded: !!panel && panel.hasAttribute('expanded') }; }`,
    'Is "IP banning" open?',
  );
  // Collapsed, the panel is only its header, so its middle is the header.
  if (!open.expanded) await press(ctx, target('ha-expansion-panel', { textIncludes: 'IP banning', within: HTTP_FORM }), 'Open "IP banning"');
  const seen = await until<Banning>(ctx, banning(), 'Read the IP banning settings', 10_000);
  return seen.data ?? { enabled: null, unlimited: null, threshold: null };
}

/**
 * Save the HTTP server card: Save, "Save and restart", Home Assistant goes
 * down and comes back, then asks to keep the new settings (it would roll them
 * back by itself after a few minutes): Confirm.
 */
async function saveHttpAndConfirm(ctx: VerbContext): Promise<{ restarted: boolean; confirmed: boolean }> {
  await press(ctx, target('ha-button', { text: 'Save', within: HTTP_FORM }), 'Save the HTTP server settings');
  const restart = target('ha-button', { text: 'Save and restart', within: 'dialog-box' });
  await waitFor(ctx, restart, 'Wait for "Restart required"');
  await press(ctx, restart, 'Save and restart');
  const gone = await until(ctx, `() => { const root = document.querySelector('home-assistant'); return { done: !!(root && root.hass && root.hass.connected === false) }; }`, 'Wait for Home Assistant to go away', 30_000);
  const back = await until(ctx, USABLE, 'Wait for Home Assistant to come back', 180_000);
  const confirm = target('ha-button', { text: 'Confirm', within: HTTP_PENDING });
  const asked = back.satisfied && (await appears(ctx, confirm, 'Wait for "Confirm new HTTP server configuration"', 30_000));
  if (asked) await press(ctx, confirm, 'Keep the new settings');
  const closed = asked
    ? await until(ctx, `(ha) => { const d = ha.deepAll('${HTTP_PENDING}')[0]; return { done: !d || !ha.deepAll('ha-button', d).some((b) => ha.visible(b) && ha.text(b) === 'Confirm') }; }`, 'Wait for the question to close', 15_000)
    : null;
  await capture(ctx, 'The new HTTP server settings kept');
  return { restarted: gone.satisfied && back.satisfied, confirmed: closed?.satisfied === true };
}

/** The owner, at this browser: whoever is signed in signs out first. */
async function ownerAtThisBrowser(ctx: VerbContext): Promise<boolean> {
  await useSlot(ctx, 'ready');
  await goto(ctx, '/', 'Open Home Assistant');
  const where = await until<SignInState>(ctx, SIGN_IN_STATE, 'Who is signed in here?', 20_000);
  if (where.data?.signedIn) {
    const { isOwner } = await read<{ isOwner: boolean }>(ctx, `() => { const r = document.querySelector('home-assistant'); return { isOwner: !!(r && r.hass && r.hass.user && r.hass.user.is_owner) }; }`, 'Is it the owner?');
    if (isOwner) return true;
    // Judged by the sign-in that follows: it waits for the form itself, and
    // fails by name if the sign-out never left the app.
    await signOutHere(ctx);
  }
  const owner = (await home.signIn(ctx, { as: 'owner' })).signedIn;
  if (!owner) throw new Error('The owner could not sign in at this browser');
  return owner;
}

/** Page-side: the sign-in page as drawn now; `forbidden` is HA's bare refusal of a banned address. */
const BANNED_PAGE = `(ha) => {
  const body = document.body ? document.body.innerText || '' : '';
  const form = ha.deepAll('input[name="username"]').some(ha.visible);
  return { done: true, forbidden: /403/.test(body) && /Forbidden/i.test(body), form, text: body.slice(0, 200) };
}`;

/**
 * Load the sign-in page as typing its address does, without failing on an
 * error page: a banned address gets HA's bare "403: Forbidden", and a
 * restarting HA no page at all.
 */
async function loadSignIn(ctx: VerbContext, label: string): Promise<{ loaded: boolean; forbidden: boolean; form: boolean; text: string }> {
  const action: WebAction = { executor: 'web', kind: 'goto', payload: { path: new URL('/', origin(ctx)).href, timeoutMs: 15_000, label } };
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== 'completed') return { loaded: false, forbidden: false, form: false, text: '' };
  const seen = await until<{ forbidden: boolean; form: boolean; text: string }>(ctx, `(ha) => { const p = (${BANNED_PAGE})(ha); return { ...p, done: p.forbidden || p.form }; }`, `${label}: what does it show?`, 10_000);
  return { loaded: true, forbidden: seen.data?.forbidden === true, form: seen.data?.form === true, text: seen.data?.text ?? '' };
}

export const verbs = {
  async turnOnTwoFactor(ctx: VerbContext) {
    return enableTwoFactor(ctx);
  },

  // The owner's way back from a ban, made before anyone is banned (see the
  // section comment above): Downloader, and the automation that lifts it.
  async prepareLockoutLift(ctx: VerbContext): Promise<{ owner: boolean; downloader: boolean; saved: boolean }> {
    const owner = await ownerAtThisBrowser(ctx);
    const downloader = await setUpDownloader(ctx);
    const tag = runTag();
    const name = `Lift the sign-in ban ${tag}`;
    await automations.createNew(ctx);
    await automations.switchToYaml(ctx);
    await paste(
      ctx,
      target('.cm-content', { within: 'ha-code-editor' }),
      [
        `alias: "${name}"`,
        'description: "Test scaffolding: clears ip_bans.yaml and restarts after a ban."',
        'triggers:',
        '  - trigger: persistent_notification',
        '    notification_id: ip-ban',
        '    update_type:',
        '      - added',
        '      - updated',
        'actions:',
        `  - delay: "${LIFT_AFTER}"`,
        '  - action: downloader.download_file',
        '    data:',
        `      url: http://blueprints:8080/config-ip-bans-none.${tag}.yaml`,
        '      filename: ip_bans.yaml',
        '      overwrite: true',
        '  - action: homeassistant.restart',
        'mode: single',
        '',
      ].join('\n'),
      'Write the automation that lifts a ban',
    );
    const saved = await automations.saveKeepingName(ctx);
    if (saved.id) ctx.state.set('lockoutLiftId', saved.id);
    return { owner, downloader: downloader.ready, saved: saved.saved };
  },

  // Network > HTTP server > IP banning: banning on, a limit instead of
  // unlimited attempts, saved (Home Assistant restarts) and kept; then the
  // owner signs out, leaving the sign-in page for the household member.
  async setLockoutThreshold(ctx: VerbContext, body?: { attempts?: string | number }): Promise<{ owner: boolean; restarted: boolean; confirmed: boolean; enabled: boolean; threshold: string | null; limitKept: boolean; signedOut: boolean }> {
    const attempts = String(body?.attempts ?? '');
    if (!/^\d+$/.test(attempts)) throw new Error('setLockoutThreshold needs a number of attempts');
    const owner = await ownerAtThisBrowser(ctx);
    const before = await openIpBanning(ctx);
    if (before.enabled === false) await press(ctx, target('ha-switch', { textIncludes: 'Enable IP banning', within: HTTP_FORM }), 'Turn IP banning on');
    if (before.unlimited !== false) await press(ctx, target('ha-switch', { textIncludes: 'Unlimited login attempts', within: HTTP_FORM }), 'Turn off unlimited login attempts');
    const mark = `threshold-${runTag()}`;
    if ((await markOne(ctx, 'ha-selector-number', 'Login attempts before ban', mark)) !== 1) throw new Error('No "Login attempts before ban" field on the HTTP server card');
    await type(ctx, target('input', { within: `[data-bdd-mark="${mark}"]` }), attempts, `Allow ${attempts} failed sign-ins before a ban`);
    const saved = await saveHttpAndConfirm(ctx);
    const after = await openIpBanning(ctx);
    const signedOut = await signOutHere(ctx);
    return { owner, ...saved, enabled: after.enabled === true && after.unlimited === false, threshold: after.threshold, limitKept: after.threshold === attempts, signedOut };
  },

  async wrongPasswordTimes(ctx: VerbContext, body?: { persona?: string; times?: string }): Promise<{ attempts: number; answered: number; outcomes: string }> {
    const times = Number(body?.times ?? NaN);
    if (!Number.isInteger(times) || times < 1) throw new Error('wrongPasswordTimes needs how many times');
    const outcomes: string[] = [];
    for (let i = 0; i < times; i += 1) outcomes.push((await verbs.signInWithPassword(ctx, { persona: body?.persona, password: 'wrong' })).outcome);
    return { attempts: times, answered: outcomes.filter((o) => o !== 'nothing').length, outcomes: outcomes.join(', ') };
  },

  // The right password, in the sign-in form still on screen after the last
  // refusal: loading the page again would already be refused.
  async correctPasswordRefused(ctx: VerbContext): Promise<{ signedIn: boolean; error: string | null; onSignIn: boolean }> {
    const username = remembered(ctx, 'householdUsername', 'household account');
    await submitCredentials(ctx, { text: username }, { text: householdPassword(ctx) });
    const answer = await afterLogIn(ctx);
    const page = await stillOnSignIn(ctx);
    return { signedIn: answer.outcome === 'signed-in' || page.signedIn, error: answer.error ?? page.error, onSignIn: page.onSignIn };
  },

  async lockedOut(ctx: VerbContext): Promise<{ forbidden: boolean; form: boolean; text: string }> {
    const page = await loadSignIn(ctx, 'Open the sign-in page again');
    await capture(ctx, 'What Home Assistant answers now');
    return { forbidden: page.forbidden, form: page.form, text: page.text };
  },

  // Keep loading the sign-in page, the way a person retries, until Home
  // Assistant serves it again: the prepared automation has emptied the ban
  // list and restarted. Each try is bounded; nothing sleeps.
  async waitForLockoutLifted(ctx: VerbContext): Promise<{ lifted: boolean; tries: number }> {
    const deadline = Date.now() + LIFT_WAIT_MS;
    let tries = 0;
    while (Date.now() < deadline) {
      tries += 1;
      const page = await loadSignIn(ctx, `Try the sign-in page (${tries})`);
      if (page.form) {
        await capture(ctx, 'The sign-in page is back');
        return { lifted: true, tries };
      }
    }
    return { lifted: false, tries };
  },

  // Put everything back: unlimited attempts again (Home Assistant restarts,
  // and the change is kept), the lifting automation deleted, Downloader
  // removed (the restart above finishes that).
  async turnLockoutOff(ctx: VerbContext): Promise<{ owner: boolean; unlimited: boolean; confirmed: boolean; automationDeleted: boolean; downloaderRemoved: boolean }> {
    const owner = await ownerAtThisBrowser(ctx);
    const id = remembered(ctx, 'lockoutLiftId', 'automation that lifts the ban');
    await goto(ctx, `/config/automation/edit/${id}`, 'Open the automation that lifts the ban');
    await waitFor(ctx, target('ha-automation-editor'), 'Wait for the automation', 20_000);
    const deleted = await automations.remove(ctx);
    const downloaderRemoved = await removeDownloader(ctx);
    const before = await openIpBanning(ctx);
    if (before.unlimited !== true) await press(ctx, target('ha-switch', { textIncludes: 'Unlimited login attempts', within: HTTP_FORM }), 'Turn unlimited login attempts back on');
    const saved = await saveHttpAndConfirm(ctx);
    const after = await openIpBanning(ctx);
    return { owner, unlimited: after.unlimited === true, confirmed: saved.confirmed, automationDeleted: deleted.removed, downloaderRemoved };
  },

  async noLockout(ctx: VerbContext): Promise<{ unlimited: boolean; enabled: boolean }> {
    const now = await openIpBanning(ctx);
    await capture(ctx, 'IP banning settings');
    return { unlimited: now.unlimited === true, enabled: now.enabled === true };
  },

  async twoFactorOn(ctx: VerbContext): Promise<{ on: boolean }> {
    const on = await twoFactorShownOn(ctx);
    await capture(ctx, 'Profile > Security');
    return { on };
  },

  async signOut(ctx: VerbContext): Promise<{ signedOut: boolean }> {
    return { signedOut: await signOutHere(ctx) };
  },

  // The current page as the person sees it: still inside Home Assistant as
  // themselves, with no sign-in form anywhere. Reads in place (never
  // navigates), so it follows a reload or a restart without masking either.
  async stillSignedIn(ctx: VerbContext): Promise<{ signedIn: boolean; askedToSignIn: boolean; user: string | null; path: string | null }> {
    const watch = await until<SignInState>(ctx, SIGN_IN_STATE, 'Check whether they are still signed in', 20_000, ['onSignIn']);
    await capture(ctx, 'Still signed in?');
    return {
      signedIn: watch.data?.signedIn === true,
      askedToSignIn: watch.ever.onSignIn === true || watch.data?.onSignIn === true,
      user: watch.data?.user ?? null,
      path: watch.data?.path ?? null,
    };
  },

  // A fresh account in the household, made by the owner in this browser
  // (Settings > People > Add person, allowed to sign in, not an
  // administrator); then the owner signs out and the new member signs in.
  async signInAsNewHouseholdMember(ctx: VerbContext, body?: { name?: string }): Promise<{ created: boolean; signedIn: boolean; isAdmin: boolean | null; name: string }> {
    const name = body?.name;
    if (!name) throw new Error('signInAsNewHouseholdMember needs the account name');
    await useSlot(ctx, 'ready');
    await goto(ctx, '/', 'Open the sign-in page');
    await submitCredentials(ctx, { env: 'HA_OWNER_USERNAME' }, { env: 'HA_OWNER_PASSWORD' });
    if (!(await waitForPath(ctx, DASHBOARD_PATH, 'Wait for the owner to be signed in', 20_000))) {
      throw new Error('The owner could not sign in to add the household account');
    }
    const account = await addHouseholdAccount(ctx, name);
    ctx.state.set('householdPasswordValue', account.password);
    if (!(await signOutHere(ctx))) throw new Error('The owner could not sign out after adding the household account');
    await submitCredentials(ctx, { text: account.username }, { text: account.password });
    const answer = await afterLogIn(ctx);
    const who = await read<{ isAdmin: boolean | null; name: string | null }>(
      ctx,
      `() => { const r = document.querySelector('home-assistant'); const u = r && r.hass ? r.hass.user : null; return { isAdmin: u ? u.is_admin === true : null, name: u ? u.name : null }; }`,
      'Read who is signed in',
    );
    return { created: account.created, signedIn: answer.outcome === 'signed-in' && who.name === ctx.state.get('householdName'), isAdmin: who.isAdmin, name: String(ctx.state.get('householdName')) };
  },

  // The sign-in form, with this person's own account: a household account
  // this scenario made (it is in session state), else the fixture account for
  // the persona (Jordan the owner, Casey the shared member). `password: old`
  // is the one "changes their own password" replaced; `wrong` is not theirs.
  async signInWithPassword(ctx: VerbContext, body?: { persona?: string; password?: string }): Promise<{ outcome: string; error: string | null; account: string }> {
    const which = body?.password ?? 'current';
    const household = typeof ctx.state.get('householdUsername') === 'string';
    const account = household ? 'household' : body?.persona === 'casey' ? 'member' : 'owner';
    await goto(ctx, '/', 'Open the sign-in page');
    if (account === 'household') {
      const password =
        which === 'old' ? householdPassword(ctx, 'householdOldPasswordValue') : which === 'wrong' ? `wrong-${runTag()}` : householdPassword(ctx);
      await submitCredentials(ctx, { text: remembered(ctx, 'householdUsername', 'household account') }, { text: password });
    } else {
      const env = account === 'owner' ? ({ user: 'HA_OWNER_USERNAME', password: 'HA_OWNER_PASSWORD' } as const) : ({ user: 'HA_MEMBER_USERNAME', password: 'HA_MEMBER_PASSWORD' } as const);
      if (which === 'old') throw new Error('Only a household account this scenario made can change its password');
      await submitCredentials(ctx, { env: env.user }, which === 'wrong' ? { text: `wrong-${runTag()}` } : { env: env.password });
    }
    return { ...(await afterLogIn(ctx)), account };
  },

  async askedForCode(ctx: VerbContext): Promise<{ codeAsked: boolean; signedIn: boolean }> {
    const form = await until<FormState>(ctx, `(ha) => { const f = (${FORM_STATE})(ha); return { ...f, done: f.codeAsked }; }`, 'Look for the one-time code field', 10_000);
    await capture(ctx, 'Asked for a one-time code?');
    const signedIn = await read<{ signedIn: boolean }>(ctx, `(ha) => ({ signedIn: ha.deepAll('home-assistant-main').some(ha.visible) })`, 'Read whether the app is showing');
    return { codeAsked: form.data?.codeAsked === true, signedIn: signedIn.signedIn };
  },

  async enterCode(ctx: VerbContext, body?: { code?: string }): Promise<{ outcome: string; error: string | null }> {
    const secret = remembered(ctx, 'totpSecretValue', 'two-factor setup');
    const code = body?.code === 'wrong' ? wrongCode(secret) : currentCode(secret);
    const field = target('input[name="code"]');
    await waitFor(ctx, field, 'Wait for the code field');
    await type(ctx, field, code, body?.code === 'wrong' ? 'Enter a wrong code' : 'Enter the code the authenticator app shows');
    await press(ctx, target('ha-button', { text: 'Log in', within: LOGIN_FORM }), 'Press Log in');
    // The code field stays on screen while HA checks the code, so "asked for
    // a code" proves nothing here: wait for what this code should lead to,
    // the app or HA's error, and report whatever it was.
    const expectApp = body?.code !== 'wrong';
    const watch = await until<FormState & { app: boolean }>(
      ctx,
      `(ha) => {
        const form = (${FORM_STATE})(ha);
        const app = new RegExp(${JSON.stringify(DASHBOARD_PATH)}).test(location.pathname) && ha.deepAll('home-assistant-main').some(ha.visible);
        return { ...form, app, done: ${expectApp ? 'app' : '!!form.error && form.done'} };
      }`,
      expectApp ? 'Wait for Home Assistant to open' : 'Wait for Home Assistant to answer',
      20_000,
    );
    await capture(ctx, 'After entering the code');
    const data = watch.data;
    if (data?.app) return { outcome: 'signed-in', error: null };
    if (data?.error) return { outcome: 'refused', error: data.error };
    return { outcome: data?.codeAsked ? 'code-asked' : 'nothing', error: null };
  },

  async refused(ctx: VerbContext): Promise<{ onSignIn: boolean; error: string | null; signedIn: boolean }> {
    return stillOnSignIn(ctx);
  },
};

export const verbsMeta = {
  turnOnTwoFactor: { title: 'Turn on two-factor authentication' },
  prepareLockoutLift: { title: 'Prepare the way back from a sign-in ban' },
  setLockoutThreshold: { title: 'Lock out a client after failed sign-ins' },
  wrongPasswordTimes: { title: 'Sign in with a wrong password more times' },
  correctPasswordRefused: { title: 'Try the right password while banned' },
  lockedOut: { title: 'Check the browser is locked out' },
  waitForLockoutLifted: { title: 'Wait for the ban to be lifted' },
  turnLockoutOff: { title: 'Turn the sign-in lockout off again' },
  noLockout: { title: 'Check nobody is locked out any more' },
  twoFactorOn: { title: 'Check two-factor shows as on' },
  signOut: { title: 'Sign out from the profile' },
  stillSignedIn: { title: 'Check they are still signed in' },
  signInAsNewHouseholdMember: { title: 'Sign in to a new household account' },
  signInWithPassword: { title: 'Sign in with a username and password' },
  askedForCode: { title: 'Check for a one-time code request' },
  enterCode: { title: 'Enter a one-time code' },
  refused: { title: 'Check the sign-in was refused' },
};

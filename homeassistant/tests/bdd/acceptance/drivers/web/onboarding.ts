import { randomBytes } from 'node:crypto';

import type { VerbContext } from '@sageox/attest';

import { DASHBOARD_PATH, attachDownload, capture, goto, hover, press, read, target, type, until, waitFor, waitForPath, wheel } from './home.js';

// HA's first-run wizard. Each screen is its own custom element inside
// <ha-onboarding>, which is what the waits key on:
//   onboarding-welcome -> onboarding-create-user -> onboarding-core-config
//   (location, then country) -> onboarding-analytics -> onboarding-integrations
// or, to restore instead of starting over:
//   onboarding-welcome -> onboarding-restore-backup (upload, restore, status)
// (frontend src/onboarding/ at the release under test).

const LOCATION = 'onboarding-location';
const ANALYTICS = 'onboarding-analytics';
const INTEGRATIONS = 'onboarding-integrations';
const UPLOAD = 'onboarding-restore-backup-upload';
const RESTORE = 'onboarding-restore-backup-restore';

/** The four analytics switches inside `scope`, by their `name`; null while not drawn. */
function analyticsSwitches(scope: string): string {
  return `(ha) => {
    const host = ha.deepAll(${JSON.stringify(scope)})[0];
    const byName = {};
    for (const s of host ? ha.deepAll('ha-switch', host) : []) {
      if (ha.visible(s)) byName[s.getAttribute('name')] = { checked: s.checked === true, disabled: s.disabled === true };
    }
    const names = ['base', 'usage', 'statistics', 'diagnostics'];
    const out = {};
    for (const n of names) out[n] = byName[n] ? byName[n].checked : null;
    // Loaded once every switch is drawn and the page has stopped loading them.
    return { ...out, loaded: names.every((n) => byName[n]) && !byName.base.disabled };
  }`;
}

interface AnalyticsSwitches {
  [key: string]: boolean | null;
  base: boolean | null;
  usage: boolean | null;
  statistics: boolean | null;
  diagnostics: boolean | null;
  loaded: boolean;
}

/** The name a person's browser saves a backup download under, which HA's upload accepts (*.tar). */
function backupFileName(name: string): string {
  return `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.tar`;
}

export const verbs = {
  async welcome(ctx: VerbContext): Promise<{ heading: string; canCreate: boolean; canRestore: boolean }> {
    await waitFor(ctx, target('h1', { within: 'onboarding-welcome' }), 'Wait for the welcome screen', 30_000);
    return read(
      ctx,
      `(ha) => {
        const screen = ha.deepAll('onboarding-welcome').find(ha.visible);
        const heading = screen ? ha.deepAll('h1', screen).map(ha.text).find(Boolean) ?? '' : '';
        const buttons = screen ? ha.deepAll('ha-button, ha-list-item-button', screen).filter(ha.visible).map((b) => ha.text(b).split('\\n')[0]) : [];
        return {
          heading,
          canCreate: buttons.includes('Create my smart home'),
          canRestore: buttons.some((label) => /backup/i.test(label)),
        };
      }`,
      'Read the welcome screen',
    );
  },

  async start(ctx: VerbContext): Promise<{ started: boolean }> {
    await press(ctx, target('ha-button', { text: 'Create my smart home', within: 'onboarding-welcome' }), 'Press Create my smart home');
    await waitFor(ctx, target('input[name="name"]', { within: 'onboarding-create-user' }), 'Wait for the account form');
    return { started: true };
  },

  // The password is new per run and never leaves the session: it is
  // registered as a session secret before it is typed. The username is left
  // as HA suggests it from the name, as a person would.
  async createOwner(ctx: VerbContext, body?: { name?: string }): Promise<{ created: boolean; usernameSuggested: boolean }> {
    const name = body?.name;
    if (!name) throw new Error('createOwner needs the owner name from the step');
    const password = randomBytes(18).toString('base64url');
    ctx.exportPrivate('newOwnerPassword', password);

    const form = { within: 'onboarding-create-user' };
    await type(ctx, target('input[name="name"]', form), name, 'Enter the name');
    const { usernameSuggested } = await read<{ usernameSuggested: boolean }>(
      ctx,
      `(ha) => {
        const field = ha.deepAll('input[name="username"]').find(ha.visible);
        return { usernameSuggested: !!field && field.value.trim().length > 0 };
      }`,
      'Read the suggested username',
    );
    await type(ctx, target('input[name="password"]', form), password, 'Enter a password');
    await type(ctx, target('input[name="password_confirm"]', form), password, 'Confirm the password');
    await press(ctx, target('ha-button', { text: 'Create account', ...form }), 'Press Create account');
    await waitFor(ctx, target('h1', { text: 'Home location', within: 'onboarding-core-config' }), 'Wait for the home location screen', 20_000);
    return { created: true, usernameSuggested };
  },

  async confirmLocation(ctx: VerbContext): Promise<{ confirmed: boolean }> {
    await waitFor(ctx, target('h1', { text: 'Home location', within: 'onboarding-core-config' }), 'Wait for the home location screen');
    await press(ctx, target('ha-button', { text: 'Next', within: 'onboarding-core-config' }), 'Keep the suggested location');
    await waitFor(ctx, target('ha-country-picker', { within: 'onboarding-core-config' }), 'Wait for the country question');
    return { confirmed: true };
  },

  async confirmCountry(ctx: VerbContext): Promise<{ country: string | null; countryChosen: boolean }> {
    await waitFor(ctx, target('ha-country-picker', { within: 'onboarding-core-config' }), 'Wait for the country question');
    const { country } = await read<{ country: string | null }>(
      ctx,
      `(ha) => {
        const picker = ha.deepAll('ha-country-picker').find(ha.visible);
        return { country: picker && picker.value ? String(picker.value) : null };
      }`,
      'Read the suggested country',
    );
    await press(ctx, target('ha-button', { text: 'Next', within: 'onboarding-core-config' }), 'Keep the suggested country');
    await waitFor(ctx, target('ha-switch', { within: 'onboarding-analytics' }), 'Wait for the analytics question');
    return { country, countryChosen: country !== null };
  },

  // Asserting every switch is off is the point of the step, and it also keeps
  // disposable test instances from reporting analytics to Home Assistant.
  async keepAnalyticsOff(ctx: VerbContext): Promise<{ switches: number; allOff: boolean }> {
    await waitFor(ctx, target('ha-switch', { within: 'onboarding-analytics' }), 'Wait for the analytics question');
    const state = await read<{ switches: number; on: number }>(
      ctx,
      `(ha) => {
        const screen = ha.deepAll('onboarding-analytics').find(ha.visible);
        const switches = screen ? ha.deepAll('ha-switch', screen) : [];
        return { switches: switches.length, on: switches.filter((s) => s.checked === true).length };
      }`,
      'Read the analytics switches',
    );
    await press(ctx, target('ha-button', { text: 'Next', within: 'onboarding-analytics' }), 'Continue without sharing');
    await waitFor(ctx, target('ha-button', { text: 'Finish', within: 'onboarding-integrations' }), 'Wait for the last screen');
    return { switches: state.switches, allOff: state.switches > 0 && state.on === 0 };
  },

  // The address search on Home location, as a person uses it: type the
  // address, search, and keep the first place found (HA highlights it and
  // takes its country). The search runs from the browser against
  // OpenStreetMap, as it does for everyone.
  //
  // The field switches its end button from "Detect" (locate me) to "Search"
  // on a key release (onboarding-location `@keyup`), and the session's typing
  // inserts text without key events. A real Shift tap on the focused field,
  // held over a 1 px wheel nudge because the wheel gesture is the one way
  // ha-ui releases a key, gives HA the key release a person's own typing
  // would have. The button is checked to read "Search" before it is pressed:
  // pressing "Detect" would locate the test machine instead.
  async searchHomeAddress(ctx: VerbContext, body?: { address?: string }): Promise<{ places: string[]; found: boolean; countryAsked: boolean }> {
    const address = body?.address;
    if (!address) throw new Error('searchHomeAddress needs the address from the step');
    await waitFor(ctx, target('h1', { text: 'Home location', within: 'onboarding-core-config' }), 'Wait for the home location screen');
    // The location screen has the one text field.
    const field = target('input', { within: 'ha-input' });
    await type(ctx, field, address, `Type "${address}"`);
    await wheel(ctx, field, { deltaY: 1, modifiers: ['Shift'] }, 'Tap Shift in the address field');
    const button = target('ha-icon-button[slot="end"]', { within: LOCATION });
    const labelled = await until<{ label: string }>(
      ctx,
      `(ha) => { const b = ha.deepAll('ha-icon-button[slot="end"]', ha.deepAll('${LOCATION}')[0] || document).find(ha.visible); const label = b ? String(b.label || '') : ''; return { done: label === 'Search', label }; }`,
      'Wait for the field to offer Search',
      5_000,
    );
    if (!labelled.satisfied) throw new Error(`The address field offers "${labelled.data?.label ?? ''}", not Search`);
    await press(ctx, button, 'Press Search');
    const results = await until<{ places: string[]; error: string | null }>(
      ctx,
      `(ha) => {
        const screen = ha.deepAll('${LOCATION}')[0];
        const places = screen ? ha.deepAll('ha-list-item', screen).filter(ha.visible).map(ha.text).filter(Boolean) : [];
        const alert = screen ? ha.deepAll('ha-alert', screen).find(ha.visible) : null;
        const error = alert ? ha.text(alert) || 'error' : null;
        const busy = screen ? ha.deepAll('ha-spinner', screen).some(ha.visible) : true;
        return { done: !busy && (places.length > 0 || !!error), places: places.slice(0, 5), error };
      }`,
      'Wait for the places found',
      20_000,
    );
    await capture(ctx, 'The places found');
    const places = results.data?.places ?? [];
    const found = places.length > 0 && !/^No results$/.test(places[0]);
    if (!found) return { places, found, countryAsked: false };
    await press(ctx, target('ha-button', { text: 'Next', within: LOCATION }), 'Keep the first place found');
    // HA skips its country question when the place gave it a country and the
    // browser gave it a time zone; otherwise it asks, and the person keeps it.
    const next = await until<{ analytics: boolean; country: boolean }>(
      ctx,
      `(ha) => {
        const analytics = ha.deepAll('${ANALYTICS}').some(ha.visible);
        const country = ha.deepAll('ha-country-picker', ha.deepAll('onboarding-core-config')[0] || document).some(ha.visible);
        return { done: analytics || country, analytics, country };
      }`,
      'Wait for the next question',
      20_000,
    );
    const countryAsked = next.data?.country === true && next.data?.analytics !== true;
    if (countryAsked) await verbs.confirmCountry(ctx);
    await capture(ctx, 'After the home location');
    return { places, found, countryAsked };
  },

  // Analytics screen: turn on "Usage" (HA turns "Basic analytics" on with it,
  // as it says), leave the rest, and continue.
  async shareUsage(ctx: VerbContext): Promise<{ usage: boolean; base: boolean; statistics: boolean; diagnostics: boolean }> {
    const usage = target('ha-switch', { text: 'Usage', within: ANALYTICS });
    await waitFor(ctx, usage, 'Wait for the analytics question', 30_000);
    // The switches draw before HA has loaded the saved choices into them.
    await until(ctx, `(ha) => ({ done: (${analyticsSwitches(ANALYTICS)})(ha).loaded })`, 'Wait for the analytics choices to load', 30_000);
    await press(ctx, usage, 'Turn on sharing usage');
    const seen = await until<AnalyticsSwitches>(
      ctx,
      `(ha) => { const s = (${analyticsSwitches(ANALYTICS)})(ha); return { ...s, done: s.usage === true }; }`,
      'Wait for Usage to show on',
      10_000,
    );
    await capture(ctx, 'Usage turned on');
    const switches = seen.data;
    await press(ctx, target('ha-button', { text: 'Next', within: ANALYTICS }), 'Continue, sharing usage');
    await waitFor(ctx, target('ha-button', { text: 'Finish', within: INTEGRATIONS }), 'Wait for the last screen', 20_000);
    return {
      usage: switches?.usage === true,
      base: switches?.base === true,
      statistics: switches?.statistics === true,
      diagnostics: switches?.diagnostics === true,
    };
  },

  // Settings > System > Analytics after onboarding, freshly loaded (unless
  // `inPlace`): what HA saved from the onboarding choice.
  async analyticsKept(ctx: VerbContext, body?: { inPlace?: string }): Promise<{ loaded: boolean; usage: boolean; base: boolean; statistics: boolean; diagnostics: boolean }> {
    if (body?.inPlace !== 'yes') await goto(ctx, '/config/analytics', 'Open Settings > System > Analytics');
    const seen = await until<AnalyticsSwitches>(ctx, `(ha) => { const s = (${analyticsSwitches('ha-analytics')})(ha); return { ...s, done: s.loaded }; }`, 'Read the analytics switches', 20_000);
    await capture(ctx, 'The analytics switches');
    const s = seen.data;
    return { loaded: seen.satisfied, usage: s?.usage === true, base: s?.base === true, statistics: s?.statistics === true, diagnostics: s?.diagnostics === true };
  },

  // The integrations screen: one badge per integration HA found or set up
  // (it hides its own housekeeping ones), titled as the integration is named.
  async foundShown(ctx: VerbContext, body?: { integration?: string }): Promise<{ titles: string[]; shown: boolean; listed: boolean }> {
    const integration = body?.integration;
    if (!integration) throw new Error('foundShown needs the integration name from the step');
    // Discoveries stream in over the screen's subscription, so wait for the
    // one named rather than for the first badge.
    const seen = await until<{ titles: string[] }>(
      ctx,
      `(ha) => {
        const screen = ha.deepAll('${INTEGRATIONS}')[0];
        const titles = screen ? ha.deepAll('integration-badge', screen).filter(ha.visible).map((b) => String(b.title || '')).filter(Boolean) : [];
        return { done: titles.includes(${JSON.stringify(integration)}), titles };
      }`,
      `Wait for "${integration}" among what was found`,
      30_000,
    );
    await capture(ctx, 'What Home Assistant found');
    const titles = seen.data?.titles ?? [];
    return { titles, shown: titles.length > 0, listed: titles.includes(integration) };
  },

  // General settings after onboarding: what the regional fields show, and
  // the time zone of the browser Morgan onboarded from (HA takes the time
  // zone from the device, the units from the country).
  async regionShown(
    ctx: VerbContext,
    body?: { country?: string; unitSystem?: string; currency?: string },
  ): Promise<{ country: string; unitSystem: string; currency: string; timeZone: string; deviceTimeZone: string; countryMatches: boolean; unitSystemMatches: boolean; currencyMatches: boolean; timeZoneFromDevice: boolean }> {
    const want = { country: body?.country ?? '', unitSystem: body?.unitSystem ?? '', currency: body?.currency ?? '' };
    if (!want.country || !want.unitSystem || !want.currency) throw new Error('regionShown needs the country, unit system and currency from the step');
    await goto(ctx, '/config/general', 'Open Settings > System > General');
    const seen = await until<{ country: string; unitSystem: string; currency: string; timeZone: string; deviceTimeZone: string }>(
      ctx,
      `(ha) => {
        const shown = (css) => { const el = ha.deepAll(css)[0]; return el ? [el, ...ha.deepAll('*', el)].filter((e) => e.shadowRoot).map((e) => e.shadowRoot.textContent).join(' ').replace(/\\s+/g, ' ').trim() : ''; };
        const value = (css) => { const el = ha.deepAll(css)[0]; return el && el.value != null ? String(el.value) : ''; };
        // Each unit system option shows an example ("Celsius, kilograms") over
        // its name ("Metric"); the name is the option's description.
        const box = ha.deepAll('ha-select-box[name="unit_system"]')[0];
        const picked = box && Array.isArray(box.options) ? box.options.find((o) => o.value === box.value) : null;
        const unitSystem = picked ? String(picked.description || '') : '';
        const country = shown('ha-country-picker');
        const timeZone = value('ha-timezone-picker');
        return {
          done: !!country && !!timeZone && !!unitSystem,
          country,
          unitSystem,
          currency: shown('ha-currency-picker'),
          timeZone,
          deviceTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
        };
      }`,
      'Read the regional settings',
      20_000,
    );
    // Resting the pointer on the units brings the Region card on screen for the evidence.
    await hover(ctx, target('ha-select-box[name="unit_system"]'), 'The regional settings');
    const d = seen.data;
    const country = d?.country ?? '';
    const unitSystem = d?.unitSystem ?? '';
    const currency = d?.currency ?? '';
    // A picker shows its choice with extra text around the name ("Euro (EUR)"),
    // so the name or code from the step must appear in what it shows.
    return {
      country,
      unitSystem,
      currency,
      timeZone: d?.timeZone ?? '',
      deviceTimeZone: d?.deviceTimeZone ?? '',
      countryMatches: country.includes(want.country),
      unitSystemMatches: unitSystem === want.unitSystem,
      currencyMatches: currency.includes(want.currency),
      timeZoneFromDevice: !!d?.timeZone && d.timeZone === d.deviceTimeZone,
    };
  },

  // Welcome > "Or restore" > Upload backup.
  async chooseRestore(ctx: VerbContext): Promise<{ offered: boolean }> {
    await waitFor(ctx, target('h1', { within: 'onboarding-welcome' }), 'Wait for the welcome screen', 30_000);
    await press(ctx, target('ha-list-item-button', { textIncludes: 'Upload backup', within: 'onboarding-welcome' }), 'Choose to restore from an uploaded backup');
    const pick = target('ha-button', { text: 'Select backup file', within: UPLOAD });
    await waitFor(ctx, pick, 'Wait for the upload screen', 20_000);
    return { offered: true };
  },

  // Upload the backup this scenario's browser downloaded from the old home
  // (an earlier step makes and downloads it; backups.ts records its name).
  // HA uploads it as soon as it is chosen and then shows what it holds.
  async uploadOldBackup(ctx: VerbContext): Promise<{ uploaded: boolean; bytes: number | null; homeAssistantIncluded: boolean; askedForKey: boolean; error: string | null }> {
    const name = ctx.state.get('backup');
    if (typeof name !== 'string') throw new Error('No backup recorded yet: an earlier step must make and download one');
    const pick = target('ha-button', { text: 'Select backup file', within: UPLOAD });
    const { bytes } = await attachDownload(ctx, pick, backupFileName(name), 'Choose the downloaded backup file');
    const seen = await until<{ restore: boolean; included: boolean; askedForKey: boolean; error: string | null }>(
      ctx,
      `(ha) => {
        const restore = ha.deepAll('${RESTORE}').find(ha.visible);
        const upload = ha.deepAll('${UPLOAD}').find(ha.visible);
        const alert = [restore, upload].filter(Boolean).flatMap((s) => ha.deepAll('ha-alert', s)).find(ha.visible);
        const error = alert ? ha.text(alert) || (alert.shadowRoot ? alert.shadowRoot.textContent.trim() : 'error') : null;
        const included = !!restore && !!restore.backup && restore.backup.homeassistant_included === true;
        const askedForKey = !!restore && ha.deepAll('.encryption ha-input', restore).some(ha.visible);
        return { done: !!restore || !!error, restore: !!restore, included, askedForKey, error };
      }`,
      'Wait for Home Assistant to take the backup',
      120_000,
    );
    await capture(ctx, 'The backup to restore');
    const d = seen.data;
    return { uploaded: d?.restore === true, bytes, homeAssistantIncluded: d?.included === true, askedForKey: d?.askedForKey === true, error: d?.error ?? null };
  },

  // "Restore backup": Home Assistant answers by showing that the restore is
  // in progress (or, on a fast host, is already back at its sign-in page).
  async restoreOldBackup(ctx: VerbContext): Promise<{ started: boolean }> {
    await press(ctx, target('ha-progress-button', { text: 'Restore backup', within: RESTORE }), 'Press Restore backup');
    const started = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('onboarding-restore-backup-status').some(ha.visible) || ha.deepAll('input[name="username"]').some(ha.visible) })`,
      'Wait for the restore to start',
      60_000,
    );
    await capture(ctx, 'Restoring');
    return { started: started.satisfied };
  },

  // Wait while HA puts the backup in place and starts again; done when it
  // shows its sign-in page (the restored home is set up, so there is no
  // onboarding left) or says the restore failed.
  //
  // The restore page polls HA and, once HA answers as a set-up home, sends
  // the person to "/". On this harness the poll it sent as HA went down can
  // stay pending forever: the session browser reaches HA through the VM's
  // port forward, which can lose the closing of that connection (the same
  // request from the host fails at once). The page then shows "Restore in
  // progress" for good. So the wait also checks HA itself, a plain GET of
  // /api/onboarding every 5 s (404: HA is back and already set up), and if
  // the page has not moved on 30 s after HA is back, opens HA's address
  // again, as a person whose page froze would. `reopened` reports it.
  async startedFromBackup(ctx: VerbContext): Promise<{ signInShown: boolean; failed: boolean; reopened: number; path: string | null }> {
    const project = `(ha) => {
      const probe = window.__bddRestoreProbe || (window.__bddRestoreProbe = { at: 0, status: null });
      if (Date.now() - probe.at > 5000) {
        probe.at = Date.now();
        fetch('/api/onboarding', { cache: 'no-store', signal: AbortSignal.timeout(4000) }).then((r) => { probe.status = r.status; }, () => { probe.status = 0; });
      }
      const signIn = ha.deepAll('input[name="username"]').some(ha.visible);
      const status = ha.deepAll('onboarding-restore-backup-status')[0];
      const failed = !!status && /Restore failed/.test(status.shadowRoot ? status.shadowRoot.textContent || '' : '');
      return { done: signIn || failed, signIn, failed, haBack: probe.status === 404, path: location.pathname };
    }`;
    // A small backup restores and boots in about a minute on an idle host;
    // five leave room for a loaded one, inside the runtime's six-minute limit
    // for one step.
    const deadline = Date.now() + 300_000;
    let backSince: number | null = null;
    let reopened = 0;
    let last: { signIn: boolean; failed: boolean; haBack: boolean; path: string } | null = null;
    while (Date.now() < deadline) {
      const seen = await until<{ signIn: boolean; failed: boolean; haBack: boolean; path: string }>(
        ctx,
        project,
        'Wait for Home Assistant to start again from the backup',
        Math.max(1_000, Math.min(15_000, deadline - Date.now())),
      );
      last = seen.data;
      if (seen.satisfied) break;
      if (last?.haBack) backSince ??= Date.now();
      else backSince = null;
      if (backSince !== null && Date.now() - backSince > 30_000 && reopened < 3) {
        reopened += 1;
        backSince = null;
        await goto(ctx, '/', 'Open Home Assistant again: the restore page stopped checking').catch(() => undefined);
      }
    }
    await capture(ctx, 'After the restore');
    return { signInShown: last?.signIn === true, failed: last?.failed === true, reopened, path: last?.path ?? null };
  },

  // Which instance the scenario is on now: the restore's checks must read the
  // new install, never the old home the backup came from. With `automation`,
  // also whether the automation this scenario saved (its per-run name,
  // automations.ts `automationName`) is the one the step names.
  async onNewInstall(ctx: VerbContext, body?: { automation?: string }): Promise<{ slot: string; onNewInstall: boolean; automation: string | null; namedInStep: boolean }> {
    const slot = ctx.state.get('haSlot');
    const saved = ctx.state.get('automationName');
    const automation = typeof saved === 'string' ? saved : null;
    const named = body?.automation;
    return { slot: String(slot), onNewInstall: slot === 'onboarding', automation, namedInStep: !!named && !!automation && automation.startsWith(`${named} `) };
  },

  async finish(ctx: VerbContext): Promise<{ finished: boolean }> {
    await press(ctx, target('ha-button', { text: 'Finish', within: 'onboarding-integrations' }), 'Press Finish');
    // Finish exchanges an auth code for tokens and loads the whole app: the
    // slowest hop in the wizard, hence the longer budget.
    const finished = await waitForPath(ctx, DASHBOARD_PATH, 'Wait to land on the dashboard', 30_000);
    return { finished };
  },

  async overview(ctx: VerbContext, body?: { name?: string }): Promise<{ title: string; path: string; onOverview: boolean; greetedByName: boolean }> {
    const name = body?.name ?? '';
    // The app shell shows a "Loading..." screen first; the greeting heading is
    // the first thing that proves the dashboard itself rendered.
    await waitFor(ctx, target('h1, h2', { textIncludes: name }), 'Wait for the dashboard greeting', 30_000).catch(() => undefined);
    const page = await read<{ title: string; path: string; headings: string[] }>(
      ctx,
      `(ha) => ({
        title: document.title,
        path: location.pathname,
        headings: ha.deepAll('h1, h2').filter(ha.visible).map(ha.text).slice(0, 20),
      })`,
      'Read the dashboard',
    );
    return {
      title: page.title,
      path: page.path,
      onOverview: page.title.startsWith('Overview'),
      greetedByName: name !== '' && page.headings.some((heading) => heading.includes(name)),
    };
  },
};

export const verbsMeta = {
  welcome: { title: 'Read the onboarding welcome' },
  start: { title: 'Start creating a smart home' },
  createOwner: { title: 'Create the owner account' },
  confirmLocation: { title: 'Confirm the home location' },
  confirmCountry: { title: 'Confirm the country' },
  keepAnalyticsOff: { title: 'Keep analytics off' },
  searchHomeAddress: { title: 'Search for the home address' },
  shareUsage: { title: 'Share usage analytics' },
  analyticsKept: { title: 'Read the analytics settings after onboarding' },
  foundShown: { title: 'Read what Home Assistant found' },
  regionShown: { title: 'Read the regional settings after onboarding' },
  chooseRestore: { title: 'Choose to restore a backup' },
  uploadOldBackup: { title: 'Upload the downloaded backup' },
  restoreOldBackup: { title: 'Restore the uploaded backup' },
  startedFromBackup: { title: 'Wait for Home Assistant to start from the backup' },
  onNewInstall: { title: 'Check which install the scenario is on' },
  finish: { title: 'Finish onboarding' },
  overview: { title: 'Read the Overview dashboard' },
};

import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, goto, observe, press, read, target, until, waitFor } from './home.js';

// Settings > System > Labs: preview features an owner can turn on and off.
// Each feature is one card (`data-feature-id="<domain>.<feature>"`) with one
// Enable or Disable button; enabling opens a dialog that offers a backup
// first, disabling asks for confirmation.

const LABS_PATH = '/config/labs';
const LABS_PAGE = 'ha-config-labs';
const ENABLE_DIALOG = 'dialog-labs-preview-feature-enable';
const CONFIRM_DIALOG = 'dialog-box';
// The backup HA makes before enabling counts as an automatic backup; this
// sensor (from the backup integration every install has) holds when the last
// one finished.
const LAST_AUTOMATIC_BACKUP = 'Backup Last successful automatic backup';

// What each preview feature visibly does once it is on. Only features whose
// effect a person can see are listed; Winter mode draws falling snowflakes.
const EFFECTS: Readonly<Record<string, string>> = {
  'Winter mode': `(ha) => {
    const host = ha.deepAll('ha-snowflakes')[0];
    const flakes = host && host.shadowRoot ? host.shadowRoot.querySelectorAll('.snowflake').length : 0;
    return { showing: flakes > 0, detail: flakes + ' snowflakes' };
  }`,
};

function need(verb: string, body: Record<string, unknown> | undefined, ...keys: string[]): Record<string, string> {
  for (const key of keys) {
    if (typeof body?.[key] !== 'string' || body[key] === '') throw new Error(`${verb} needs ${keys.join(', ')}`);
  }
  return body as Record<string, string>;
}

interface Card extends JsonObject {
  id: string;
  enabled: boolean;
}

/** Page-side: the feature's card id and whether it is on (its button says Disable). */
async function card(ctx: VerbContext, feature: string): Promise<Card> {
  const seen = await until<{ id: string; enabled: boolean; button: string }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('${LABS_PAGE}')[0];
      const cards = page ? ha.deepAll('ha-card[data-feature-id]', page) : [];
      const card = cards.find((c) => ha.deepAll('h2', c).some((h) => ha.text(h) === ${JSON.stringify(feature)}));
      const button = card ? ha.deepAll('.card-actions > ha-button', card).map(ha.text).find(Boolean) ?? '' : '';
      return { done: !!card && button !== '', id: card ? card.dataset.featureId : '', enabled: button === 'Disable', button };
    }`,
    `Find the "${feature}" preview feature`,
    10_000,
  );
  if (!seen.satisfied || !seen.data) throw new Error(`Labs shows no preview feature named "${feature}"`);
  return { id: seen.data.id, enabled: seen.data.enabled };
}

function cardButton(id: string, text: 'Enable' | 'Disable') {
  return target('ha-button', { text, within: `ha-card[data-feature-id="${id}"]` });
}

/**
 * After confirming, HA either flips the card's button (the feature changed)
 * or shows a toast saying why it could not. Whichever comes first.
 */
async function outcome(ctx: VerbContext, feature: string, wantEnabled: boolean, timeoutMs: number) {
  const seen = await until<{ enabled: boolean; toast: string }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('${LABS_PAGE}')[0];
      const card = page ? ha.deepAll('ha-card[data-feature-id]', page).find((c) => ha.deepAll('h2', c).some((h) => ha.text(h) === ${JSON.stringify(feature)})) : undefined;
      const button = card ? ha.deepAll('.card-actions > ha-button', card).map(ha.text).find(Boolean) ?? '' : '';
      const toast = ha.deepAll('ha-toast').flatMap((t) => ha.deepAll('span.message', t)).filter(ha.visible).map(ha.text).find(Boolean) ?? '';
      const enabled = button === 'Disable';
      return { done: enabled === ${wantEnabled} || /failed/i.test(toast), enabled, toast };
    }`,
    `Wait for "${feature}" to turn ${wantEnabled ? 'on' : 'off'}`,
    timeoutMs,
  );
  await capture(ctx, `"${feature}" after the change`);
  return { enabled: seen.data?.enabled === true, toast: seen.data?.toast ?? '' };
}

/** Open Labs unless it is already the page on screen. */
async function ensureLabs(ctx: VerbContext): Promise<void> {
  const { path } = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Note the current page');
  if (path !== LABS_PATH) await verbs.open(ctx);
}

async function documentStamp(ctx: VerbContext): Promise<number> {
  const { stamp } = await read<{ stamp: number }>(ctx, '() => ({ stamp: performance.timeOrigin })', 'Note the loaded page');
  return stamp;
}

async function effect(ctx: VerbContext, feature: string): Promise<{ showing: boolean; detail: string }> {
  const project = EFFECTS[feature];
  if (!project) throw new Error(`No visible effect is known for "${feature}"; add it to EFFECTS in drivers/web/labs.ts`);
  return read<{ showing: boolean; detail: string }>(ctx, project, `Look for what "${feature}" does`);
}

export const verbs = {
  async open(ctx: VerbContext) {
    await goto(ctx, LABS_PATH, 'Open Settings > System > Labs');
    await waitFor(ctx, target('h1', { text: 'Home Assistant Labs', within: LABS_PAGE }), 'Wait for Labs');
    return { opened: true };
  },

  // The card's Enable button, then the dialog's Enable, with HA's "create a
  // backup before enabling" switch turned on when asked for. Starts from the
  // feature off: a run that left it on turns it off first, through the same
  // Disable a person would use.
  async enable(ctx: VerbContext, body?: { feature?: string; backup?: string }) {
    const { feature } = need('enable', body, 'feature');
    const backup = body?.backup === 'yes';
    await ensureLabs(ctx);
    let current = await card(ctx, feature);
    const leftOn = current.enabled;
    if (leftOn) {
      await verbs.disable(ctx, { feature });
      current = await card(ctx, feature);
    }
    const before = backup
      ? await observe<{ last: string | null }>(ctx, '/api/states', `(states) => { const s = states.find((e) => e.attributes && e.attributes.friendly_name === ${JSON.stringify(LAST_AUTOMATIC_BACKUP)}); return { done: true, last: s ? s.state : null }; }`, 'Note the last automatic backup')
      : null;
    ctx.state.set('labsLastBackupBefore', before?.data?.last ?? null);
    await press(ctx, cardButton(current.id, 'Enable'), `Press Enable on "${feature}"`);
    const backupSwitch = target('ha-switch', { within: ENABLE_DIALOG });
    await waitFor(ctx, backupSwitch, 'Wait for the enable dialog');
    const { offered, on } = await read<{ offered: string; on: boolean }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${ENABLE_DIALOG}')[0];
        const headline = dialog ? ha.deepAll('span[slot="headline"]', dialog).map(ha.text).find(Boolean) ?? '' : '';
        const sw = dialog ? ha.deepAll('ha-switch', dialog)[0] : undefined;
        return { offered: headline, on: !!sw && sw.checked === true };
      }`,
      'Read the backup offer',
    );
    if (backup !== on) await press(ctx, backupSwitch, backup ? 'Choose to make a backup first' : 'Choose not to make a backup');
    ctx.state.set('labsDocument', await documentStamp(ctx));
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Enable', within: ENABLE_DIALOG }), 'Press Enable');
    // A backup first can take a while on a loaded host; without one the
    // change is a single call.
    const after = await outcome(ctx, feature, true, backup ? 120_000 : 15_000);
    return { feature, backupOffered: offered, backupChosen: backup, leftOnByEarlierRun: leftOn, enabled: after.enabled, failure: /failed/i.test(after.toast) ? after.toast : null };
  },

  async disable(ctx: VerbContext, body?: { feature?: string }) {
    const { feature } = need('disable', body, 'feature');
    await ensureLabs(ctx);
    const current = await card(ctx, feature);
    if (current.enabled) {
      ctx.state.set('labsDocument', await documentStamp(ctx));
      await press(ctx, cardButton(current.id, 'Disable'), `Press Disable on "${feature}"`);
      const confirm = target('ha-button[slot="primaryAction"]', { text: 'Disable', within: CONFIRM_DIALOG });
      await waitFor(ctx, confirm, 'Wait for the confirmation');
      await press(ctx, confirm, 'Confirm Disable');
    }
    const after = await outcome(ctx, feature, false, 15_000);
    return { feature, disabled: !after.enabled, failure: /failed/i.test(after.toast) ? after.toast : null };
  },

  // The feature's own effect is on screen, on the same loaded page: nothing
  // had to restart or reload for it to work.
  async working(ctx: VerbContext, body?: { feature?: string }) {
    const { feature } = need('working', body, 'feature');
    const seen = await effect(ctx, feature);
    await capture(ctx, `"${feature}" at work`);
    const samePage = (await documentStamp(ctx)) === ctx.state.get('labsDocument');
    return { feature, showing: seen.showing, detail: seen.detail, withoutReload: samePage, running: (await observe(ctx, '/api/config', '(c) => ({ done: c.state === "RUNNING" })', 'Read whether Home Assistant is running', 3_000)).satisfied };
  },

  async backToBefore(ctx: VerbContext, body?: { feature?: string }) {
    const { feature } = need('backToBefore', body, 'feature');
    const current = await card(ctx, feature);
    const seen = await effect(ctx, feature);
    await capture(ctx, `Without "${feature}"`);
    const samePage = (await documentStamp(ctx)) === ctx.state.get('labsDocument');
    return { feature, off: !current.enabled, effectGone: !seen.showing, withoutReload: samePage };
  },

  // After a restart: Labs still shows the feature on, and its effect is drawn.
  async stillOn(ctx: VerbContext, body?: { feature?: string }) {
    const { feature } = need('stillOn', body, 'feature');
    await verbs.open(ctx);
    const current = await card(ctx, feature);
    const seen = await until<{ showing: boolean }>(ctx, `(ha) => { const e = (${EFFECTS[feature] ?? '() => ({ showing: false })'})(ha); return { ...e, done: e.showing }; }`, `Wait for "${feature}" to show`, 5_000);
    await capture(ctx, `"${feature}" after the restart`);
    return { feature, on: current.enabled, showing: seen.satisfied };
  },

  // The backup HA made when asked to: the last automatic backup is newer than
  // it was when the feature was turned on, and the backup list shows it.
  async backupMade(ctx: VerbContext) {
    const before = ctx.state.get('labsLastBackupBefore') as string | null | undefined;
    if (before === undefined) throw new Error('No preview feature was turned on with a backup in this scenario');
    const now = await observe<{ last: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((e) => e.attributes && e.attributes.friendly_name === ${JSON.stringify(LAST_AUTOMATIC_BACKUP)}); const last = s ? s.state : null; return { done: !!last && last !== 'unknown' && last !== ${JSON.stringify(before)}, last }; }`,
      'Read the last automatic backup',
    );
    await goto(ctx, '/config/backup/backups?type=automatic', 'Open the list of automatic backups');
    const listed = await until<{ rows: number }>(
      ctx,
      `(ha) => { const rows = ha.deepAll('div.mdc-data-table__row').filter(ha.visible).length; return { done: rows > 0, rows }; }`,
      'Wait for the backup list',
      10_000,
    );
    await capture(ctx, 'The backup list');
    return { newBackup: now.satisfied, last: now.data?.last ?? null, listed: listed.satisfied };
  },
};

export const verbsMeta = {
  open: { title: 'Open Labs' },
  enable: { title: 'Turn on a preview feature' },
  disable: { title: 'Turn off a preview feature' },
  working: { title: 'Check the preview feature works' },
  backToBefore: { title: 'Check Home Assistant is back to how it was' },
  stillOn: { title: 'Check the preview feature is still on' },
  backupMade: { title: 'Check a backup was made first' },
};

import type { VerbContext } from '@sageox/attest';

import { verbs as homeVerbs, capture, goto, observe, press, read, target, until, waitFor } from './home.js';
import { appears } from './login.js';
import { FORGE_APP, verbs as appVerbs, updateFromDialog } from './apps.js';

// Settings > System > Updates, and an update's own dialog (release notes,
// Install, Skip). The demo integration's updates are the subject: it builds
// them afresh, not yet installed, every time Home Assistant starts, which is
// how a scenario that installs one puts it back (a restart). A skip is
// remembered across restarts; "Clear skipped" undoes it.
//
// On Home Assistant OS (the `supervised` slot) the demo is absent; there the
// waiting update is an app's: "Example app" from the suite's app forge
// (drivers/web/apps.ts), whose author publishes a new version on cue.

const UPDATES = 'ha-config-section-updates';
// A skip or its undo round-trips through Home Assistant before the dialog
// redraws its button; on a host also running the HA OS VM and four sessions
// that took longer than 10 s, so it gets 30.
const SKIP_SETTLE_MS = 30_000;
const MORE_INFO = 'ha-more-info-dialog';

// The demo's updates, by the device name the Updates list shows.
const WITH_RELEASE_NOTES = 'Demo Update with Progress';
const TO_SKIP = 'Demo Living Room Bulb Update';
// The one Update all leaves out. It is also the slowest: the demo walks its
// install through 1000 progress steps (about eight minutes).
const SKIPPED_FROM_ALL = 'Demo Update with Decimal Progress';
const DEMO_INSTALLABLE = ['Demo add-on', 'Demo Living Room Bulb Update', 'Demo Update with Progress', 'Demo Update with Decimal Progress'];

interface UpdateState {
  [key: string]: string | boolean | null;
  entity: string | null;
  pending: boolean;
  installed: string | null;
  latest: string | null;
  skipped: string | null;
}

/** REST-side: the demo update entities whose friendly name is one of `names`. */
function updatesProjection(names: string[]): string {
  return `(states) => {
    const names = ${JSON.stringify(names)};
    const found = names.map((name) => {
      const s = states.find((e) => e.entity_id.startsWith('update.') && e.attributes && e.attributes.friendly_name === name);
      return s
        ? { name, entity: s.entity_id, pending: s.state === 'on' && !s.attributes.skipped_version, installed: s.attributes.installed_version || null, latest: s.attributes.latest_version || null, skipped: s.attributes.skipped_version || null }
        : { name, entity: null, pending: false, installed: null, latest: null, skipped: null };
    });
    return { done: true, updates: found };
  }`;
}

function onHomeAssistantOs(ctx: VerbContext): boolean {
  return ctx.state.get('haSlot') === 'supervised';
}

/** The app updates Home Assistant OS reports, read from the page's own state (no REST observer there). */
async function appUpdate(ctx: VerbContext, name: string): Promise<UpdateState> {
  const watch = await until<UpdateState>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      const s = Object.values(hass.states).find((e) => e.entity_id.startsWith('update.') && String(e.attributes.friendly_name || '') === ${JSON.stringify(`${name} Update`)});
      return s
        ? { done: true, entity: s.entity_id, pending: s.state === 'on' && !s.attributes.skipped_version, installed: s.attributes.installed_version || null, latest: s.attributes.latest_version || null, skipped: s.attributes.skipped_version || null }
        : { done: false, entity: null, pending: false, installed: null, latest: null, skipped: null };
    }`,
    `Read "${name}"'s update`,
    10_000,
  );
  return watch.data ?? { entity: null, pending: false, installed: null, latest: null, skipped: null };
}

async function demoUpdates(ctx: VerbContext, names: string[]): Promise<(UpdateState & { name: string })[]> {
  const seen = await observe<{ updates: (UpdateState & { name: string })[] }>(ctx, '/api/states', updatesProjection(names), 'Read the demo updates');
  return seen.data?.updates ?? [];
}

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must pick it`);
  return value;
}

async function openUpdates(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/config/updates', 'Open Settings > System > Updates');
  await waitFor(ctx, target('ha-card', { within: UPDATES }), 'Wait for Updates', 20_000);
}

/** An update's dialog, opened from its row in the Updates list. */
async function openUpdate(ctx: VerbContext, name: string): Promise<void> {
  await openUpdates(ctx);
  const row = target('span[slot="headline"]', { text: name, within: UPDATES });
  await waitFor(ctx, row, `Wait for ${name}`, 15_000);
  await press(ctx, row, `Open ${name}`);
  await waitFor(ctx, target('more-info-update', { within: MORE_INFO }), `Wait for ${name}'s dialog`, 15_000);
}

/**
 * Make sure the demo's updates are waiting: Clear skipped on any an earlier
 * run left skipped, and, only in a scenario tagged @restart, a restart if one
 * left any installed (the demo rebuilds them on start). Returns whether they
 * are all pending now.
 */
async function demoUpdatesWaiting(ctx: VerbContext, names: string[], mayRestart: boolean): Promise<boolean> {
  let updates = await demoUpdates(ctx, names);
  if (mayRestart && updates.some((u) => u.installed !== null && u.installed === u.latest)) {
    await homeVerbs.restart(ctx);
    updates = await demoUpdates(ctx, names);
  }
  for (const update of updates.filter((u) => u.skipped)) {
    // Skipped updates are listed only once the menu asks for them.
    await openUpdates(ctx);
    await verbs.showSkipped(ctx);
    await press(ctx, target('span[slot="headline"]', { text: update.name, within: UPDATES }), `Open ${update.name}`);
    await press(ctx, target('ha-button', { text: 'Clear skipped', within: MORE_INFO }), `Clear the skip on ${update.name}`);
    await until(ctx, `(ha) => ({ done: ha.deepAll('${MORE_INFO}').flatMap((d) => ha.deepAll('ha-button', d)).some((b) => ha.visible(b) && ha.text(b) === 'Skip') })`, 'Wait for the skip to clear', SKIP_SETTLE_MS);
  }
  updates = await demoUpdates(ctx, names);
  return updates.length === names.length && updates.every((u) => u.pending);
}

export const verbs = {
  async waitingWithReleaseNotes(ctx: VerbContext): Promise<{ waiting: boolean; update: string }> {
    ctx.state.set('update', WITH_RELEASE_NOTES);
    return { waiting: await demoUpdatesWaiting(ctx, [WITH_RELEASE_NOTES], true), update: WITH_RELEASE_NOTES };
  },

  async waitingToSkip(ctx: VerbContext): Promise<{ waiting: boolean; update: string }> {
    if (onHomeAssistantOs(ctx)) {
      const installed = await appVerbs.haveInstalled(ctx, { app: FORGE_APP });
      const newer = await appVerbs.newerVersionAvailable(ctx, { app: FORGE_APP });
      const update = `${FORGE_APP} ${String(ctx.state.get('forgeTag'))}`;
      ctx.state.set('update', update);
      return { waiting: installed.installed && newer.available, update };
    }
    ctx.state.set('update', TO_SKIP);
    return { waiting: await demoUpdatesWaiting(ctx, [TO_SKIP], false), update: TO_SKIP };
  },

  async severalWaiting(ctx: VerbContext): Promise<{ waiting: boolean; count: number }> {
    const waiting = await demoUpdatesWaiting(ctx, DEMO_INSTALLABLE, true);
    return { waiting, count: DEMO_INSTALLABLE.length };
  },

  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openUpdates(ctx);
    return { opened: true };
  },

  // Is the update among those waiting (the main list), or listed as skipped?
  async listed(ctx: VerbContext, body?: { where?: string }): Promise<{ waitingListed: boolean; skippedListed: boolean; update: string }> {
    const update = remembered(ctx, 'update', 'update');
    const where = body?.where ?? 'waiting';
    const expectation =
      where === 'waiting' ? 'waiting' : where === 'not-waiting' ? '!waiting' : 'skipped';
    const watch = await until<{ waiting: boolean; skipped: boolean }>(
      ctx,
      `(ha) => {
        const section = ha.deepAll('${UPDATES}')[0];
        const cards = section ? ha.deepAll('ha-card', section).filter(ha.visible) : [];
        const rowsIn = (card) => ha.deepAll('span[slot="headline"]', card).filter(ha.visible).map(ha.text);
        const titleOf = (card) => ha.deepAll('.title', card).map(ha.text).join(' ');
        let waiting = false;
        let skipped = false;
        for (const card of cards) {
          const listed = rowsIn(card).includes(${JSON.stringify(update)});
          if (!listed) continue;
          if (/skipped/i.test(titleOf(card))) skipped = true; else waiting = true;
        }
        return { done: ${expectation}, waiting, skipped };
      }`,
      'Look through the updates',
      10_000,
    );
    await capture(ctx, 'Updates');
    return { waitingListed: watch.data?.waiting === true, skippedListed: watch.data?.skipped === true, update };
  },

  async openTheUpdate(ctx: VerbContext): Promise<{ opened: boolean }> {
    const update = remembered(ctx, 'update', 'update');
    await openUpdate(ctx, update);
    return { opened: true };
  },

  async releaseNotes(ctx: VerbContext): Promise<{ shown: boolean; text: string }> {
    const watch = await until<{ text: string }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('more-info-update')[0];
        const notes = dialog ? ha.deepAll('ha-markdown', dialog).filter((m) => ha.visible(m) && !m.classList.contains('hidden')) : [];
        const text = notes.map((m) => (m.shadowRoot ? m.shadowRoot.textContent : m.textContent) || '').join(' ').trim();
        return { done: text.length > 0, text: text.slice(0, 300) };
      }`,
      'Wait for the release notes',
      10_000,
    );
    await capture(ctx, 'Release notes');
    return { shown: watch.satisfied, text: watch.data?.text ?? '' };
  },

  // Install from the open dialog, watching the progress bar the whole time.
  async install(ctx: VerbContext): Promise<{ started: boolean; progressSeen: boolean; finished: boolean }> {
    const update = remembered(ctx, 'update', 'update');
    await press(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), `Install ${update}`);
    const watch = await until<{ percent: number | null; installing: boolean; finished: boolean }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('more-info-update')[0];
        const bar = dialog ? ha.deepAll('ha-progress-bar', dialog).find(ha.visible) : null;
        const percent = bar && typeof bar.value === 'number' ? bar.value : null;
        const root = document.querySelector('home-assistant');
        const states = root && root.hass ? root.hass.states : {};
        const id = Object.keys(states).find((k) => k.startsWith('update.') && states[k].attributes.friendly_name === ${JSON.stringify(update)});
        const s = id ? states[id] : null;
        const finished = !!s && s.state === 'off' && s.attributes.installed_version === s.attributes.latest_version;
        return { done: finished, percent, installing: !!s && !!s.attributes.in_progress, progressShown: !!bar && percent !== null && percent > 0, finished };
      }`,
      'Watch the update install',
      60_000,
      ['progressShown', 'installing'],
    );
    const result = { started: watch.ever.installing === true || watch.satisfied, progressSeen: watch.ever.progressShown === true, finished: watch.satisfied };
    ctx.state.set('install', JSON.stringify(result));
    await capture(ctx, 'After installing');
    return result;
  },

  async progressSeen(ctx: VerbContext): Promise<{ progressSeen: boolean }> {
    const install = JSON.parse(remembered(ctx, 'install', 'install')) as { progressSeen: boolean };
    return { progressSeen: install.progressSeen };
  },

  // From the Updates list: the update's dialog, "Keep backup of the last
  // version" on, Update. Home Assistant OS only (the demo's updates offer no
  // backup).
  async installWithBackup(ctx: VerbContext): Promise<{ updated: boolean; backupChosen: boolean }> {
    const update = remembered(ctx, 'update', 'update');
    ctx.state.set('backupsAfter', String(Date.now()));
    await openUpdate(ctx, update);
    return updateFromDialog(ctx, update);
  },

  // Installed, as the dialog and Home Assistant both report it.
  async installed(ctx: VerbContext): Promise<{ installed: boolean; versionShown: boolean; version: string | null }> {
    const update = remembered(ctx, 'update', 'update');
    if (onHomeAssistantOs(ctx)) {
      const state = await appUpdate(ctx, update);
      // The app's own page shows the version it now runs.
      const page = await appVerbs.onNewerVersion(ctx, { app: FORGE_APP });
      await capture(ctx, `${update} installed`);
      return { installed: state.installed !== null && state.installed === state.latest && !state.pending, versionShown: page.newer, version: state.latest };
    }
    const [state] = await demoUpdates(ctx, [update]);
    const version = state?.latest ?? null;
    const shown = version
      ? await appears(ctx, target('.value', { text: version, within: MORE_INFO }), 'Read the installed version', 5_000)
      : false;
    await capture(ctx, `${update} installed`);
    return { installed: !!state && state.installed === state.latest && !state.pending, versionShown: shown, version };
  },

  async skip(ctx: VerbContext): Promise<{ skipped: boolean }> {
    const update = remembered(ctx, 'update', 'update');
    ctx.state.set('skippedUpdate', update);
    await openUpdate(ctx, update);
    await press(ctx, target('ha-button', { text: 'Skip', within: MORE_INFO }), `Skip ${update}`);
    const done = await until(ctx, `(ha) => ({ done: ha.deepAll('${MORE_INFO}').flatMap((d) => ha.deepAll('ha-button', d)).some((b) => ha.visible(b) && ha.text(b) === 'Clear skipped') })`, 'Wait for the skip to take', SKIP_SETTLE_MS);
    await capture(ctx, `${update} skipped`);
    // Back to the list, as a person closing the dialog would see it.
    await openUpdates(ctx);
    return { skipped: done.satisfied };
  },

  async skipOne(ctx: VerbContext): Promise<{ skipped: boolean; update: string }> {
    ctx.state.set('update', SKIPPED_FROM_ALL);
    const outcome = await verbs.skip(ctx);
    // Several updates are this scenario's subject from here on.
    ctx.state.set('update', 'several');
    return { ...outcome, update: SKIPPED_FROM_ALL };
  },

  async clearSkip(ctx: VerbContext): Promise<{ cleared: boolean }> {
    const update = remembered(ctx, 'skippedUpdate', 'skipped update');
    ctx.state.set('update', update);
    await openUpdates(ctx);
    await verbs.showSkipped(ctx);
    const row = target('span[slot="headline"]', { text: update, within: UPDATES });
    await press(ctx, row, `Open ${update}`);
    await press(ctx, target('ha-button', { text: 'Clear skipped', within: MORE_INFO }), `Clear the skip on ${update}`);
    const done = await until(ctx, `(ha) => ({ done: ha.deepAll('${MORE_INFO}').flatMap((d) => ha.deepAll('ha-button', d)).some((b) => ha.visible(b) && ha.text(b) === 'Skip') })`, 'Wait for the skip to clear', SKIP_SETTLE_MS);
    await openUpdates(ctx);
    return { cleared: done.satisfied };
  },

  async showSkipped(ctx: VerbContext): Promise<{ shown: boolean }> {
    await press(ctx, target('ha-icon-button[slot="trigger"]', { within: UPDATES }), 'Open the Updates menu');
    await press(ctx, target('ha-dropdown-item[value="show_skipped"]'), 'Choose Show skipped updates');
    const shown = await appears(ctx, target('.title', { textIncludes: 'skipped', within: UPDATES }), 'Wait for the skipped updates', 10_000);
    return { shown };
  },

  // The demo's updates under one card titled with the integration's name.
  async groupedCard(ctx: VerbContext): Promise<{ grouped: boolean; title: string | null; rows: string[] }> {
    const card = await until<{ title: string | null; rows: string[] }>(
      ctx,
      `(ha) => {
        const section = ha.deepAll('${UPDATES}')[0];
        const cards = section ? ha.deepAll('ha-card', section).filter(ha.visible) : [];
        const card = cards.find((c) => ha.deepAll('.title', c).some((t) => ha.text(t) === 'Demo'));
        const rows = card ? ha.deepAll('span[slot="headline"]', card).filter(ha.visible).map(ha.text) : [];
        return { done: rows.length > 1, title: card ? 'Demo' : null, rows };
      }`,
      'Find the Demo card',
      10_000,
    );
    await capture(ctx, 'The Demo updates card');
    return { grouped: card.satisfied, title: card.data?.title ?? null, rows: card.data?.rows ?? [] };
  },

  async updateAll(ctx: VerbContext): Promise<{ pressed: boolean; prompted: boolean }> {
    const mark = await read<{ found: number }>(
      ctx,
      `(ha) => {
        const section = ha.deepAll('${UPDATES}')[0];
        const cards = section ? ha.deepAll('ha-card', section).filter(ha.visible) : [];
        const card = cards.find((c) => ha.deepAll('.title', c).some((t) => ha.text(t) === 'Demo'));
        if (card) card.setAttribute('data-bdd-mark', 'demo-updates');
        return { found: card ? 1 : 0 };
      }`,
      'Find the Demo card',
    );
    if (mark.found !== 1) throw new Error('No Demo updates card');
    await press(ctx, target('ha-button', { text: 'Update all', within: '[data-bdd-mark="demo-updates"]' }), 'Press Update all');
    // "Without further prompts": no dialog of any kind may open while the
    // updates install.
    const watch = await until<{ prompted: boolean }>(
      ctx,
      `(ha) => {
        const prompted = ha.deepAll('dialog-box, ha-more-info-dialog').some((d) => ha.deepAll('*', d).some((e) => ha.visible(e) && (e.tagName === 'WA-DIALOG' || e.tagName === 'HA-DIALOG' || e.tagName === 'DIALOG')));
        const root = document.querySelector('home-assistant');
        const states = root && root.hass ? root.hass.states : {};
        const names = ${JSON.stringify(DEMO_INSTALLABLE)};
        const demo = Object.values(states).filter((s) => s.entity_id.startsWith('update.') && names.includes(s.attributes.friendly_name));
        const busy = demo.some((s) => s.attributes.in_progress);
        const pending = demo.filter((s) => s.state === 'on' && !s.attributes.skipped_version).length;
        return { done: !busy && pending === 0, prompted };
      }`,
      'Watch the updates install',
      90_000,
      ['prompted'],
    );
    await capture(ctx, 'After Update all');
    ctx.state.set('updateAllPrompted', watch.ever.prompted === true ? 'yes' : 'no');
    return { pressed: true, prompted: watch.ever.prompted === true };
  },

  // Home Assistant's own record: every demo update installed except the skipped one.
  async allButSkippedInstalled(ctx: VerbContext): Promise<{ othersInstalled: boolean; skippedNotInstalled: boolean; noPrompts: boolean; skipped: string }> {
    const skipped = remembered(ctx, 'skippedUpdate', 'skipped update');
    const updates = await demoUpdates(ctx, DEMO_INSTALLABLE);
    const others = updates.filter((u) => u.name !== skipped);
    const theSkipped = updates.find((u) => u.name === skipped);
    return {
      othersInstalled: others.length === DEMO_INSTALLABLE.length - 1 && others.every((u) => u.installed !== null && u.installed === u.latest),
      skippedNotInstalled: !!theSkipped && theSkipped.installed !== theSkipped.latest,
      noPrompts: ctx.state.get('updateAllPrompted') === 'no',
      skipped,
    };
  },

  async waitingAgain(ctx: VerbContext): Promise<{ waiting: boolean }> {
    const update = ctx.state.get('update');
    const names = typeof update === 'string' && update !== 'several' ? [update] : DEMO_INSTALLABLE;
    const updates = await demoUpdates(ctx, names);
    return { waiting: updates.length > 0 && updates.every((u) => u.pending) };
  },
};

export const verbsMeta = {
  waitingWithReleaseNotes: { title: 'An update with release notes is waiting' },
  waitingToSkip: { title: 'An update is waiting' },
  severalWaiting: { title: "Several of the demo's updates are waiting" },
  open: { title: 'Open Updates' },
  listed: { title: 'Look for the update' },
  openTheUpdate: { title: 'Open the update' },
  releaseNotes: { title: 'Read the release notes' },
  install: { title: 'Install the update' },
  installWithBackup: { title: 'Install the update with a backup first' },
  progressSeen: { title: 'Check progress was shown' },
  installed: { title: 'Check the update installed' },
  skip: { title: 'Skip the update' },
  skipOne: { title: 'Skip one of the updates' },
  clearSkip: { title: 'Stop skipping the update' },
  showSkipped: { title: 'Show skipped updates' },
  groupedCard: { title: "Find the integration's card" },
  updateAll: { title: 'Update all' },
  allButSkippedInstalled: { title: 'Check what was installed' },
  waitingAgain: { title: 'Check the updates are waiting again' },
};

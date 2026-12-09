import type { VerbContext } from '@sageox/attest';

import { capture, goto, paste, press, read, target, type, until, waitFor } from './home.js';
import { appears, runTag } from './login.js';

// Settings > System > Repairs: what needs the owner's attention, plus the
// two diagnostics its menu offers (System information, Integration startup
// times).

const REPAIRS = 'ha-config-repairs-dashboard';
const SYSTEM_INFO = 'dialog-system-information';
const STARTUP = 'dialog-integration-startup';

async function openRepairs(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/config/repairs', 'Open Settings > System > Repairs');
  await waitFor(ctx, target('ha-card', { within: REPAIRS }), 'Wait for Repairs', 20_000);
}

async function menu(ctx: VerbContext, item: string, label: string): Promise<void> {
  await press(ctx, target('ha-icon-button[slot="trigger"]', { within: REPAIRS }), 'Open the Repairs menu');
  await press(ctx, target(`ha-dropdown-item[value="${item}"]`), label);
}

// Which repair a scenario means, found by what Home Assistant put in it (the
// automation's name, the group's entity), never by its title: a group's
// repair is titled generically ("Device classes are not correct").
type RepairKey = { kind: 'automation'; name: string } | { kind: 'group'; entityId: string };

function repairKey(ctx: VerbContext, kind: string | undefined, name: string | undefined): RepairKey {
  if (!name) throw new Error('A repair is named by the automation or the sensor group it is about');
  const value = ctx.state.get(`repair:${kind}:${name}`);
  if (typeof value !== 'string') throw new Error(`No repair for the ${kind} "${name}" was raised in this scenario`);
  return JSON.parse(value) as RepairKey;
}

/** Page-side: does an issue belong to this key? */
function matches(key: RepairKey): string {
  return key.kind === 'automation'
    ? `(issue) => issue.domain === 'automation' && issue.translation_key === 'service_not_found' && issue.translation_placeholders && issue.translation_placeholders.name === ${JSON.stringify(key.name)}`
    : `(issue) => issue.domain === 'group' && issue.translation_key === 'device_classes_not_matching' && issue.translation_placeholders && issue.translation_placeholders.entity_id === ${JSON.stringify(key.entityId)}`;
}

/** The rows of the repairs list, as the person sees them, with the issue each one is. */
function rowsProjection(key: RepairKey, expectation: string): string {
  return `(ha) => {
    const page = ha.deepAll('${REPAIRS}')[0];
    const rows = page ? ha.deepAll('ha-list-item-button', page).filter((r) => r.issue && ha.visible(r)) : [];
    const mine = rows.filter((r) => (${matches(key)})(r.issue));
    const loaded = !!page && ha.deepAll('ha-card', page).some(ha.visible);
    const listed = mine.length > 0;
    return { loaded, listed, ignored: mine.some((r) => r.issue.ignored === true), title: mine.length ? ha.deepAll('[slot="headline"]', mine[0]).map(ha.text).join(' ') : null, done: loaded && (${expectation}) };
  }`;
}

async function markRow(ctx: VerbContext, key: RepairKey): Promise<string> {
  const mark = `repair-${runTag()}`;
  const { count } = await read<{ count: number }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('${REPAIRS}')[0];
      const rows = page ? ha.deepAll('ha-list-item-button', page).filter((r) => r.issue && ha.visible(r) && (${matches(key)})(r.issue)) : [];
      if (rows.length === 1) rows[0].setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      return { count: rows.length };
    }`,
    'Find the repair',
  );
  if (count !== 1) throw new Error(`Expected one matching repair, found ${count}`);
  return mark;
}

export const verbs = {
  // Pasted into a new automation's YAML editor (automations.createNew and
  // switchToYaml first): an automation calling an action no integration
  // provides. It saves fine; running it fails, and that raises the repair.
  async pasteUnknownAction(ctx: VerbContext, body?: { name?: string }): Promise<{ pasted: boolean; name: string }> {
    const base = body?.name;
    if (!base) throw new Error('pasteUnknownAction needs the automation name');
    const name = `${base} ${runTag()}`;
    const yaml = [`alias: "${name}"`, 'description: ""', 'triggers: []', 'conditions: []', 'actions:', '  - action: porch_chime.ring_twice', 'mode: single', ''].join('\n');
    await paste(ctx, target('.cm-content', { within: 'ha-code-editor' }), yaml, 'Paste the automation YAML');
    ctx.state.set('automationName', name);
    ctx.state.set(`repair:automation:${base}`, JSON.stringify({ kind: 'automation', name }));
    return { pasted: true, name };
  },

  // Settings > Helpers > Create helper > Group > Sensor group, members a
  // temperature and a humidity: Home Assistant raises a repair it cannot fix
  // (their device classes differ), the kind a person can only ignore.
  async createMixedSensorGroup(ctx: VerbContext, body?: { name?: string }): Promise<{ created: boolean; entityId: string | null }> {
    const base = body?.name;
    if (!base) throw new Error('createMixedSensorGroup needs the group name');
    const name = `${base} ${runTag()}`;
    await goto(ctx, '/config/helpers', 'Open Settings > Helpers');
    const create = target('ha-button[slot="fab"]', { within: 'ha-config-helpers' });
    await waitFor(ctx, create, 'Wait for Create helper', 20_000);
    await press(ctx, create, 'Press Create helper');
    const search = target('input', { within: 'dialog-helper-detail' });
    await waitFor(ctx, search, 'Wait for the helper types');
    await type(ctx, search, 'Group', 'Search for Group');
    await press(ctx, target('ha-list-item', { text: 'Group', within: 'dialog-helper-detail' }), 'Choose Group');
    const sensorGroup = target('ha-list-item', { textIncludes: 'Sensor group', within: 'dialog-data-entry-flow' });
    await waitFor(ctx, sensorGroup, 'Wait for the kinds of group', 20_000);
    await press(ctx, sensorGroup, 'Choose Sensor group');
    const flow = 'dialog-data-entry-flow';
    const nameField = target('input', { within: 'ha-selector-text' });
    await waitFor(ctx, nameField, 'Wait for the sensor group form', 15_000);
    await type(ctx, nameField, name, `Name it "${name}"`);
    for (const member of ['Outside Temperature', 'Outside Humidity']) {
      // The first member goes in the empty picker; each one after it starts
      // with the picker's Add entity button.
      const empty = target('ha-picker-field', { textIncludes: 'Select an entity', within: 'ha-selector-entity' });
      if (await appears(ctx, empty, 'Look for an empty member picker', 1_000)) await press(ctx, empty, 'Open the member picker');
      else await press(ctx, target('ha-button', { textIncludes: 'Add entity', within: 'ha-selector-entity' }), 'Press Add entity');
      const picker = target('input', { within: 'ha-picker-combo-box' });
      await waitFor(ctx, picker, 'Wait for the entity search');
      await type(ctx, picker, member, `Search for ${member}`);
      // A row's headline is the entity's own name; "Battery" of the
      // Outside Temperature device also mentions the device's name.
      const pick = `member-${runTag()}`;
      await until(
        ctx,
        `(ha) => {
          const rows = ha.deepAll('ha-picker-combo-box').flatMap((c) => ha.deepAll('ha-list-item-option', c)).filter(ha.visible);
          const row = rows.find((r) => ha.deepAll('[slot="headline"]', r).some((h) => ha.text(h) === ${JSON.stringify(member)}));
          if (row) row.setAttribute('data-bdd-mark', ${JSON.stringify(pick)});
          return { done: !!row };
        }`,
        `Find ${member} itself`,
        10_000,
      );
      await press(ctx, target(`[data-bdd-mark="${pick}"]`), `Pick ${member}`);
      await waitFor(ctx, target('ha-picker-field', { textIncludes: member, within: 'ha-selector-entity' }), `Wait for ${member} to be a member`);
    }
    // Type: how the group combines its members.
    const markType = `type-${runTag()}`;
    await read(ctx, `(ha) => { const f = ha.deepAll('${flow}')[0]; const sel = f ? ha.deepAll('ha-selector-select', f).find((s) => s.selector && s.selector.select && JSON.stringify(s.selector.select).includes('mean')) : null; if (sel) sel.setAttribute('data-bdd-mark', ${JSON.stringify(markType)}); return {}; }`, 'Find the Type choice');
    await press(ctx, target('ha-picker-field', { within: `[data-bdd-mark="${markType}"]` }), 'Open Type');
    await press(ctx, target('ha-dropdown-item', { text: 'Arithmetic mean', within: `[data-bdd-mark="${markType}"]` }), 'Choose Arithmetic mean');
    await press(ctx, target('ha-button', { text: 'Submit', within: flow }), 'Press Submit');
    const finish = target('ha-button', { text: 'Finish', within: flow });
    if (await appears(ctx, finish, 'Wait for the group to be created', 15_000)) await press(ctx, finish, 'Press Finish');
    const created = await until<{ entityId: string | null }>(
      ctx,
      `() => { const r = document.querySelector('home-assistant'); const states = r && r.hass ? r.hass.states : {}; const id = Object.keys(states).find((k) => k.startsWith('sensor.') && states[k].attributes.friendly_name === ${JSON.stringify(name)}); return { done: !!id, entityId: id || null }; }`,
      'Wait for the sensor group',
      15_000,
    );
    const entityId = created.data?.entityId ?? null;
    if (entityId) ctx.state.set(`repair:group:${base}`, JSON.stringify({ kind: 'group', entityId }));
    return { created: created.satisfied, entityId };
  },

  async openRepairs(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openRepairs(ctx);
    return { opened: true };
  },

  async repairListed(ctx: VerbContext, body?: { kind?: string; name?: string; expect?: string }): Promise<{ listed: boolean; title: string | null }> {
    const key = repairKey(ctx, body?.kind, body?.name);
    const want = body?.expect !== 'absent';
    // Read in place when Repairs is already showing (its "show ignored"
    // choice lives on the page); otherwise open it.
    const { here } = await read<{ here: boolean }>(ctx, `() => ({ here: location.pathname === '/config/repairs' })`, 'Is Repairs showing?');
    if (!here) await openRepairs(ctx);
    const watch = await until<{ listed: boolean; title: string | null }>(ctx, rowsProjection(key, want ? 'listed' : '!listed'), 'Look through the repairs', 20_000);
    await capture(ctx, 'Repairs');
    return { listed: watch.data?.listed === true, title: watch.data?.title ?? null };
  },

  // A repair Home Assistant can fix: its own flow, confirmed with Submit.
  async fixRepair(ctx: VerbContext, body?: { kind?: string; name?: string }): Promise<{ fixed: boolean }> {
    const key = repairKey(ctx, body?.kind, body?.name);
    await openRepairs(ctx);
    await until(ctx, rowsProjection(key, 'listed'), 'Wait for the repair', 20_000);
    const mark = await markRow(ctx, key);
    await press(ctx, target(`[data-bdd-mark="${mark}"]`), 'Open the repair');
    const flow = 'dialog-data-entry-flow';
    const submit = target('ha-button', { text: 'Submit', within: flow });
    await waitFor(ctx, submit, 'Wait for the repair to ask for confirmation', 15_000);
    await press(ctx, submit, 'Press Submit');
    const done = await until<{ done: boolean }>(ctx, `(ha) => ({ done: ha.deepAll('${flow}').some((d) => /Repaired|Success|Fixed/i.test(d.shadowRoot ? d.shadowRoot.textContent || '' : '')) })`, 'Wait for the repair to finish', 15_000);
    await capture(ctx, 'Repair finished');
    const close = target('ha-button', { text: 'Close', within: flow });
    if (await appears(ctx, close, 'Look for Close', 3_000)) await press(ctx, close, 'Close');
    return { fixed: done.satisfied };
  },

  // A repair it cannot fix: its dialog offers Ignore.
  async ignoreRepair(ctx: VerbContext, body?: { kind?: string; name?: string }): Promise<{ ignored: boolean }> {
    const key = repairKey(ctx, body?.kind, body?.name);
    await openRepairs(ctx);
    await until(ctx, rowsProjection(key, 'listed'), 'Wait for the repair', 20_000);
    const mark = await markRow(ctx, key);
    await press(ctx, target(`[data-bdd-mark="${mark}"]`), 'Open the repair');
    const ignore = target('ha-button[slot="secondaryAction"]', { text: 'Ignore', within: 'dialog-repairs-issue' });
    await waitFor(ctx, ignore, 'Wait for Ignore', 15_000);
    await press(ctx, ignore, 'Press Ignore');
    const gone = await until(ctx, rowsProjection(key, '!listed'), 'Wait for the repair to leave the list', 10_000);
    return { ignored: gone.satisfied };
  },

  async showIgnored(ctx: VerbContext): Promise<{ shown: boolean }> {
    await menu(ctx, 'toggle_ignored', 'Choose Show ignored repairs');
    return { shown: true };
  },

  async openSystemInformation(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openRepairs(ctx);
    await menu(ctx, 'system_information', 'Choose System information');
    const opened = await appears(ctx, target('ha-button[slot="primaryAction"]', { text: 'Copy', within: SYSTEM_INFO }), 'Wait for the system information', 20_000);
    return { opened };
  },

  // Copy, recording exactly what Home Assistant hands the clipboard. The
  // session browser refuses clipboard reads (NotAllowedError, no permission
  // prompt in a headless browser), so the text is caught on its way in: a
  // pass-through wrapper on navigator.clipboard.writeText, plus a copy-event
  // listener for HA's execCommand fallback (src/common/util/copy-clipboard.ts).
  async copySystemInformation(ctx: VerbContext): Promise<{ copied: boolean; toldCopied: boolean }> {
    const copy = target('ha-button[slot="primaryAction"]', { text: 'Copy', within: SYSTEM_INFO });
    // The dialog fills in section by section; copy once the version is there.
    await until(ctx, `(ha) => ({ done: ha.deepAll('${SYSTEM_INFO}').some((d) => /\\d{4}\\.\\d+\\.\\d+/.test(d.shadowRoot ? d.shadowRoot.textContent || '' : '')) })`, 'Wait for the version to load', 15_000);
    await read(
      ctx,
      `() => {
        window.__bddCopied = { text: null, written: null, via: null };
        if (navigator.clipboard && !navigator.clipboard.__bddWrapped) {
          const write = navigator.clipboard.writeText.bind(navigator.clipboard);
          navigator.clipboard.writeText = (text) => {
            window.__bddCopied = { text: String(text), written: null, via: 'clipboard' };
            return write(text).then(
              (value) => { window.__bddCopied.written = true; return value; },
              (err) => { window.__bddCopied.written = false; throw err; },
            );
          };
          navigator.clipboard.__bddWrapped = true;
        }
        document.addEventListener('copy', (event) => {
          const source = event.composedPath()[0];
          const text = source && 'value' in source ? String(source.value) : String(document.getSelection());
          window.__bddCopied = { text, written: true, via: 'copy-event' };
        }, { capture: true, once: true });
        return {};
      }`,
      'Watch what reaches the clipboard',
    );
    await press(ctx, copy, 'Press Copy');
    const told = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('ha-toast').some((t) => ha.deepAll('span.message', t).some((m) => ha.visible(m) && /Copied to clipboard/.test(ha.text(m)))) })`,
      'Wait for "Copied to clipboard"',
      5_000,
    );
    await capture(ctx, 'Copied');
    return { copied: true, toldCopied: told.satisfied };
  },

  async copiedTextNamesVersion(ctx: VerbContext): Promise<{ copied: boolean; namesRunningVersion: boolean; version: string | null; versionLine: string | null; via: string | null }> {
    const copied = await until<{ text: string | null; written: boolean | null; via: string | null; version: string | null }>(
      ctx,
      `() => {
        const root = document.querySelector('home-assistant');
        const version = root && root.hass && root.hass.config ? root.hass.config.version : null;
        const c = window.__bddCopied || { text: null, written: null, via: null };
        // HA falls back to execCommand when writeText is refused; wait for whichever finishes.
        return { done: c.written === true, text: c.text ? c.text.slice(0, 4000) : null, written: c.written, via: c.via, version };
      }`,
      'Read what was copied',
      10_000,
    );
    const data = copied.data;
    const version = data?.version ?? null;
    // The copy is a Markdown table; Home Assistant's own row reads "version | core-2026.11.0".
    const versionLine = (data?.text ?? '').split('\n').map((line) => line.trim()).find((line) => line.startsWith('version |')) ?? null;
    return {
      copied: data?.written === true && !!data.text,
      namesRunningVersion: !!version && versionLine !== null && (versionLine === `version | ${version}` || versionLine === `version | core-${version}`),
      version,
      versionLine,
      via: data?.via ?? null,
    };
  },

  async openStartupTimes(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openRepairs(ctx);
    await menu(ctx, 'integration_startup_time', 'Choose Integration startup times');
    const opened = await appears(ctx, target('ha-list-item-button', { within: STARTUP }), 'Wait for the startup times', 20_000);
    return { opened };
  },

  async startupTimes(ctx: VerbContext): Promise<{ integrations: number; withTimes: number; everyOneTimed: boolean; includesDemo: boolean }> {
    const rows = await read<{ rows: string[] }>(
      ctx,
      `(ha) => { const d = ha.deepAll('${STARTUP}')[0]; return { rows: d ? ha.deepAll('ha-list-item-button', d).filter(ha.visible).map(ha.text) : [] }; }`,
      'Read the startup times',
    );
    await capture(ctx, 'Integration startup times');
    // Each row ends with its setup time, e.g. "Demo demo 0.12 s".
    const timed = (row: string) => /\d+\.\d+ s$/.test(row.trim());
    return {
      integrations: rows.rows.length,
      withTimes: rows.rows.filter(timed).length,
      everyOneTimed: rows.rows.length > 0 && rows.rows.every(timed),
      includesDemo: rows.rows.some((row) => row.includes('Demo')),
    };
  },
};

export const verbsMeta = {
  pasteUnknownAction: { title: 'Paste an automation calling an unknown action' },
  createMixedSensorGroup: { title: 'Create a sensor group mixing a temperature and a humidity' },
  openRepairs: { title: 'Open the repairs' },
  repairListed: { title: 'Look for the repair' },
  fixRepair: { title: 'Fix the repair' },
  ignoreRepair: { title: 'Ignore the repair' },
  showIgnored: { title: 'Show ignored repairs' },
  openSystemInformation: { title: 'Open System information' },
  copySystemInformation: { title: 'Copy the system information' },
  copiedTextNamesVersion: { title: 'Read what was copied' },
  openStartupTimes: { title: 'Open Integration startup times' },
  startupTimes: { title: 'Read the integration startup times' },
};

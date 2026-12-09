import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, drag, goto, paste, press, read, target, until, waitFor } from './home.js';
import { blobCsv, watchBlobs } from './history.js';
import { downloadStarted, watchDownloads } from './logs.js';
import { detailsOf, entityIdOf, markOne, MORE_INFO, openDetailsOf, pickOption, pickerReady, remembered, shownName, tag, toggleInDetails, untilState } from './more-info.js';

// Activity (/logbook, src/panels/logbook in home-assistant/frontend): the
// home's diary, newest first, grouped under day headers ("Today · <date>").
// Each row names what changed, its new state, the time and who or what caused
// it ("By Jordan Example", "By automation: <name>"). Pressing a row opens
// what happened: the chain of causes that led to it (2026.9).
//
// Rows are found by what they are about and when they happened: a scenario
// notes the time before it changes anything (`changesSince`), so rows other
// scenarios add to the shared diary never count. That time is Home
// Assistant's own (the device's last change as HA stamped it), never the
// browser's: the session browser's clock can drift from HA's by seconds,
// and a row is stamped by HA.

const PANEL = 'ha-panel-logbook';

// Page-side source: every rendered Activity row in screen order, with the day
// header it sits under, its displayed lines and its cause line.
const ROWS = `
  const shownLines = (el) => [el, ...ha.deepAll('*', el)].map((e) => e.shadowRoot).filter(Boolean)
    .flatMap((r) => [...r.children]).map((c) => c.innerText || '').join('\\n')
    .split('\\n').map((s) => s.trim()).filter(Boolean);
  const rows = [];
  let day = '';
  for (const box of ha.deepAll('div.entry-container').filter(ha.visible)) {
    const header = box.querySelector('h4.date');
    if (header) day = (header.innerText || '').trim();
    const entry = box.querySelector('ha-logbook-entry');
    if (!entry || !entry.item) continue;
    const cause = ha.deepAll('.cause-line', entry)[0];
    rows.push({ day, entity: entry.item.entity_id || '', when: entry.item.when, state: entry.item.state || '', lines: shownLines(entry), cause: cause ? (cause.innerText || '').replace(/\\s+/g, ' ').trim() : '' });
  }
`;

interface Row extends JsonObject {
  day: string;
  entity: string;
  when: number;
  state: string;
  lines: string[];
  cause: string;
}

function since(ctx: VerbContext): number {
  return Number(remembered(ctx, 'changesSince'));
}

// A row counts only if it came after the noted change. The noted time is
// the frontend's copy of HA's stamp, rounded to the millisecond, while a row
// carries the stamp to the microsecond: the row for the noted change itself
// (switching the device off first) must not count, and nothing a scenario
// does next lands within half a second of it.
const AFTER_NOTED_S = 0.5;

/**
 * When Home Assistant last changed the device's state, in seconds, from the
 * frontend's own copy of its state (HA's clock, not the browser's).
 */
async function lastChangedAt(ctx: VerbContext, device: string): Promise<number> {
  const { at } = await read<{ at: number | null }>(
    ctx,
    `() => {
      const states = document.querySelector('home-assistant').hass.states;
      const found = Object.values(states).filter((s) => s.attributes.friendly_name === ${JSON.stringify(device)});
      return { at: found.length === 1 ? Date.parse(found[0].last_changed) / 1000 : null };
    }`,
    `Note when Home Assistant last changed ${device}`,
  );
  if (at === null || !Number.isFinite(at)) throw new Error(`Expected one device named "${device}" to note its last change`);
  return at;
}

/** This scenario's Activity rows about `entityId`, oldest first, once at least `count` have rendered. */
async function rowsAbout(ctx: VerbContext, entityId: string, count: number, label: string): Promise<Row[]> {
  const settled = await until<{ rows: Row[] }>(
    ctx,
    `(ha) => {
      ${ROWS}
      const mine = rows.filter((r) => r.entity === ${JSON.stringify(entityId)} && r.when > ${since(ctx) + AFTER_NOTED_S}).sort((a, b) => a.when - b.when);
      return { done: mine.length >= ${count}, rows: mine };
    }`,
    label,
    20_000,
  );
  return settled.data?.rows ?? [];
}

async function openActivity(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/logbook', 'Open Activity');
  await waitFor(ctx, target('ha-logbook', { within: PANEL }), 'Wait for Activity', 20_000);
}

/** Paste an automation into the YAML editor that is open (automations driver: createNew, switchToYaml). */
async function pasteAutomation(ctx: VerbContext, name: string, lines: string[]): Promise<string> {
  const named = `${name} ${tag()}`;
  await paste(ctx, target('.cm-content', { within: 'ha-code-editor' }), [`alias: "${named}"`, 'description: ""', ...lines, 'mode: single', ''].join('\n'), 'Paste the automation YAML');
  ctx.state.set('automationName', named);
  ctx.state.set(`logbook:automation:${name}`, named);
  return named;
}

function automationNamed(ctx: VerbContext, name: string): string {
  return remembered(ctx, `logbook:automation:${name}`);
}

/** A command button (ha-control-button) in the details, by its label property. */
function markCommand(ctx: VerbContext, label: string): Promise<string> {
  return markOne(
    ctx,
    `(ha) => ha.deepAll('ha-control-button', ha.deepAll('${MORE_INFO}')[0] || document).filter(ha.visible).filter((b) => b.label === ${JSON.stringify(label)})`,
    `Find ${label}`,
  );
}


// --- Narrowing Activity down (2026.9: sources pane, "Triggered by") --------

const CAUSES = 'ha-filter-logbook-causes';

/** Open the "Triggered by" filter unless it is open already; its options draw when it is. */
async function openCauses(ctx: VerbContext): Promise<void> {
  const { open } = await read<{ open: boolean }>(
    ctx,
    `(ha) => ({ open: ha.deepAll('ha-list-item-option', ha.deepAll('${CAUSES}')[0] || document).some(ha.visible) })`,
    'Is "Triggered by" open?',
  );
  if (!open) await press(ctx, target('ha-expansion-panel', { within: CAUSES }), 'Open "Triggered by"');
  await waitFor(ctx, target('ha-list-item-option', { text: 'Automations', within: CAUSES }), 'Wait for what can trigger a change');
}

/** This run's rows about the device, as rendered now, once the list settled per `settled`. */
async function untilRows(ctx: VerbContext, entityId: string, settled: 'shown' | 'gone', label: string): Promise<{ satisfied: boolean; mine: number; others: number }> {
  const watch = await until<{ mine: number; others: number }>(
    ctx,
    `(ha) => {
      ${ROWS}
      const mine = rows.filter((r) => r.entity === ${JSON.stringify(entityId)} && r.when > ${since(ctx) + AFTER_NOTED_S}).length;
      const others = rows.length - mine;
      // "gone" needs a drawn list that still shows something else: an empty
      // list while Activity reloads proves nothing.
      return { done: ${settled === 'shown' ? 'mine > 0' : 'mine === 0 && others > 0'}, mine, others };
    }`,
    label,
    15_000,
  );
  return { satisfied: watch.satisfied, mine: watch.data?.mine ?? 0, others: watch.data?.others ?? 0 };
}

export const verbs = {
  // Switch the device off from its details if it is on, then note the time:
  // every later step reads only what happens from here on.
  async startFromOff(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; off: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('startFromOff needs the device');
    await openDetailsOf(ctx, device);
    const on = await untilState(ctx, device, "stateObj.state === 'on'", `Is ${device} on?`, 500);
    const off = on.satisfied ? await toggleInDetails(ctx, device, 'off') : true;
    // HA's stamp of the device going off (or of its last change, if it was
    // already off): every row this scenario reads comes after it.
    ctx.state.set('changesSince', String(await lastChangedAt(ctx, device)));
    return { device, off };
  },

  async switchOnInDetails(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; on: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('switchOnInDetails needs the device');
    await detailsOf(ctx, device);
    return { device, on: await toggleInDetails(ctx, device, 'on') };
  },

  // A window or door opened from its details ("Open cover"), closed first if
  // it was open, with the time noted before anything changes.
  async openCoverFromClosed(ctx: VerbContext, body?: { cover?: string }): Promise<{ cover: string; opened: boolean }> {
    const cover = body?.cover;
    if (!cover) throw new Error('openCoverFromClosed needs the window or door');
    await openDetailsOf(ctx, cover);
    const closed = await untilState(ctx, cover, "stateObj.state === 'closed'", `Is ${cover} closed?`, 500);
    if (!closed.satisfied) {
      await press(ctx, target(await markCommand(ctx, 'Close cover')), `Close ${cover}`);
      await untilState(ctx, cover, "stateObj.state === 'closed'", `Wait for ${cover} to close`, 30_000);
    }
    await press(ctx, target(await markCommand(ctx, 'Open cover')), `Open ${cover}`);
    const open = await untilState(ctx, cover, "stateObj.state === 'open'", `Wait for ${cover} to open`, 30_000);
    return { cover, opened: open.satisfied };
  },

  // An automation with no trigger of its own that switches the device off;
  // run by hand (automations driver: run).
  async pasteSwitchOff(ctx: VerbContext, body?: { name?: string; device?: string }): Promise<{ pasted: boolean; name: string }> {
    if (!body?.name || !body.device) throw new Error('pasteSwitchOff needs the name and the device');
    const id = await entityIdOf(ctx, shownName(ctx, body.device));
    const name = await pasteAutomation(ctx, body.name, ['triggers: []', 'conditions: []', 'actions:', `  - action: ${id.split('.')[0]}.turn_off`, '    target:', `      entity_id: ${id}`]);
    return { pasted: true, name };
  },

  // An automation that switches `device` on when `trigger` opens.
  async pasteOnWhenOpened(ctx: VerbContext, body?: { name?: string; device?: string; trigger?: string }): Promise<{ pasted: boolean; name: string }> {
    if (!body?.name || !body.device || !body.trigger) throw new Error('pasteOnWhenOpened needs the name, the device and what opens');
    const id = await entityIdOf(ctx, shownName(ctx, body.device));
    const triggerId = await entityIdOf(ctx, shownName(ctx, body.trigger));
    const name = await pasteAutomation(ctx, body.name, [
      'triggers:',
      '  - trigger: state',
      `    entity_id: ${triggerId}`,
      '    to: open',
      'conditions: []',
      'actions:',
      `  - action: ${id.split('.')[0]}.turn_on`,
      '    target:',
      `      entity_id: ${id}`,
    ]);
    return { pasted: true, name };
  },

  async untilDeviceIs(ctx: VerbContext, body?: { device?: string; state?: string }): Promise<{ device: string; reached: boolean }> {
    if (!body?.device || !body.state) throw new Error('untilDeviceIs needs the device and the state');
    const reached = await untilState(ctx, shownName(ctx, body.device), `stateObj.state === ${JSON.stringify(body.state)}`, `Wait for ${body.device} to be ${body.state}`, 20_000);
    return { device: body.device, reached: reached.satisfied };
  },

  // Put the window and the device back as the scenario found them: the
  // window closed (from its details) and the device off.
  async closeCoverAndSwitchOff(ctx: VerbContext, body?: { cover?: string; device?: string }): Promise<{ closed: boolean; off: boolean }> {
    if (!body?.cover || !body.device) throw new Error('closeCoverAndSwitchOff needs the window and the device');
    await openDetailsOf(ctx, body.cover);
    const open = await untilState(ctx, body.cover, "stateObj.state === 'closed'", `Is ${body.cover} closed?`, 500);
    if (!open.satisfied) await press(ctx, target(await markCommand(ctx, 'Close cover')), `Close ${body.cover}`);
    const closed = await untilState(ctx, body.cover, "stateObj.state === 'closed'", `Wait for ${body.cover} to close`, 30_000);
    await openDetailsOf(ctx, body.device);
    const on = await untilState(ctx, body.device, "stateObj.state === 'on'", `Is ${body.device} on?`, 500);
    const off = on.satisfied ? await toggleInDetails(ctx, body.device, 'off') : true;
    return { closed: closed.satisfied, off };
  },

  async switchOffInDetails(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; off: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('switchOffInDetails needs the device');
    await detailsOf(ctx, device);
    return { device, off: await toggleInDetails(ctx, device, 'off') };
  },

  // Activity, then its date range picker > Last 7 days.
  async openLastWeek(ctx: VerbContext): Promise<{ opened: boolean; range: string }> {
    await openActivity(ctx);
    await press(ctx, target('ha-assist-chip', { within: 'ha-date-range-nav' }), 'Open the date range');
    await press(ctx, target('ha-list-item', { text: 'Last 7 days' }), 'Choose Last 7 days', 15_000);
    // A preset applies at once; the picker closes by itself or on Select.
    const { stillOpen } = await read<{ stillOpen: boolean }>(ctx, `(ha) => ({ stillOpen: ha.deepAll('ha-button').some((b) => ha.visible(b) && (b.innerText || '').trim() === 'Select') })`, 'Is the picker still open?');
    if (stillOpen) await press(ctx, target('ha-button', { text: 'Select' }), 'Press Select');
    const settled = await until<{ range: string }>(
      ctx,
      `(ha) => {
        const chip = ha.deepAll('ha-assist-chip', ha.deepAll('ha-date-range-nav')[0] || document).find(ha.visible);
        const panel = ha.deepAll('${PANEL}')[0];
        const start = panel && panel._time && panel._time.range ? panel._time.range[0] : null;
        const days = start ? (Date.now() - new Date(start).getTime()) / 86400000 : 0;
        return { done: days > 6 && days < 8, range: chip ? String(chip.label || chip.innerText || '').trim() : '' };
      }`,
      'Wait for the last 7 days',
      10_000,
    );
    await waitFor(ctx, target('ha-logbook', { within: PANEL }), 'Activity for the last 7 days');
    return { opened: settled.satisfied, range: settled.data?.range ?? '' };
  },

  // The page's menu > Download data: Activity hands the browser activity.csv.
  async export(ctx: VerbContext): Promise<{ started: boolean; name: string | null }> {
    const before = await watchDownloads(ctx);
    ctx.state.set('blobsBefore', String(await watchBlobs(ctx)));
    const menu = await markOne(ctx, `(ha) => ha.deepAll('ha-icon-button[slot="trigger"]', ha.deepAll('${PANEL}')[0] || document).filter(ha.visible).slice(0, 1)`, 'Find the Activity menu');
    await press(ctx, target(menu), 'Open the Activity menu');
    await press(ctx, target('ha-dropdown-item[value="download"]', { within: PANEL }), 'Choose Download data');
    const name = await downloadStarted(ctx, before, 'Wait for the download to start');
    return { started: name !== null, name };
  },

  // The file lists this run's changes to the device, each with its time, and
  // no row twice.
  async exportedEntries(ctx: VerbContext, body?: { device?: string }): Promise<{ found: boolean; header: string; mine: string[]; timed: boolean; onThenOff: boolean; noDuplicates: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('exportedEntries needs the device');
    const id = await entityIdOf(ctx, device);
    const { found, header, rows } = await blobCsv(ctx, Number(ctx.state.get('blobsBefore') ?? 0), 'Read the file Activity downloaded');
    await capture(ctx, 'Activity after the export');
    const columns = header.split(',');
    const at = (name: string) => columns.indexOf(name);
    const sinceMs = (since(ctx) + AFTER_NOTED_S) * 1000;
    const mine = rows.filter((r) => r[at('entity_id')] === id && Date.parse(r[at('time')]) > sinceMs)
      .sort((a, b) => Date.parse(a[at('time')]) - Date.parse(b[at('time')]));
    const lines = rows.map((r) => r.join(','));
    return {
      found: found && at('time') === 0 && at('entity_id') > 0,
      header,
      mine: mine.map((r) => `${r[at('time')]} ${r[at('state')]}`),
      timed: mine.length > 0 && mine.every((r) => Number.isFinite(Date.parse(r[at('time')]))),
      onThenOff: mine.length === 2 && mine[0][at('state')] === 'on' && mine[1][at('state')] === 'off',
      noDuplicates: new Set(lines).size === lines.length,
    };
  },

  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openActivity(ctx);
    return { opened: true };
  },

  // This scenario's rows about the device, and the day header above them.
  async underToday(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; days: string[]; underToday: boolean; count: number }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('underToday needs the device');
    const rows = await rowsAbout(ctx, await entityIdOf(ctx, device), 2, `Find this run's ${device} rows`);
    await capture(ctx, `${device} in Activity`);
    const days = [...new Set(rows.map((r) => r.day))];
    return { device, days, underToday: rows.length >= 2 && days.length === 1 && days[0].startsWith('Today'), count: rows.length };
  },

  // Who or what each row says caused it: the first change by the person, the
  // second by the automation.
  async causes(ctx: VerbContext, body?: { device?: string; person?: string; automation?: string }): Promise<{ causes: string[]; firstByPerson: boolean; secondByAutomation: boolean }> {
    if (!body?.device || !body.person || !body.automation) throw new Error('causes needs the device, the person and the automation');
    const automation = automationNamed(ctx, body.automation);
    const rows = await rowsAbout(ctx, await entityIdOf(ctx, shownName(ctx, body.device)), 2, `Read the causes of this run's ${body.device} rows`);
    const causes = rows.map((r) => r.cause);
    return {
      causes,
      // Jordan's display name is "Jordan Example" (personas.md).
      firstByPerson: (causes[0] ?? '').startsWith(`By ${body.person} `) || causes[0] === `By ${body.person}`,
      secondByAutomation: causes[1] === `By automation: ${automation}`,
    };
  },

  // In a device's details, Activity rows are just the state and its time:
  // the device's own name is not repeated on every row (2026.7).
  async rowsJustState(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; rows: string[][]; justState: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('rowsJustState needs the device');
    const settled = await until<{ rows: string[][] }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${MORE_INFO}')[0];
        const shown = (el) => [el, ...ha.deepAll('*', el)].map((e) => e.shadowRoot).filter(Boolean)
          .flatMap((r) => [...r.children]).map((c) => c.innerText || '').join('\\n')
          .split('\\n').map((s) => s.trim()).filter(Boolean);
        const rows = dialog ? ha.deepAll('ha-logbook-entry', dialog).filter(ha.visible).filter((e) => e.item && e.item.when > ${since(ctx) + AFTER_NOTED_S}).map(shown) : [];
        return { done: rows.length >= 2, rows };
      }`,
      `Read ${device}'s activity rows`,
      15_000,
    );
    await capture(ctx, `${device}'s activity rows`);
    const rows = settled.data?.rows ?? [];
    const states = new Set(['On', 'Off', 'Open', 'Closed']);
    return { device, rows, justState: rows.length >= 2 && rows.every((r) => states.has(r[0]) && !r.some((line) => line.includes(device))) };
  },

  // Activity, then this run's newest row about the device: what happened.
  async openEntry(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; opened: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('openEntry needs the device');
    const entityId = await entityIdOf(ctx, device);
    await openActivity(ctx);
    await rowsAbout(ctx, entityId, 1, `Find this run's ${device} row`);
    const row = await markOne(
      ctx,
      `(ha) => {
        const entries = ha.deepAll('ha-logbook-entry', ha.deepAll('${PANEL}')[0] || document).filter(ha.visible)
          .filter((e) => e.item && e.item.entity_id === ${JSON.stringify(entityId)} && e.item.when > ${since(ctx) + AFTER_NOTED_S})
          .sort((a, b) => b.item.when - a.item.when);
        return entries.length ? [ha.deepAll('div.entry', entries[0])[0]] : [];
      }`,
      `Find the newest ${device} row`,
    );
    await press(ctx, target(row), `Open the ${device} row`);
    await waitFor(ctx, target('ha-logbook-chain', { within: 'dialog-logbook-detail' }), 'Wait for what happened', 15_000);
    return { device, opened: true };
  },

  // What happened, top to bottom: the window that opened, the automation it
  // set off, then the device the automation switched on.
  async chain(ctx: VerbContext, body?: { trigger?: string; automation?: string; device?: string }): Promise<{ rows: string[][]; inOrder: boolean }> {
    if (!body?.trigger || !body.automation || !body.device) throw new Error('chain needs what opened, the automation and the device');
    const automation = automationNamed(ctx, body.automation);
    const settled = await until<{ rows: string[][] }>(
      ctx,
      `(ha) => {
        const chain = ha.deepAll('ha-logbook-chain', ha.deepAll('dialog-logbook-detail')[0] || document).find(ha.visible);
        const rows = chain ? ha.deepAll('.chain-row', chain).filter(ha.visible).map((row) => (row.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean)) : [];
        return { done: rows.length >= 3, rows };
      }`,
      'Read what happened',
      15_000,
    );
    await capture(ctx, 'What happened');
    const rows = settled.data?.rows ?? [];
    const at = (name: string) => rows.findIndex((r) => r[0] === name);
    const trigger = at(body.trigger);
    const run = at(automation);
    const effect = at(body.device);
    const opened = trigger >= 0 && rows[trigger].includes('Open');
    const switchedOn = effect >= 0 && rows[effect].includes('On');
    return { rows, inOrder: trigger >= 0 && run > trigger && effect > run && opened && switchedOn };
  },

  async openTraceFromChain(ctx: VerbContext, body?: { automation?: string }): Promise<{ automation: string; opened: boolean }> {
    if (!body?.automation) throw new Error('openTraceFromChain needs the automation');
    const automation = automationNamed(ctx, body.automation);
    const link = await markOne(
      ctx,
      `(ha) => ha.deepAll('.chain-row', ha.deepAll('dialog-logbook-detail')[0] || document).filter(ha.visible)
        .filter((row) => ((row.innerText || '').split('\\n')[0] || '').trim() === ${JSON.stringify(automation)})
        .map((row) => row.querySelector('a.trace-link'))`,
      `Find View trace for ${automation}`,
    );
    await press(ctx, target(link), `View the trace of ${automation}`);
    const opened = await until(ctx, `() => ({ done: /^\\/config\\/automation\\/trace\\//.test(location.pathname) })`, 'Wait for the trace', 15_000);
    return { automation, opened: opened.satisfied };
  },

  // The trace page of the automation: its own name in the header, a run drawn.
  async onTrace(ctx: VerbContext, body?: { automation?: string }): Promise<{ automation: string; onTrace: boolean; titled: boolean }> {
    if (!body?.automation) throw new Error('onTrace needs the automation');
    const automation = automationNamed(ctx, body.automation);
    const settled = await until<{ path: string; titled: boolean }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-automation-trace').find(ha.visible);
        const text = page ? (page.innerText || '') + ha.deepAll('*', page).map((e) => e.shadowRoot).filter(Boolean).flatMap((r) => [...r.children]).map((c) => c.innerText || '').join('\\n') : '';
        const titled = text.split('\\n').map((s) => s.trim()).includes(${JSON.stringify(automation)});
        return { done: !!page && titled, path: location.pathname, titled };
      }`,
      `Wait for the trace of ${automation}`,
      15_000,
    );
    await capture(ctx, `Trace of ${automation}`);
    return { automation, onTrace: (settled.data?.path ?? '').startsWith('/config/automation/trace/'), titled: settled.data?.titled === true };
  },

  // An automation with no trigger of its own that switches `device` on; run
  // by hand (automations driver: run).
  async pasteSwitchOn(ctx: VerbContext, body?: { name?: string; device?: string }): Promise<{ pasted: boolean; name: string }> {
    if (!body?.name || !body.device) throw new Error('pasteSwitchOn needs the name and the device');
    const id = await entityIdOf(ctx, shownName(ctx, body.device));
    const name = await pasteAutomation(ctx, body.name, ['triggers: []', 'conditions: []', 'actions:', `  - action: ${id.split('.')[0]}.turn_on`, '    target:', `      entity_id: ${id}`]);
    return { pasted: true, name };
  },

  // Activity's sources pane > Triggered by > Automations: only what an
  // automation did stays listed.
  async filterToAutomations(ctx: VerbContext): Promise<{ filtered: boolean }> {
    await openActivity(ctx);
    await openCauses(ctx);
    await press(ctx, target('ha-list-item-option', { text: 'Automations', within: CAUSES }), 'Tick Automations');
    const applied = await until(
      ctx,
      `(ha) => { const log = ha.deepAll('ha-logbook')[0]; return { done: !!log && Array.isArray(log.causeFilter) && log.causeFilter.length > 0 }; }`,
      'Wait for Activity to narrow down',
      10_000,
    );
    await capture(ctx, 'Activity, only what automations did');
    return { filtered: applied.satisfied };
  },

  // Untick Automations again, then Add target > Areas > the room.
  async clearCauseAndPickRoom(ctx: VerbContext, body?: { room?: string }): Promise<{ cleared: boolean; room: string; picked: boolean }> {
    const room = body?.room;
    if (!room) throw new Error('clearCauseAndPickRoom needs the room');
    await openCauses(ctx);
    await press(ctx, target('ha-list-item-option', { text: 'Automations', within: CAUSES }), 'Untick Automations');
    const cleared = await until(
      ctx,
      `(ha) => { const log = ha.deepAll('ha-logbook')[0]; return { done: !!log && !(Array.isArray(log.causeFilter) && log.causeFilter.length > 0) }; }`,
      'Wait for Activity to show every cause again',
      10_000,
    );
    await press(ctx, target('ha-button', { text: 'Add target', within: 'ha-target-picker' }), 'Press Add target');
    await pickerReady(ctx);
    // Areas only: a media player is named "Living Room" too.
    await press(ctx, target('ha-filter-chip[aria-label="Filter: Areas"]', { within: 'ha-picker-combo-box' }), 'Show areas only');
    await pickOption(ctx, room);
    const picked = await until(
      ctx,
      `(ha) => {
        const panel = ha.deepAll('${PANEL}')[0];
        const value = panel ? panel._targetPickerValue || {} : {};
        const areas = [].concat(value.area_id || []);
        return { done: areas.length === 1 };
      }`,
      `Wait for Activity to narrow to ${room}`,
      10_000,
    );
    await capture(ctx, `Activity in ${room}`);
    return { cleared: cleared.satisfied, room, picked: picked.satisfied };
  },

  // This run's row about the device is listed in Activity as it stands.
  async entryShown(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; shown: boolean; rows: number }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('entryShown needs the device');
    const seen = await untilRows(ctx, await entityIdOf(ctx, device), 'shown', `Look for ${device} in Activity`);
    await capture(ctx, `${device} listed`);
    return { device, shown: seen.satisfied, rows: seen.mine };
  },

  // No row of this run's about the device, while Activity lists other rows.
  async entryHidden(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; hidden: boolean; rows: number; others: number }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('entryHidden needs the device');
    const seen = await untilRows(ctx, await entityIdOf(ctx, device), 'gone', `Check ${device} is left out of Activity`);
    await capture(ctx, `${device} left out`);
    return { device, hidden: seen.satisfied, rows: seen.mine, others: seen.others };
  },

  // A mouse drag from the day's header to the end of this run's oldest row
  // about the device: the browser selects the rows in between, and what is
  // selected is what Ctrl+C would copy.
  async selectRows(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; rows: number; enoughRows: boolean; selected: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('selectRows needs the device');
    const entityId = await entityIdOf(ctx, device);
    const mine = await rowsAbout(ctx, entityId, 2, `Find this run's ${device} rows`);
    const oldest = await markOne(
      ctx,
      `(ha) => {
        const entries = ha.deepAll('ha-logbook-entry', ha.deepAll('${PANEL}')[0] || document).filter(ha.visible)
          .filter((e) => e.item && e.item.entity_id === ${JSON.stringify(entityId)} && e.item.when > ${since(ctx) + AFTER_NOTED_S})
          .sort((a, b) => a.item.when - b.item.when);
        return entries.length ? [ha.deepAll('div.entry', entries[0])[0]] : [];
      }`,
      `Find the oldest ${device} row`,
    );
    const header = await markOne(ctx, `(ha) => ha.deepAll('h4.date', ha.deepAll('${PANEL}')[0] || document).filter(ha.visible).slice(0, 1)`, 'Find the day header above the rows');
    await drag(ctx, target(header), target(oldest), `Select from the day header to the end of the ${device} rows`, { at: { x: 0.98, y: 0.5 } });
    const { selected } = await read<{ selected: string }>(ctx, '() => ({ selected: String(document.getSelection()) })', 'Read what is selected');
    ctx.state.set('logbookSelection', selected);
    ctx.state.set('logbookSelectionRows', JSON.stringify(mine.map((r) => r.when)));
    return { device, rows: mine.length, enoughRows: mine.length >= 2, selected: selected.length > 0 };
  },

  // Each of the selected rows' times, as Activity shows it, is in the text
  // the selection would copy.
  async selectionHasTimes(ctx: VerbContext, body?: { device?: string }): Promise<{ selected: string; times: string[]; missing: string[]; allTimed: boolean }> {
    const device = body?.device ? shownName(ctx, body.device) : undefined;
    if (!device) throw new Error('selectionHasTimes needs the device');
    const selected = remembered(ctx, 'logbookSelection');
    const entityId = await entityIdOf(ctx, device);
    const { times } = await read<{ times: string[] }>(
      ctx,
      `(ha) => ({ times: ha.deepAll('ha-logbook-entry', ha.deepAll('${PANEL}')[0] || document).filter(ha.visible)
        .filter((e) => e.item && e.item.entity_id === ${JSON.stringify(entityId)} && e.item.when > ${since(ctx) + AFTER_NOTED_S})
        .map((e) => { const t = ha.deepAll('.time-content, .time-chip', e)[0]; return t ? (t.textContent || '').trim() : ''; }) })`,
      `Read the times of the ${device} rows`,
    );
    await capture(ctx, 'The selection');
    const flat = selected.replace(/\s+/g, ' ');
    const missing = times.filter((t) => !t || !flat.includes(t));
    return { selected: selected.slice(0, 400), times, missing, allTimed: times.length >= 2 && missing.length === 0 };
  },
};

export const verbsMeta = {
  startFromOff: { title: 'Start from off, and note the time' },
  switchOnInDetails: { title: 'Switch it on from its details' },
  openCoverFromClosed: { title: 'Open the window from its details' },
  pasteSwitchOff: { title: 'Write an automation that switches it off' },
  pasteOnWhenOpened: { title: 'Write an automation that reacts to the window' },
  untilDeviceIs: { title: 'Wait for the device' },
  closeCoverAndSwitchOff: { title: 'Close the window and switch the device off' },
  open: { title: 'Open Activity' },
  switchOffInDetails: { title: 'Switch it off from its details' },
  openLastWeek: { title: 'Open the last 7 days of Activity' },
  export: { title: 'Download the activity' },
  exportedEntries: { title: 'Read the downloaded activity' },
  underToday: { title: 'Read the day the rows sit under' },
  causes: { title: 'Read who or what caused each row' },
  rowsJustState: { title: 'Read the activity rows in the details' },
  openEntry: { title: 'Open what happened' },
  chain: { title: 'Read what happened, in order' },
  openTraceFromChain: { title: 'View the automation trace' },
  onTrace: { title: 'Read the trace page' },
  pasteSwitchOn: { title: 'Write an automation that switches it on' },
  filterToAutomations: { title: 'Show only what automations did' },
  clearCauseAndPickRoom: { title: 'Narrow Activity to one room' },
  entryShown: { title: 'Look for the row in Activity' },
  entryHidden: { title: 'Check the row is left out' },
  selectRows: { title: 'Select rows with the mouse' },
  selectionHasTimes: { title: 'Read the times in the selection' },
};

import type { VerbContext, WebPressAction } from '@sageox/attest';

import { capture, goto, verbs as home, observe, paste, press, read, setViewport, target, type, until, waitFor } from './home.js';
import { appears, runTag } from './login.js';
import { DEEP_TEXT, deleteConfigEntry, entityIdFor, placeConfigFile, removeDownloader, setUpDownloader, verbs as tools } from './tools.js';

// Settings > Tools > Action history (2026.11): every action Home Assistant
// performed, with what it targeted, who or what caused it, and when.

const HISTORY = 'tools-action-history';
const DETAIL = 'dialog-action-call-detail';

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must find it`);
  return value;
}

/** The table's rows as drawn, newest first (the Time column sorts descending). */
const ROWS = `(ha) => {
  const tool = ha.deepAll('${HISTORY}')[0];
  const rows = tool ? ha.deepAll('.mdc-data-table__row[role="row"]', tool).filter(ha.visible) : [];
  return rows.map((row) => [...row.querySelectorAll('.mdc-data-table__cell')].map((cell) => ha.text(cell)));
}`;

// --- Long-term statistics (Settings > Tools > Statistics) -------------------
//
// A container started minutes ago has no statistics problems to fix, so a
// scenario makes its own sensors: template sensor helpers (Settings > Helpers >
// Create helper > Template > Sensor) with a state class, whose statistics the
// recorder compiles every five minutes. Names carry a per-run tag, and each
// scenario deletes what it made.

const HELPERS_PICKER = 'ha-config-helpers';
const HELPER_DIALOG = 'dialog-helper-detail';
const FLOW = 'dialog-data-entry-flow';
const STATISTICS = 'tools-statistics';
// The recorder compiles each 5-minute period about 10 s after it ends, so a
// sensor made just after a period starts waits up to ~5 min 10 s; the extra
// covers a loaded host's database commit. It must also stay inside one verb
// call's budget (Attest stops a call after 6 min), so it is not raised further.
const COMPILE_WAIT_MS = 320_000;
// How long one look at the Statistics list lasts before loading it again: the
// list is read once when it opens, as a person's reload would refresh it.
const STATISTICS_LOOK_MS = 30_000;

interface MadeSensor {
  name: string;
  entityId: string;
}

function madeSensor(ctx: VerbContext, given: string): MadeSensor {
  const raw = ctx.state.get(`sensor:${given}`);
  if (typeof raw !== 'string') throw new Error(`No sensor "${given}" made in this scenario yet`);
  return JSON.parse(raw) as MadeSensor;
}

/** A labelled picker in the open setup form: open it, search, pick the option shown as `option`. */
async function pickInFlow(ctx: VerbContext, label: string, option: string): Promise<void> {
  await press(ctx, target('ha-combo-box-item', { textIncludes: label, within: FLOW }), `Open ${label}`);
  const search = target('input', { within: 'ha-picker-combo-box' });
  await waitFor(ctx, search, `Wait for the ${label} list`);
  await type(ctx, search, option, `Search for "${option}"`);
  await press(ctx, target('ha-list-item-option', { text: option, within: 'ha-picker-combo-box' }), `Pick ${option}`);
}

/**
 * Settings > Helpers > Create helper > Template > Sensor: a sensor that always
 * reads `value`, with a device class, a state class (what makes the recorder
 * keep statistics) and a unit. Returns its name (tagged) and entity id.
 */
async function createTemplateSensor(
  ctx: VerbContext,
  given: string,
  sensor: { value: string; deviceClass: string; stateClass: string; unit: string },
): Promise<{ name: string; entityId: string; created: boolean }> {
  const name = `${given} ${runTag()}`;
  await goto(ctx, '/config/helpers', 'Open Helpers');
  const create = target('ha-button[slot="fab"]', { text: 'Create helper', within: HELPERS_PICKER });
  await waitFor(ctx, create, 'Wait for Helpers', 20_000);
  await press(ctx, create, 'Press Create helper');
  const template = target('ha-list-item', { text: 'Template', within: HELPER_DIALOG });
  // The list loads every helper integration's name first; slow on a busy host.
  await waitFor(ctx, template, 'Wait for the kinds of helper', 30_000);
  await press(ctx, template, 'Choose Template');
  const kind = target('ha-list-item', { text: 'Sensor', within: FLOW });
  await waitFor(ctx, kind, 'Wait for the kinds of template');
  await press(ctx, kind, 'Choose Sensor');
  await waitFor(ctx, target('.cm-content', { within: FLOW }), 'Wait for the template form');
  const mark = `name-${runTag()}`;
  const { found } = await read<{ found: boolean }>(
    ctx,
    `(ha) => {
      const flow = ha.deepAll('${FLOW}')[0];
      const host = flow ? ha.deepAll('ha-input', flow).find((h) => ha.visible(h) && (h.label ?? '') === 'Name') : null;
      if (host) host.setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      return { found: !!host };
    }`,
    'Find the Name field',
  );
  if (!found) throw new Error('No Name field in the template sensor form');
  await type(ctx, target('input', { within: `[data-bdd-mark="${mark}"]` }), name, `Name it "${name}"`);
  await paste(ctx, target('.cm-content', { within: FLOW }), sensor.value, `It reads ${sensor.value}`);
  await pickInFlow(ctx, 'Device class', sensor.deviceClass);
  await pickInFlow(ctx, 'State class', sensor.stateClass);
  await pickInFlow(ctx, 'Unit of measurement', sensor.unit);
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: FLOW }), 'Press Submit');
  const finish = target('ha-button[slot="primaryAction"]', { text: 'Finish', within: FLOW });
  const created = await appears(ctx, finish, 'Wait for Home Assistant to create the sensor', 20_000);
  if (created) await press(ctx, finish, 'Press Finish');
  await goto(ctx, '/config/helpers', 'Open Helpers');
  await waitFor(ctx, create, 'Wait for Helpers', 20_000);
  const entityId = await entityIdFor(ctx, name, 'sensor');
  const made: MadeSensor = { name, entityId };
  ctx.state.set(`sensor:${given}`, JSON.stringify(made));
  return { ...made, created };
}

/**
 * The Statistics list, freshly loaded and searched for `name` (the list only
 * draws the rows near the screen), until the row is there, has an issue, or
 * is gone; loaded again each STATISTICS_LOOK_MS, since it is read once when
 * it opens.
 */
async function statisticRow(ctx: VerbContext, name: string, condition: 'present' | 'issue' | 'fixed' | 'absent', budgetMs: number): Promise<{ satisfied: boolean; row: string | null }> {
  const deadline = Date.now() + budgetMs;
  let row: string | null = null;
  for (let look = 1; ; look += 1) {
    await goto(ctx, '/config/tools/statistics', look === 1 ? 'Open Tools > Statistics' : `Load Statistics again (${look})`);
    const search = target('input', { within: 'ha-input-search' });
    await waitFor(ctx, search, 'Wait for the statistics search', 20_000);
    await type(ctx, search, name, `Search for "${name}"`);
    const seen = await until<{ row: string | null }>(
      ctx,
      `(ha) => {
        const tool = ha.deepAll('${STATISTICS}')[0];
        const rows = tool ? ha.deepAll('.mdc-data-table__row[role="row"]', tool).filter(ha.visible).map(ha.text) : [];
        const row = rows.find((r) => r.includes(${JSON.stringify(name)})) || null;
        // The searched list's empty state ("No rows matching current filters").
        const none = !!tool && /No rows matching|No statistics found/.test((${DEEP_TEXT})(tool));
        const ok = ${{ present: '!!row', issue: '!!row && !row.includes("No issue")', fixed: '(!row && none) || (!!row && row.includes("No issue"))', absent: '!row && none' }[condition]};
        return { done: ok, row };
      }`,
      `Look for "${name}" in Statistics`,
      Math.max(1_000, Math.min(STATISTICS_LOOK_MS, deadline - Date.now())),
    );
    row = seen.data?.row ?? null;
    if (seen.satisfied || Date.now() >= deadline) {
      await capture(ctx, 'Tools > Statistics');
      return { satisfied: seen.satisfied, row };
    }
  }
}

/** Mark the Statistics row showing `name`, so a control inside it can be pressed. */
async function markStatisticRow(ctx: VerbContext, name: string): Promise<string> {
  const mark = `stat-${runTag()}`;
  const { found } = await read<{ found: boolean }>(
    ctx,
    `(ha) => {
      const tool = ha.deepAll('${STATISTICS}')[0];
      const row = tool ? ha.deepAll('.mdc-data-table__row[role="row"]', tool).filter(ha.visible).find((r) => ha.text(r).includes(${JSON.stringify(name)})) : null;
      if (row) row.setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      return { found: !!row };
    }`,
    `Find "${name}" in Statistics`,
  );
  if (!found) throw new Error(`"${name}" is not in Tools > Statistics`);
  return `[data-bdd-mark="${mark}"]`;
}

const CLEAR_RANGE = 'dialog-statistics-clear-range';
const ADJUST_SUM = 'dialog-statistics-adjust-sum';
const FIVE_MINUTES_MS = 5 * 60_000;
// A desktop browser window's height, in CSS px: tall enough for the date range
// picker's times and Select button, which a 711 px window cuts off.
const DESKTOP_HEIGHT = 1000;


function hhmm(at: Date): string {
  return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
}

/** Tools > States > Set state on a sensor of the scenario's own; true once the list shows it. */
async function setState(ctx: VerbContext, name: string, state: string): Promise<boolean> {
  await tools.lookUpState(ctx, { entity: name });
  return (await tools.setStateTemporarily(ctx, { entity: name, state })).set;
}

/** Open a row's own action in Tools > Statistics (an icon button labelled `label`) and wait for its dialog. */
async function openRowAction(ctx: VerbContext, name: string, label: string, dialog: string): Promise<void> {
  if (!(await statisticRow(ctx, name, 'present', 20_000)).satisfied) throw new Error(`"${name}" is not in Tools > Statistics`);
  const row = await markStatisticRow(ctx, name);
  const mark = `act-${runTag()}`;
  const { found } = await read<{ found: boolean }>(
    ctx,
    `(ha) => {
      const button = ha.deepAll('ha-icon-button', ha.deepAll(${JSON.stringify(row)})[0]).find((b) => ha.visible(b) && b.label === ${JSON.stringify(label)});
      if (button) button.setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      return { found: !!button };
    }`,
    `Find "${label}" on the row`,
  );
  if (!found) throw new Error(`No "${label}" on the row of "${name}"`);
  await press(ctx, target(`[data-bdd-mark="${mark}"]`), label);
  // The dialog host draws nothing itself; its buttons show it is open.
  await waitFor(ctx, target('ha-button[slot="primaryAction"]', { within: dialog }), `Wait for "${label}"`, 15_000);
}

/** One of the date range picker's two times (`from`, `to`), in its 12-hour fields and AM/PM choice. */
async function setTime(ctx: VerbContext, which: 'from' | 'to', at: Date): Promise<void> {
  const scope = `ha-time-input#${which}`;
  const hours24 = at.getHours();
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  // ha-input hands focus to its own input, so the host is what is typed into.
  await type(ctx, target('ha-input[name="hours"]', { within: scope }), String(hours12), `${which}: hour ${hours12}`);
  await type(ctx, target('ha-input[name="minutes"]', { within: scope }), String(at.getMinutes()).padStart(2, '0'), `${which}: minutes ${at.getMinutes()}`);
  const want = hours24 < 12 ? 'AM' : 'PM';
  const { shown } = await read<{ shown: string }>(ctx, `(ha) => { const t = ha.deepAll(${JSON.stringify(scope)})[0]; const s = t ? ha.deepAll('ha-select', t)[0] : null; return { shown: s ? String(s.value || '') : '' }; }`, `${which}: AM or PM?`);
  if (shown !== want) {
    await press(ctx, target('ha-select', { within: scope }), `${which}: open AM/PM`);
    await press(ctx, target('ha-dropdown-item', { text: want, within: scope }), `${which}: ${want}`);
  }
}

/** The readings the delete-range dialog previews: each period's min/max/mean. */
async function previewReadings(ctx: VerbContext): Promise<{ start: number; max: number; min: number }[]> {
  const seen = await until<{ rows: { start: number; max: number; min: number }[] }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${CLEAR_RANGE}')[0];
      const chart = dialog ? ha.deepAll('statistics-chart', dialog)[0] : null;
      const data = chart && chart.statisticsData ? chart.statisticsData : null;
      const rows = data ? Object.values(data).flat().map((r) => ({ start: Number(r.start), max: Number(r.max ?? r.mean ?? NaN), min: Number(r.min ?? r.mean ?? NaN) })) : [];
      const empty = !!dialog && ha.deepAll('.preview', dialog).some((p) => /No statistics found/.test(ha.text(p)));
      return { done: rows.length > 0 || empty, rows };
    }`,
    'Read the preview',
    15_000,
  );
  return seen.data?.rows ?? [];
}

/**
 * Adjust sum > Outliers for a statistic, by the name its row shows: the
 * changes it lists, largest first, each with when and a mark to press it by.
 * The dialog stays open. Outliers come from the hourly statistics, which a
 * sensor made minutes ago does not have yet: this is for long-kept ones.
 */
async function outlierChanges(ctx: VerbContext, name: string): Promise<{ value: number; when: string; mark: string }[]> {
  await openRowAction(ctx, name, 'Adjust sum', ADJUST_SUM);
  await press(ctx, target('ha-button', { text: 'Outliers', within: ADJUST_SUM }), 'Show the outliers');
  const tag = runTag();
  const seen = await until<{ items: { value: number; when: string; mark: string }[] }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${ADJUST_SUM}')[0];
      const list = dialog ? ha.deepAll('.stat-list', dialog)[0] : null;
      const items = list ? ha.deepAll('ha-list-item', list).filter(ha.visible) : [];
      return { done: items.length > 0, items: items.map((item, i) => {
        const mark = ${JSON.stringify(tag)} + '-' + i;
        item.setAttribute('data-bdd-mark', mark);
        const spans = item.querySelectorAll('span');
        return { value: parseFloat(((spans[0] && spans[0].textContent) || '').replace(/[^0-9.-]/g, '')), when: ((spans[1] && spans[1].textContent) || '').trim(), mark };
      }) };
    }`,
    'Read the largest changes',
    15_000,
  );
  await capture(ctx, 'The largest changes');
  return seen.data?.items ?? [];
}

/** Whether the sensor has a reading in today's statistics, waited for up to COMPILE_WAIT_MS. */
async function firstReading(ctx: VerbContext, made: MadeSensor): Promise<boolean> {
  const deadline = Date.now() + COMPILE_WAIT_MS;
  while (Date.now() < deadline) {
    if ((await todaysReadings(ctx, made.entityId)).length > 0) return true;
  }
  return false;
}

/** Today's readings of a statistic, as the delete-range dialog previews them; the dialog is cancelled after. */
async function todaysReadings(ctx: VerbContext, name: string): Promise<{ start: number; max: number; min: number }[]> {
  await openRowAction(ctx, name, 'Delete statistics in a time range', CLEAR_RANGE);
  const field = target('ha-textarea', { within: 'ha-date-range-picker' });
  await press(ctx, field, 'Open the date range');
  await press(ctx, target('ha-list-item', { text: 'Today', within: 'ha-date-range-picker' }), 'Choose Today');
  const preview = await previewReadings(ctx);
  await capture(ctx, "Today's readings");
  await press(ctx, target('ha-button[slot="secondaryAction"]', { text: 'Cancel', within: CLEAR_RANGE }), 'Cancel, deleting nothing');
  return preview;
}

/**
 * The entity's settings (its dialog's settings view) > Enabled off > Update,
 * confirming if Home Assistant asks. True once Home Assistant no longer
 * reports a state for it.
 */
async function disableEntity(ctx: VerbContext, made: MadeSensor): Promise<boolean> {
  await goto(ctx, `/config/entities?more-info-entity-id=${made.entityId}&more-info-view=settings`, `Open the settings of ${made.name}`);
  await waitFor(ctx, target('ha-button', { text: 'Update', within: 'entity-registry-settings' }), `Wait for the settings of ${made.name}`, 20_000);
  const mark = `enabled-${runTag()}`;
  const { found } = await read<{ found: boolean }>(
    ctx,
    `(ha) => {
      const editor = ha.deepAll('entity-registry-settings-editor')[0];
      const row = editor ? ha.deepAll('ha-row-item', editor).find((r) => ha.visible(r) && ha.text(r).startsWith('Enabled')) : null;
      const toggle = row ? row.querySelector('ha-switch') : null;
      if (toggle) toggle.setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      return { found: !!toggle };
    }`,
    'Find the Enabled switch',
  );
  if (!found) throw new Error(`No Enabled switch in the settings of ${made.name}`);
  await press(ctx, target(`[data-bdd-mark="${mark}"]`), 'Turn Enabled off');
  await press(ctx, target('ha-button', { text: 'Update', within: 'entity-registry-settings' }), 'Press Update');
  const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
  if (await appears(ctx, confirm, 'See whether Home Assistant asks first', 5_000)) await press(ctx, confirm, 'Confirm');
  const gone = await observe<{ present: boolean }>(
    ctx,
    '/api/states',
    `(states) => { const present = states.some((x) => x.entity_id === ${JSON.stringify(made.entityId)}); return { done: !present, present }; }`,
    `Check ${made.name} is no longer reported`,
    30_000,
  );
  await capture(ctx, `${made.name} disabled`);
  return gone.satisfied;
}

/**
 * Tools > States > Set state for a sensor of the scenario's own, with its
 * attributes replaced by `attributes` (YAML lines). True once Home Assistant
 * reports the new unit.
 */
async function setStateWithAttributes(ctx: VerbContext, made: MadeSensor, state: string, attributes: string[]): Promise<boolean> {
  await tools.lookUpState(ctx, { entity: made.name });
  await press(ctx, target('a', { text: made.entityId, within: 'tools-state-renderer' }), `Pick ${made.name} to set its state`);
  const field = target('input', { within: 'ha-input.state-input' });
  await waitFor(ctx, field, 'Wait for the state field');
  await type(ctx, field, state, `Enter the state ${state}`);
  const editor = target('.cm-content', { within: 'ha-yaml-editor' });
  await press(ctx, editor, 'Click into the attributes');
  await paste(ctx, editor, `${attributes.join('\n')}\n`, 'Write the attributes');
  await press(ctx, target('ha-button', { text: 'Set state', within: 'tools-state' }), 'Press Set state');
  const unit = /unit_of_measurement:\s*"?([^"\n]*)"?/.exec(attributes.join('\n'))?.[1] ?? null;
  const seen = await observe<{ unit: string | null }>(
    ctx,
    '/api/states',
    `(states) => { const s = states.find((x) => x.entity_id === ${JSON.stringify(made.entityId)}); const unit = s ? s.attributes.unit_of_measurement ?? null : null; return { done: unit === ${JSON.stringify(unit)}, unit }; }`,
    `Read ${made.name} in Home Assistant`,
  );
  await capture(ctx, `${made.name} set`);
  return seen.satisfied;
}

export const verbs = {
  // --- Long-term statistics ---

  // A sensor of the scenario's own whose statistics the recorder keeps.
  async makeStatisticSensor(ctx: VerbContext, body?: { sensor?: string; kind?: string; reading?: string }): Promise<{ created: boolean }> {
    const sensor = body?.sensor;
    const kind = body?.kind;
    const reading = body?.reading;
    if (!sensor || !reading || (kind !== 'temperature' && kind !== 'energy')) throw new Error('makeStatisticSensor needs the sensor, a reading, and temperature or energy');
    const made = await createTemplateSensor(ctx, sensor, kind === 'temperature'
      ? { value: reading, deviceClass: 'Temperature', stateClass: 'Measurement', unit: '°C' }
      : { value: reading, deviceClass: 'Energy', stateClass: 'Total increasing', unit: 'kWh' });
    return { created: made.created };
  },

  // Wait for the sensor's first reading in its statistics. Tools > Statistics
  // lists a sensor with a state class at once, before anything is kept, and
  // the five minutes it was made in gets no reading of its own, so this can
  // take up to two compilations: a step calls it twice, each call within
  // Attest's per-call budget (the second returns at once if the first saw it).
  async statisticsCompiled(ctx: VerbContext, body?: { sensor?: string }): Promise<{ compiled: boolean; looked: boolean }> {
    const made = madeSensor(ctx, String(body?.sensor));
    return { compiled: await firstReading(ctx, made), looked: true };
  },

  // The sensor is disabled while its statistics are kept, as when someone
  // switches off an entity they no longer use: its settings > Enabled off.
  // Its statistics stay, with no state, which Tools > Statistics reports as
  // a problem ("There is no state available for this entity").
  async disableUnderStatistics(ctx: VerbContext, body?: { sensor?: string }): Promise<{ disabled: boolean; issueShown: boolean }> {
    const made = madeSensor(ctx, String(body?.sensor));
    const disabled = await disableEntity(ctx, made);
    return { disabled, issueShown: (await statisticRow(ctx, made.entityId, 'issue', 60_000)).satisfied };
  },

  async openStatistics(ctx: VerbContext): Promise<{ opened: boolean }> {
    await goto(ctx, '/config/tools/statistics', 'Open Tools > Statistics');
    return { opened: await appears(ctx, target('ha-data-table', { within: STATISTICS }), 'Wait for Statistics', 20_000) };
  },

  async groupStatisticsByIssue(ctx: VerbContext): Promise<{ grouped: boolean }> {
    await press(ctx, target('ha-assist-chip', { textIncludes: 'Group by', within: STATISTICS }), 'Open Group by');
    await press(ctx, target('ha-dropdown-item', { text: 'Issue', within: STATISTICS }), 'Group by Issue');
    const grouped = await until(
      ctx,
      `(ha) => { const tool = ha.deepAll('${STATISTICS}')[0]; return { done: !!tool && ha.deepAll('.group-header-row', tool).some(ha.visible) }; }`,
      'Wait for the groups',
      10_000,
    );
    await capture(ctx, 'Statistics grouped by issue');
    return { grouped: grouped.satisfied };
  },

  // Its row, in the group of the issue it has, as the grouped list draws it.
  async statisticWithIssue(ctx: VerbContext, body?: { sensor?: string }): Promise<{ listed: boolean; noState: boolean; group: string | null; inIssueGroup: boolean }> {
    const made = madeSensor(ctx, String(body?.sensor));
    // The list draws only the rows near the screen: search for it, as a person would.
    await type(ctx, target('input', { within: 'ha-input-search' }), made.name, `Search for "${made.name}"`);
    await until(ctx, `(ha) => { const tool = ha.deepAll('${STATISTICS}')[0]; return { done: !!tool && ha.deepAll('.mdc-data-table__row[role="row"]', tool).some((r) => ha.visible(r) && ha.text(r).includes(${JSON.stringify(made.entityId)})) }; }`, `Wait for "${made.name}"`, 10_000);
    const seen = await read<{ row: string | null; group: string | null }>(
      ctx,
      `(ha) => {
        const tool = ha.deepAll('${STATISTICS}')[0];
        const items = tool ? ha.deepAll('.mdc-data-table__row', tool).filter(ha.visible) : [];
        let group = null;
        for (const item of items) {
          if (item.classList.contains('group-header-row')) { group = ha.text(item); continue; }
          if (ha.text(item).includes(${JSON.stringify(made.entityId)})) return { row: ha.text(item), group };
        }
        return { row: null, group: null };
      }`,
      `Find "${made.name}"`,
    );
    await capture(ctx, `"${made.name}" in Statistics`);
    const issue = /There is no state available for this entity/;
    return { listed: seen.row !== null, noState: issue.test(seen.row ?? ''), group: seen.group, inIssueGroup: issue.test(seen.group ?? '') };
  },

  // Fix issue > Delete: for statistics of an entity with no state, Home
  // Assistant's fix is to delete them.
  async fixStatisticIssue(ctx: VerbContext, body?: { sensor?: string }): Promise<{ fixed: boolean }> {
    const made = madeSensor(ctx, String(body?.sensor));
    if (!(await statisticRow(ctx, made.entityId, 'issue', 20_000)).satisfied) throw new Error(`${made.entityId} has no issue to fix`);
    const row = await markStatisticRow(ctx, made.entityId);
    await press(ctx, target('ha-button', { text: 'Fix issue', within: row }), `Fix the issue of "${made.name}"`);
    const remove = target('ha-button[slot="primaryAction"]', { text: 'Delete', within: 'dialog-statistics-fix' });
    await waitFor(ctx, remove, 'Wait for the fix', 10_000);
    await press(ctx, remove, 'Delete the statistics');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('dialog-statistics-fix').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the fix to finish', 30_000);
    await capture(ctx, 'After the fix');
    return { fixed: closed.satisfied };
  },

  // No longer listed with an issue: gone, or listed with none.
  async statisticFixed(ctx: VerbContext, body?: { sensor?: string }): Promise<{ noIssue: boolean; row: string | null }> {
    const made = madeSensor(ctx, String(body?.sensor));
    const seen = await statisticRow(ctx, made.entityId, 'fixed', 30_000);
    return { noIssue: seen.satisfied, row: seen.row };
  },

  // Integrations > Template > the sensor > Delete. Statistics it kept stay
  // behind with no state, so they go the way Tools > Statistics offers:
  // Fix issue > Delete.
  async deleteStatisticSensor(ctx: VerbContext, body?: { sensor?: string }): Promise<{ deleted: boolean; statisticsGone: boolean }> {
    const made = madeSensor(ctx, String(body?.sensor));
    const deleted = await deleteConfigEntry(ctx, 'template', made.name);
    if ((await statisticRow(ctx, made.entityId, 'issue', 30_000)).satisfied) {
      const row = await markStatisticRow(ctx, made.entityId);
      await press(ctx, target('ha-button', { text: 'Fix issue', within: row }), `Fix the issue of "${made.name}"`);
      const remove = target('ha-button[slot="primaryAction"]', { text: 'Delete', within: 'dialog-statistics-fix' });
      await waitFor(ctx, remove, 'Wait for the fix', 10_000);
      await press(ctx, remove, 'Delete the statistics');
    }
    return { deleted, statisticsGone: (await statisticRow(ctx, made.entityId, 'absent', 60_000)).satisfied };
  },

  // --- Removing one bad reading, and adjusting a total (2026.11) ---

  // "Outdoor temperature", a sensor of the scenario's own reading 12 °C,
  // compiled twice, with one 300 °C reading for a moment in its second five
  // minutes. `stage` splits the setup into verb calls that each fit Attest's
  // per-call budget.
  async spikeTemperature(ctx: VerbContext, body?: { sensor?: string; stage?: string }) {
    const sensor = body?.sensor;
    if (!sensor) throw new Error('spikeTemperature needs the sensor');
    switch (body?.stage) {
      case 'make':
        return { done: (await createTemplateSensor(ctx, sensor, { value: '12', deviceClass: 'Temperature', stateClass: 'Measurement', unit: '°C' })).created };
      case 'reading':
        // A reading before the spike: what the rest of history will be. Up to
        // two compilations away (see statisticsCompiled), so asked twice.
        return { done: await firstReading(ctx, madeSensor(ctx, sensor)), looked: true };
      case 'spike': {
        // A wrong reading for a moment, then right again.
        const made = madeSensor(ctx, sensor);
        const up = await setState(ctx, made.name, '300');
        ctx.state.set(`spikeAt:${sensor}`, String(Date.now()));
        const down = await setState(ctx, made.name, '12');
        return { done: up && down };
      }
      case 'second': {
        // Compiled once today's readings show the spike.
        const made = madeSensor(ctx, sensor);
        const deadline = Date.now() + COMPILE_WAIT_MS;
        while (Date.now() < deadline) {
          if ((await todaysReadings(ctx, made.entityId)).some((r) => r.max >= 300)) return { done: true };
        }
        return { done: false };
      }
      default:
        throw new Error('spikeTemperature needs a stage: make, reading, spike or second');
    }
  },

  // Delete statistics in a time range: today, narrowed to the five minutes
  // the spike was in.
  async pickSpikeRange(ctx: VerbContext, body?: { sensor?: string }): Promise<{ picked: boolean; from: string; to: string }> {
    const sensor = String(body?.sensor);
    const made = madeSensor(ctx, sensor);
    const spikeAt = Number(remembered(ctx, `spikeAt:${sensor}`, 'spike'));
    const start = new Date(Math.floor(spikeAt / FIVE_MINUTES_MS) * FIVE_MINUTES_MS);
    const end = new Date(start.getTime() + FIVE_MINUTES_MS);
    // The picker's times and its Select button need more height than the
    // session's default window, so the person uses a taller one, as on a
    // desktop screen.
    const { width } = await read<{ width: number }>(ctx, '() => ({ width: window.innerWidth })', 'Read the window width');
    await setViewport(ctx, { width, height: DESKTOP_HEIGHT }, 'Use a taller window');
    await openRowAction(ctx, made.entityId, 'Delete statistics in a time range', CLEAR_RANGE);
    const field = target('ha-textarea', { within: 'ha-date-range-picker' });
    await press(ctx, field, 'Open the date range');
    await press(ctx, target('ha-list-item', { text: 'Today', within: 'ha-date-range-picker' }), 'Choose Today');
    await press(ctx, field, 'Open the date range again');
    await setTime(ctx, 'from', start);
    await setTime(ctx, 'to', end);
    await press(ctx, target('ha-button', { text: 'Select', within: 'ha-date-range-picker' }), 'Press Select');
    const want = `${start.getHours() % 12 || 12}:${String(start.getMinutes()).padStart(2, '0')}`;
    const shown = await until<{ range: string }>(
      ctx,
      `(ha) => { const p = ha.deepAll('ha-date-range-picker')[0]; const f = p ? ha.deepAll('ha-textarea', p)[0] : null; const range = f ? String(f.value || '') : ''; return { done: range.includes(${JSON.stringify(want)}), range }; }`,
      'Wait for the range to apply',
      10_000,
    );
    await capture(ctx, 'The range to delete');
    return { picked: shown.satisfied, from: hhmm(start), to: hhmm(end) };
  },

  // The preview the dialog draws before anything is deleted.
  async readingsToDelete(ctx: VerbContext): Promise<{ readings: number; hasReadings: boolean; spike: boolean; deleteOffered: boolean }> {
    const preview = await previewReadings(ctx);
    await capture(ctx, 'The readings that would be deleted');
    const offered = await read<{ offered: boolean }>(ctx, `(ha) => ({ offered: ha.deepAll('${CLEAR_RANGE}').some((d) => ha.deepAll('ha-button[slot="primaryAction"]', d).some((b) => ha.visible(b) && !ha.disabled(b) && ha.text(b) === 'Delete')) })`, 'Is Delete offered?');
    return { readings: preview.length, hasReadings: preview.length > 0, spike: preview.some((r) => r.max >= 300), deleteOffered: offered.offered };
  },

  async deleteRange(ctx: VerbContext): Promise<{ deleted: boolean }> {
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Delete', within: CLEAR_RANGE }), 'Press Delete');
    const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
    if (await appears(ctx, confirm, 'See whether Home Assistant asks first', 5_000)) await press(ctx, confirm, 'Confirm the delete');
    const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${CLEAR_RANGE}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the dialog to close', 30_000);
    await capture(ctx, 'After deleting the range');
    await setViewport(ctx, null, 'Back to the usual window size');
    return { deleted: closed.satisfied };
  },

  // The whole of today, read again: the rest is there, the spike is not.
  async restRemains(ctx: VerbContext, body?: { sensor?: string }): Promise<{ readings: number; hasReadings: boolean; spike: boolean }> {
    const made = madeSensor(ctx, String(body?.sensor));
    const today = await todaysReadings(ctx, made.entityId);
    return { readings: today.length, hasReadings: today.length > 0, spike: today.some((r) => r.max >= 300) };
  },

  // Adjust sum > Outliers: the largest change set `by` lower (`down`), or
  // back to what it was (`up`, after a `down` in this scenario).
  async adjustTotal(ctx: VerbContext, body?: { statistic?: string; by?: string | number; direction?: string }): Promise<{ adjusted: boolean; from: number | null; to: number | null }> {
    const statistic = String(body?.statistic);
    const by = Number(body?.by);
    const direction = body?.direction;
    if (!Number.isFinite(by) || (direction !== 'down' && direction !== 'up')) throw new Error('adjustTotal needs how much, and down or up');
    const key = `adjusted:${statistic}`;
    const before = direction === 'up' ? (JSON.parse(remembered(ctx, key, 'adjustment')) as { when: string; from: number; to: number }) : null;
    const changes = await outlierChanges(ctx, statistic);
    const change = before ? changes.find((c) => c.when === before.when) : changes[0];
    if (!change) return { adjusted: false, from: null, to: null };
    const newValue = Math.round((direction === 'down' ? change.value - by : change.value + by) * 1000) / 1000;
    await press(ctx, target(`[data-bdd-mark="${change.mark}"]`), `Pick the change at ${change.when}`);
    // The picked period's form: Start, End, and its change as a number box.
    // The native input inside it, so typing replaces the shown value.
    const field = target('input', { within: ADJUST_SUM });
    await waitFor(ctx, field, 'Wait for the new value');
    await type(ctx, field, String(newValue), `New value ${newValue}`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Adjust', within: ADJUST_SUM }), 'Press Adjust');
    const told = await until(ctx, `(ha) => ({ done: ha.deepAll('ha-toast').some((t) => /Statistic sum adjusted/.test((${DEEP_TEXT})(t))) })`, 'Wait for "Statistic sum adjusted"', 15_000);
    await capture(ctx, 'Sum adjusted');
    if (direction === 'down') ctx.state.set(key, JSON.stringify({ when: change.when, from: change.value, to: newValue }));
    return { adjusted: told.satisfied, from: change.value, to: newValue };
  },

  async correctedTotal(ctx: VerbContext, body?: { statistic?: string }): Promise<{ corrected: boolean; shown: number | null }> {
    const statistic = String(body?.statistic);
    const adjusted = JSON.parse(remembered(ctx, `adjusted:${statistic}`, 'adjustment')) as { when: string; to: number };
    const now = (await outlierChanges(ctx, statistic)).find((c) => c.when === adjusted.when) ?? null;
    return { corrected: now !== null && Math.abs(now.value - adjusted.to) < 0.001, shown: now?.value ?? null };
  },

  async totalRestored(ctx: VerbContext, body?: { statistic?: string }): Promise<{ restored: boolean; shown: number | null }> {
    const statistic = String(body?.statistic);
    const adjusted = JSON.parse(remembered(ctx, `adjusted:${statistic}`, 'adjustment')) as { when: string; from: number };
    const now = (await outlierChanges(ctx, statistic)).find((c) => c.when === adjusted.when) ?? null;
    return { restored: now !== null && Math.abs(now.value - adjusted.from) < 0.001, shown: now?.value ?? null };
  },

  async openActionHistory(ctx: VerbContext): Promise<{ opened: boolean }> {
    await goto(ctx, '/config/tools/action-history', 'Open Tools > Action history');
    const opened = await appears(ctx, target('ha-data-table', { within: HISTORY }), 'Wait for Action history', 20_000);
    return { opened };
  },

  // The newest call that targeted the fan and was made by this person: the
  // turn-off a person makes from the fan's dialog ("Off" among its speeds is
  // a set-speed-to-zero call; a power button is a turn-off call).
  async turnOffListed(ctx: VerbContext, body?: { fan?: string; person?: string }) {
    const fan = body?.fan;
    const person = body?.person;
    if (!fan || !person) throw new Error('turnOffListed needs the fan and the person');
    // The page loads the history once; Home Assistant's recorder writes a
    // call to its database within a few seconds (its commit interval), so a
    // call made a moment ago may need the page's Refresh, as a person would.
    const look = `(ha) => {
        // The newest call on the fan must be the person's: the scenario's own
        // turn-on came just before it, so an older one of theirs cannot pass.
        const rows = (${ROWS})(ha);
        const newest = rows.find((cells) => cells.some((c) => c.includes(${JSON.stringify(fan)})));
        const row = newest && newest.some((c) => c.includes(${JSON.stringify(person)})) ? newest : null;
        return { done: !!row, row };
      }`;
    let watch = await until<{ row: string[] | null }>(ctx, look, `Look for ${person}'s call on ${fan}`, 3_000);
    for (let attempt = 1; !watch.satisfied && attempt <= 5; attempt += 1) {
      await press(ctx, target('button[aria-label="Refresh"]', { within: HISTORY }), 'Press Refresh');
      watch = await until<{ row: string[] | null }>(ctx, look, `Look for ${person}'s call on ${fan} again`, 3_000);
    }
    await capture(ctx, 'Action history');
    const row = watch.data?.row ?? null;
    const text = row ? row.join(' | ') : '';
    ctx.state.set('actionHistoryRow', text);
    return {
      listed: row !== null,
      turnsOff: /fan\.turn_off|fan\.set_percentage/.test(text),
      target: text.includes(fan),
      cause: text.includes(person),
      // The Time column: a clock time.
      time: /\d{1,2}:\d{2}/.test(text),
      row: text,
    };
  },

  async openEntry(ctx: VerbContext, body?: { fan?: string; person?: string }): Promise<{ opened: boolean }> {
    const fan = body?.fan;
    const person = body?.person;
    if (!fan || !person) throw new Error('openEntry needs the fan and the person');
    const mark = `action-${runTag()}`;
    const { found } = await read<{ found: boolean }>(
      ctx,
      `(ha) => {
        const tool = ha.deepAll('${HISTORY}')[0];
        const rows = tool ? ha.deepAll('.mdc-data-table__row[role="row"]', tool).filter(ha.visible) : [];
        const row = rows.find((r) => ha.text(r).includes(${JSON.stringify(fan)}) && ha.text(r).includes(${JSON.stringify(person)}));
        if (row) row.setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
        return { found: !!row };
      }`,
      'Find the entry',
    );
    if (!found) throw new Error(`No entry for ${person} on ${fan}`);
    await press(ctx, target(`[data-bdd-mark="${mark}"]`), 'Open the entry');
    const opened = await appears(ctx, target('dl', { within: DETAIL }), 'Wait for the entry', 10_000);
    ctx.state.set('actionEntryFan', fan);
    return { opened };
  },

  async entryDetail(ctx: VerbContext, body?: { person?: string }) {
    const person = body?.person;
    if (!person) throw new Error('entryDetail needs the person');
    const fan = remembered(ctx, 'actionEntryFan', 'opened entry');
    const entityId = await entityIdFor(ctx, fan, 'fan');
    await waitFor(ctx, target('dl', { within: DETAIL }), 'Wait for the entry details');
    const detail = await read<{ facts: string; data: string; action: string }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${DETAIL}')[0];
        const facts = dialog ? ha.deepAll('dl', dialog).map((d) => ha.text(d)).join(' | ') : '';
        const data = dialog ? ha.deepAll('ha-code-editor', dialog).map((e) => String(e.value || '')).join('\\n') : '';
        const header = dialog ? ha.deepAll('ha-dialog', dialog)[0] : null;
        return { facts, data, action: header ? String(header.headerSubtitle || '') : '' };
      }`,
      'Read the entry',
    );
    await capture(ctx, 'The entry');
    return {
      // Switched off: a turn-off call, or a speed of zero.
      switchesOff: detail.action === 'fan.turn_off' || /^\s*percentage:\s*0\s*$/m.test(detail.data),
      byPerson: detail.facts.includes(person),
      dataNamesTarget: detail.data.includes(entityId),
      dataShown: detail.data.trim().length > 0,
      action: detail.action,
    };
  },
};

export const verbsMeta = {
  spikeTemperature: { title: 'Make a temperature sensor with one spike' },
  disableUnderStatistics: { title: 'Disable a sensor, keeping its statistics' },
  statisticFixed: { title: 'Check the statistic has no issue' },
  deleteStatisticSensor: { title: 'Delete the sensor and its statistics' },
  totalRestored: { title: 'Read the restored total' },
  pickSpikeRange: { title: "Pick the spike's five minutes to delete" },
  readingsToDelete: { title: 'Read the readings that would be deleted' },
  deleteRange: { title: 'Delete the range of statistics' },
  restRemains: { title: "Read today's remaining readings" },
  adjustTotal: { title: "Adjust a statistic's total" },
  correctedTotal: { title: 'Read the corrected total' },
  makeStatisticSensor: { title: 'Make a sensor with long-term statistics' },
  statisticsCompiled: { title: "Wait for the sensor's first statistics" },
  openStatistics: { title: 'Open Tools > Statistics' },
  groupStatisticsByIssue: { title: 'Group Statistics by issue' },
  statisticWithIssue: { title: 'Read the statistic and its issue' },
  fixStatisticIssue: { title: 'Fix the statistic issue' },
  openActionHistory: { title: 'Open Action history' },
  turnOffListed: { title: 'Look for the turn-off in Action history' },
  openEntry: { title: 'Open the entry' },
  entryDetail: { title: 'Read the entry' },
};

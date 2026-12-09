import type { VerbContext } from '@sageox/attest';

import { capture, goto, observe, press, read, target, type, until, waitFor } from './home.js';
import { labelNamed } from './labels.js';
import { verbs as mqtt } from './mqtt.js';
import {
  TEXT,
  awayAndBack,
  dialogClosed,
  entityIdFor,
  fieldLabeled,
  filterValue,
  present,
  pressFound,
  remembered,
  required,
  slugify,
  tableRows,
  tickFilter,
  unique,
} from './settings.js';

// Settings > Devices & services > Entities: find, tidy and switch off what
// Home Assistant reads or controls.

// The search field's placeholder counts what is listed: "Search 120 entities".
const SEARCH_FIELD = '/^Search \\d+ entit(y|ies)$/';

/** Open an entity's settings (its more-info dialog, Settings view) by entity id. */
async function openSettings(ctx: VerbContext, entityId: string, name: string): Promise<void> {
  await goto(ctx, `/config/entities?more-info-entity-id=${entityId}&more-info-view=settings`, `Open the settings of ${name}`);
  await waitFor(ctx, target('ha-button', { text: 'Update', within: 'entity-registry-settings' }), `Wait for the settings of ${name}`);
}

/** Finder source for the switch in the settings row whose headline starts with `headline`. */
function settingsSwitch(headline: string): string {
  return `(ha) => {
    const editor = ha.deepAll('entity-registry-settings-editor')[0];
    const row = editor ? ha.deepAll('ha-row-item', editor).find((r) => ha.visible(r) && ha.text(r).startsWith(${JSON.stringify(headline)})) : undefined;
    return row ? row.querySelector('ha-switch') : null;
  }`;
}

/** Set a settings switch (Visible, Enabled) and press Update; confirm if HA asks. */
async function setSwitch(ctx: VerbContext, entityName: string, headline: string, on: boolean): Promise<{ changed: boolean; asked: boolean }> {
  // Look the id up before a change can take the entity out of the states.
  const entityId = ctx.state.get(`entityId:${entityName}`) as string | undefined ?? (await entityIdFor(ctx, entityName));
  ctx.state.set(`entityId:${entityName}`, entityId);
  await openSettings(ctx, entityId, entityName);
  const { checked } = await read<{ checked: boolean | null }>(
    ctx,
    `(ha) => { const s = (${settingsSwitch(headline)})(ha); return { checked: s ? s.checked === true : null }; }`,
    `Read ${headline}`,
  );
  if (checked === null) throw new Error(`no "${headline}" switch in the settings of ${entityName}`);
  if (checked === on) return { changed: false, asked: false };
  await pressFound(ctx, settingsSwitch(headline), `Turn ${headline} ${on ? 'on' : 'off'}`);
  await press(ctx, target('ha-button', { text: 'Update', within: 'entity-registry-settings' }), 'Press Update');
  // Disabling or re-enabling may ask to confirm, or tell what happens next.
  const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
  const asked = await present(ctx, confirm, 'Check for a confirmation', 3_000);
  if (asked) await press(ctx, confirm, 'Confirm');
  await dialogClosed(ctx, 'ha-more-info-dialog');
  return { changed: true, asked };
}

/** Finder source: the "Main entity of the device" switch in the open entity settings. */
const MAIN_ENTITY_SWITCH = `(ha) => { const editor = ha.deepAll('entity-registry-settings-editor')[0]; const row = editor ? ha.deepAll('ha-row-item.main-entity', editor)[0] : undefined; return row ? row.querySelector('ha-switch') : null; }`;

async function mainEntityOn(ctx: VerbContext): Promise<boolean> {
  const { on } = await read<{ on: boolean }>(ctx, `(ha) => { const s = (${MAIN_ENTITY_SWITCH})(ha); return { on: !!s && s.checked === true }; }`, 'Read Main entity of the device');
  return on;
}

/** The names on the entities list filtered to disabled entities (a short list). */
async function disabledNames(ctx: VerbContext, mustInclude: string[] = []): Promise<string[]> {
  await goto(ctx, '/config/entities?status=disabled', 'Show the disabled entities');
  await waitFor(ctx, target('ha-data-table', { within: 'ha-config-entities' }), 'Wait for the entities list', 20_000);
  const seen = await until<{ done: boolean; names: string[] }>(
    ctx,
    `(ha) => {
      const rows = (${tableRows('ha-config-entities')})(ha);
      const names = (rows || []).map((r) => r.Entity).sort();
      return { done: rows !== null && names.length > 0 && ${JSON.stringify(mustInclude)}.every((n) => names.includes(n)), names };
    }`,
    'Read the disabled entities',
    15_000,
  );
  await capture(ctx, 'Disabled entities');
  return seen.data?.names ?? [];
}

/** Open the list at `path`, search by the word the names share, enter selection mode and tick each row. */
async function selectRows(ctx: VerbContext, names: string[], path: string): Promise<number> {
  const words = names.map((n) => new Set(n.split(' ')));
  const shared = [...words[0]].find((w) => words.every((set) => set.has(w)));
  if (!shared) throw new Error(`"${names.join('", "')}" share no word to search for`);
  const sep = path.includes('?') ? '&' : '?';
  await goto(ctx, `${path}${sep}search=${encodeURIComponent(shared)}`, `Search Entities for ${shared}`);
  await waitFor(ctx, target('ha-data-table', { within: 'ha-config-entities' }), 'Wait for the entities list', 20_000);
  // An icon-only chip; its button's title names it.
  await pressFound(ctx, `(ha) => ha.deepAll('ha-assist-chip').find((c) => ha.visible(c) && !!c.shadowRoot && !!c.shadowRoot.querySelector('button[title="Enter selection mode"]')) ?? null`, 'Enter selection mode');
  for (const name of names) {
    await pressFound(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-entities')[0];
        const headers = ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h));
        const row = ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).find((r) => { const c = r.querySelectorAll('.mdc-data-table__cell')[headers.indexOf('Entity')]; return !!c && ha.text(c) === ${JSON.stringify(name)}; });
        return row ? row.querySelector('ha-checkbox') : null;
      }`,
      `Tick ${name}`,
    );
  }
  const seen = await until<{ done: boolean; selected: number }>(
    ctx,
    `(ha) => { const page = ha.deepAll('ha-config-entities')[0]; const selected = ha.deepAll('ha-checkbox.mdc-data-table__row-checkbox', page).filter((c) => ha.visible(c) && c.checked === true).length; return { done: selected === ${names.length}, selected }; }`,
    'Wait for the rows to be ticked',
    5_000,
  );
  await capture(ctx, 'The selected entities');
  return seen.data?.selected ?? 0;
}

/** The selection toolbar's Action menu: run one action on every ticked row, confirming if HA asks. */
async function selectionAction(ctx: VerbContext, value: string): Promise<boolean> {
  await pressFound(ctx, `(ha) => ha.deepAll('ha-icon-button').find((b) => ha.visible(b) && b.label === 'Action') ?? null`, 'Open the Action menu');
  await press(ctx, target(`ha-dropdown-item[value="${value}"]`), `Choose ${value}`);
  const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
  const asked = await present(ctx, confirm, 'Wait for the confirmation', 5_000);
  if (asked) {
    await press(ctx, confirm, 'Confirm');
    await dialogClosed(ctx, 'dialog-box');
  }
  return asked;
}


// --- An entity nothing provides any more -----------------------------------

/** The orphan this scenario made, by the name its step used. */
function orphanNamed(ctx: VerbContext, stepName: string): { name: string; entityId: string } {
  const value = ctx.state.get(`orphan:${stepName}`) as { name: string; entityId: string } | undefined;
  if (!value) throw new Error(`No entity "${stepName}" was made in this scenario: an earlier step must create it`);
  return value;
}

/** The rows of the entities list on screen whose Entity column reads `name`, with their status text. */
const ENTITY_ROWS = (name: string) => `(ha) => {
  const page = ha.deepAll('ha-config-entities')[0];
  const drawn = !!page && ha.deepAll('ha-data-table', page).some(ha.visible);
  const headers = page ? ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h)) : [];
  const rows = page ? ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).map((r) => [...r.querySelectorAll('.mdc-data-table__cell')]) : [];
  const mine = rows.filter((c) => c[headers.indexOf('Entity')] && ha.text(c[headers.indexOf('Entity')]) === ${JSON.stringify(name)});
  // Status is an icon whose tooltip (in the cell) names it: "Not provided".
  const statuses = mine.map((c) => (c[headers.indexOf('Status')] ? c[headers.indexOf('Status')].textContent.replace(/\\s+/g, ' ').trim() : ''));
  return { drawn, listed: mine.length > 0, statuses };
}`;

/** Where an entity sits in a freshly searched Entities list: listed, and its status. */
async function entityRow(ctx: VerbContext, entityName: string, includeDisabled: boolean): Promise<{ listed: boolean; status: string }> {
  // A disabled entity is filtered out by default; ask for every status.
  await goto(ctx, `/config/entities?search=${encodeURIComponent(entityName)}${includeDisabled ? '&status=' : ''}`, `Search Entities for ${entityName}`);
  await waitFor(ctx, target('ha-data-table', { within: 'ha-config-entities' }), 'Wait for the entities list');
  const seen = await until<{ done: boolean; listed: boolean; status: string }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('ha-config-entities')[0];
      const headers = ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h));
      const rows = ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).map((r) => [...r.querySelectorAll('.mdc-data-table__cell')]);
      const cells = rows.find((c) => c[headers.indexOf('Entity')] && ha.text(c[headers.indexOf('Entity')]) === ${JSON.stringify(entityName)});
      const statusCell = cells ? cells[headers.indexOf('Status')] : undefined;
      // Status is drawn as an icon whose tooltip names it (Disabled, Hidden, Unavailable...).
      const status = statusCell ? statusCell.textContent.replace(/\\s+/g, ' ').trim() : '';
      return { done: !!cells, listed: !!cells, status };
    }`,
    `Find ${entityName} in Entities`,
    10_000,
  );
  await capture(ctx, `Entities: ${entityName}`);
  return { listed: seen.data?.listed === true, status: seen.data?.status ?? '' };
}

export const verbs = {
  async hide(ctx: VerbContext, body?: { entity?: string }): Promise<{ changed: boolean }> {
    const { changed } = await setSwitch(ctx, required(body?.entity, 'entity'), 'Visible', false);
    return { changed };
  },

  async show(ctx: VerbContext, body?: { entity?: string }): Promise<{ visible: boolean }> {
    await setSwitch(ctx, required(body?.entity, 'entity'), 'Visible', true);
    return { visible: true };
  },

  async disable(ctx: VerbContext, body?: { entity?: string }): Promise<{ changed: boolean }> {
    const { changed } = await setSwitch(ctx, required(body?.entity, 'entity'), 'Enabled', false);
    return { changed };
  },

  async enable(ctx: VerbContext, body?: { entity?: string }): Promise<{ changed: boolean }> {
    const name = required(body?.entity, 'entity');
    // A disabled entity is not in the states; open it by the id remembered when it was disabled.
    const { changed } = await setSwitch(ctx, name, 'Enabled', true);
    return { changed };
  },

  // The Overview's Devices page (devices without an area) is where these demo
  // switches show up; hidden entities are left out of auto-generated dashboards.
  async onOverview(ctx: VerbContext, body?: { entity?: string }): Promise<{ shown: boolean; tiles: number; absent: boolean }> {
    const name = required(body?.entity, 'entity');
    await goto(ctx, '/home/other-devices', 'Open the Overview\'s Devices page');
    const seen = await until<{ done: boolean; shown: boolean; tiles: number }>(
      ctx,
      `(ha) => {
        const tiles = ha.deepAll('hui-tile-card, hui-card').filter(ha.visible);
        const names = tiles.map((t) => (${TEXT})(t));
        return { done: tiles.length > 0, shown: names.some((n) => n.split(' ').length && n.includes(${JSON.stringify(name)})), tiles: tiles.length };
      }`,
      'Wait for the Devices page',
      15_000,
    );
    await capture(ctx, 'The Overview\'s Devices page');
    const tiles = seen.data?.tiles ?? 0;
    const shown = seen.data?.shown === true;
    // Absent only counts once the page drew its other devices.
    return { shown, tiles, absent: tiles > 0 && !shown };
  },

  async listed(ctx: VerbContext, body?: { entity?: string }): Promise<{ listed: boolean }> {
    return { listed: (await entityRow(ctx, required(body?.entity, 'entity'), false)).listed };
  },

  async markedDisabled(ctx: VerbContext, body?: { entity?: string }): Promise<{ listed: boolean; status: string; disabled: boolean }> {
    const row = await entityRow(ctx, required(body?.entity, 'entity'), true);
    return { ...row, disabled: /disabled/i.test(row.status) };
  },

  // Disabling unloads the entity: after the integration reloads (HA waits 30 s
  // after the change), it is gone from Home Assistant's states.
  async unavailable(ctx: VerbContext, body?: { entity?: string }): Promise<{ state: string | null; gone: boolean }> {
    const name = required(body?.entity, 'entity');
    const entityId = ctx.state.get(`entityId:${name}`) as string | undefined ?? (await entityIdFor(ctx, name));
    const seen = await observe<{ done: boolean; state: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.entity_id === ${JSON.stringify(entityId)}); const state = s ? s.state : null; return { done: state === null || state === 'unavailable', state }; }`,
      `Read ${name} in Home Assistant`,
      60_000,
    );
    return { state: seen.data?.state ?? null, gone: seen.satisfied };
  },

  async availableAgain(ctx: VerbContext, body?: { entity?: string }): Promise<{ state: string | null; back: boolean }> {
    const name = required(body?.entity, 'entity');
    const entityId = ctx.state.get(`entityId:${name}`) as string | undefined ?? (await entityIdFor(ctx, name));
    const seen = await observe<{ done: boolean; state: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.entity_id === ${JSON.stringify(entityId)}); const state = s ? s.state : null; return { done: state !== null && state !== 'unavailable', state }; }`,
      `Read ${name} in Home Assistant`,
      60_000,
    );
    return { state: seen.data?.state ?? null, back: seen.satisfied };
  },
  // --- Finding entities -------------------------------------------------------

  async search(ctx: VerbContext, body?: { text?: string }): Promise<{ searched: boolean }> {
    const text = required(body?.text, 'search text');
    await goto(ctx, '/config/entities', 'Open Entities');
    await waitFor(ctx, target('ha-data-table', { within: 'ha-config-entities' }), 'Wait for the entities list', 20_000);
    const { marked } = await read<{ marked: boolean }>(
      ctx,
      `(ha) => { const input = ha.deepAll('input').find((i) => ha.visible(i) && ${SEARCH_FIELD}.test(i.placeholder)); if (input) input.setAttribute('data-attest-field', 'entities-search'); return { marked: !!input }; }`,
      'Find the search field',
    );
    if (!marked) throw new Error('the entities list has no search field');
    await type(ctx, target('input[data-attest-field="entities-search"]'), text, `Search for ${text}`);
    return { searched: true };
  },

  // The list as it stands on screen, with its search and filters in place.
  async shownNow(ctx: VerbContext, body?: { entity?: string; only?: string }): Promise<{ names: string[]; shown: boolean }> {
    const name = required(body?.entity, 'entity');
    const only = body?.only === 'yes';
    const seen = await until<{ done: boolean; names: string[] }>(
      ctx,
      `(ha) => {
        const names = ((${tableRows('ha-config-entities')})(ha) || []).map((r) => r.Entity);
        return { done: ${only ? `names.length === 1 && names[0] === ${JSON.stringify(name)}` : `names.includes(${JSON.stringify(name)})`}, names };
      }`,
      `Look for ${name} in the entities list`,
      15_000,
    );
    await capture(ctx, 'The entities list');
    if (only && seen.satisfied) ctx.state.set('onlyEntity', name);
    return { names: (seen.data?.names ?? []).slice(0, 20), shown: seen.satisfied };
  },

  async filterTo(ctx: VerbContext, body?: { integration?: string; label?: string }): Promise<{ filtered: boolean }> {
    const integration = required(body?.integration, 'integration');
    const label = labelNamed(ctx, required(body?.label, 'label'));
    await tickFilter(ctx, 'ha-filter-integrations', 'Integrations', 'ha-check-list-item', integration);
    await tickFilter(ctx, 'ha-filter-labels', 'Labels', 'ha-check-list-item', label.name);
    const seen = await until<{ done: boolean; domains: string[] }>(
      ctx,
      `(ha) => {
        const domains = ${filterValue('ha-filter-integrations')}(ha) || [];
        const labels = ${filterValue('ha-filter-labels')}(ha) || [];
        return { done: domains.length === 1 && labels.length === 1 && labels[0] === ${JSON.stringify(label.id)}, domains };
      }`,
      'Wait for both filters',
      10_000,
    );
    ctx.state.set('filterDomains', seen.data?.domains ?? []);
    return { filtered: seen.satisfied };
  },

  // Group by > Integration; HA puts the grouping in the address too.
  async groupBy(ctx: VerbContext, body?: { by?: string }): Promise<{ grouped: boolean }> {
    const by = required(body?.by, 'grouping');
    await pressFound(ctx, `(ha) => ha.deepAll('ha-assist-chip').find((c) => ha.visible(c) && (${TEXT})(c).startsWith('Group by')) ?? null`, 'Open Group by');
    await press(ctx, target('ha-dropdown-item', { text: by }), `Group by ${by}`);
    const seen = await until<{ done: boolean }>(ctx, `() => ({ done: new URLSearchParams(location.search).get('group') === ${JSON.stringify(by.toLowerCase())} })`, `Wait for grouping by ${by}`, 10_000);
    await capture(ctx, `Grouped by ${by}`);
    return { grouped: seen.satisfied };
  },

  async awayAndBack(ctx: VerbContext): Promise<{ back: boolean }> {
    const back = await awayAndBack(ctx, { href: '/config/devices', landmark: 'ha-config-devices-dashboard' }, { href: '/config/entities', landmark: 'ha-config-entities' });
    return { back };
  },

  async stillFiltered(ctx: VerbContext, body?: { integration?: string; label?: string }): Promise<{ integration: boolean; label: boolean; grouped: boolean; same: boolean }> {
    required(body?.integration, 'integration');
    const label = labelNamed(ctx, required(body?.label, 'label'));
    const domains = (ctx.state.get('filterDomains') as string[] | undefined) ?? [];
    const only = String(ctx.state.get('onlyEntity') ?? '');
    if (domains.length === 0 || !only) throw new Error('no filtered list recorded: earlier steps must filter it and read it');
    const seen = await until<{ done: boolean; integration: boolean; label: boolean; grouped: boolean; same: boolean }>(
      ctx,
      `(ha) => {
        const domains = ${filterValue('ha-filter-integrations')}(ha) || [];
        const labels = ${filterValue('ha-filter-labels')}(ha) || [];
        const names = ((${tableRows('ha-config-entities')})(ha) || []).map((r) => r.Entity);
        const integration = JSON.stringify(domains) === ${JSON.stringify(JSON.stringify(domains))};
        const label = labels.length === 1 && labels[0] === ${JSON.stringify(label.id)};
        const grouped = !!new URLSearchParams(location.search).get('group');
        const same = names.length === 1 && names[0] === ${JSON.stringify(only)};
        return { done: integration && label && same, integration, label, grouped, same };
      }`,
      'Read the filters on the entities list',
      15_000,
    );
    await capture(ctx, 'The entities list after coming back');
    const d = seen.data;
    return { integration: d?.integration === true, label: d?.label === true, grouped: d?.grouped === true, same: d?.same === true };
  },
  // --- Several entities at once (selection mode) -------------------------------

  // Records which entities are disabled before anything changes, then finds
  // the three by the word their names share and ticks each row.
  async selectEntities(ctx: VerbContext, body?: { first?: string; second?: string; third?: string }): Promise<{ selected: number }> {
    const names = [required(body?.first, 'first entity'), required(body?.second, 'second entity'), required(body?.third, 'third entity')];
    ctx.state.set('selectedEntities', names);
    ctx.state.set('disabledBefore', await disabledNames(ctx));
    return { selected: await selectRows(ctx, names, '/config/entities') };
  },

  async labelSelected(ctx: VerbContext, body?: { label?: string }): Promise<{ added: boolean }> {
    const label = labelNamed(ctx, required(body?.label, 'label'));
    await pressFound(ctx, `(ha) => ha.deepAll('ha-assist-chip, ha-button').find((b) => ha.visible(b) && (${TEXT})(b) === 'Add label') ?? null`, 'Open Add label');
    await press(ctx, target('ha-dropdown-item', { text: label.name }), `Choose ${label.name}`);
    return { added: true };
  },

  // Read from Home Assistant's registry as the open page knows it, so the
  // selection stays in place for the next step.
  async selectedCarryLabel(ctx: VerbContext, body?: { label?: string }): Promise<{ carrying: string[]; all: boolean }> {
    const label = labelNamed(ctx, required(body?.label, 'label'));
    const names = (ctx.state.get('selectedEntities') as string[] | undefined) ?? [];
    const ids = await Promise.all(names.map((n) => entityIdFor(ctx, n)));
    const seen = await until<{ done: boolean; carrying: string[] }>(
      ctx,
      `() => {
        const entities = document.querySelector('home-assistant').hass.entities;
        const ids = ${JSON.stringify(ids)};
        const carrying = ids.filter((id) => entities[id] && (entities[id].labels || []).includes(${JSON.stringify(label.id)}));
        return { done: carrying.length === ids.length, carrying };
      }`,
      'Read the labels of the selected entities',
      10_000,
    );
    await capture(ctx, 'The selected entities');
    return { carrying: seen.data?.carrying ?? [], all: seen.satisfied && ids.length === 3 };
  },

  async disableSelected(ctx: VerbContext): Promise<{ confirmed: boolean }> {
    return { confirmed: await selectionAction(ctx, 'disable_selected') };
  },

  async disabledTogether(ctx: VerbContext): Promise<{ disabled: string[]; all: boolean; othersSame: boolean }> {
    const names = (ctx.state.get('selectedEntities') as string[] | undefined) ?? [];
    const before = (ctx.state.get('disabledBefore') as string[] | undefined) ?? [];
    const after = await disabledNames(ctx, names);
    const expected = [...new Set([...before, ...names])].sort();
    return { disabled: after, all: names.length === 3 && names.every((n) => after.includes(n)), othersSame: JSON.stringify(after) === JSON.stringify(expected) };
  },

  async enableTogether(ctx: VerbContext): Promise<{ confirmed: boolean }> {
    const names = (ctx.state.get('selectedEntities') as string[] | undefined) ?? [];
    await selectRows(ctx, names, '/config/entities?status=disabled');
    return { confirmed: await selectionAction(ctx, 'enable_selected') };
  },

  // Enabling sets the integration up again (HA waits 30 s first).
  async availableTogether(ctx: VerbContext): Promise<{ back: boolean }> {
    const names = (ctx.state.get('selectedEntities') as string[] | undefined) ?? [];
    const seen = await observe<{ done: boolean }>(
      ctx,
      '/api/states',
      `(states) => ({ done: ${JSON.stringify(names)}.every((n) => states.some((s) => s.attributes.friendly_name === n && s.state !== 'unavailable')) })`,
      'Read the three entities in Home Assistant',
      90_000,
    );
    return { back: seen.satisfied && names.length === 3 };
  },

  // --- Renaming an entity, then its entity ID ----------------------------------
  //
  // 2026.11 names a device's main entity after the device; turning off "Main
  // entity of the device" gives it a name of its own. The original name and
  // ID are remembered under the keys the devices steps read, so "the
  // automation ... should still turn on", "... with an entity ID that matches
  // the new name" and "... original entity ID again" work for it too.

  async openEntitySettings(ctx: VerbContext, body?: { entity?: string }): Promise<{ opened: boolean }> {
    const name = required(body?.entity, 'entity');
    const entityId = await entityIdFor(ctx, name);
    const { deviceId } = await read<{ deviceId: string | null }>(
      ctx,
      `() => { const e = document.querySelector('home-assistant').hass.entities[${JSON.stringify(entityId)}]; return { deviceId: e && e.device_id ? e.device_id : null }; }`,
      `Find the device of ${name}`,
    );
    if (!deviceId) throw new Error(`${name} belongs to no device`);
    ctx.state.set(`original:${name}`, { deviceId, entityIds: [entityId] });
    ctx.state.set('renaming', { entity: name, entityId, deviceId });
    await openSettings(ctx, entityId, name);
    return { opened: true };
  },

  async renameEntity(ctx: VerbContext, body?: { entity?: string; to?: string }): Promise<{ named: boolean }> {
    const stepName = required(body?.to, 'new name');
    const newName = unique(stepName);
    ctx.state.set('renamedTo', { stepName, newName });
    if (await mainEntityOn(ctx)) await pressFound(ctx, MAIN_ENTITY_SWITCH, 'Turn off Main entity of the device');
    await type(ctx, await fieldLabeled(ctx, 'entity-registry-settings-editor', 'Name'), newName, `Name it ${newName}`);
    return { named: true };
  },

  // Edits in the settings must survive a visit to the voice assistant settings.
  async voiceRoundTrip(ctx: VerbContext): Promise<{ back: boolean; nameKept: boolean }> {
    const { newName } = ctx.state.get('renamedTo') as { newName: string };
    await pressFound(ctx, `(ha) => ha.deepAll('ha-list-item-button, ha-md-list-item, ha-list-item').find((i) => ha.visible(i) && (${TEXT})(i).startsWith('Voice assistants')) ?? null`, 'Open Voice assistants');
    await waitFor(ctx, target('entity-voice-settings'), 'Wait for the voice assistant settings', 15_000);
    await pressFound(ctx, `(ha) => { const d = ha.deepAll('ha-more-info-dialog')[0]; return d ? ha.deepAll('ha-icon-button', d).find((b) => ha.visible(b) && String(b.label || '').startsWith('Back')) ?? null : null; }`, 'Go back to the settings');
    const back = await present(ctx, target('ha-button', { text: 'Update', within: 'entity-registry-settings' }), 'Wait for the settings again', 10_000);
    const { value } = await read<{ value: string | null }>(
      ctx,
      `(ha) => { const editor = ha.deepAll('entity-registry-settings-editor')[0]; const f = editor ? ha.deepAll('ha-input', editor).find((x) => ha.visible(x) && String(x.label || '').replace(/\\*$/, '').trim() === 'Name') : undefined; return { value: f ? f.value : null }; }`,
      'Read the Name field',
    );
    await capture(ctx, 'Back in the settings');
    return { back, nameKept: value === newName };
  },

  async updateSettings(ctx: VerbContext): Promise<{ saved: boolean; friendlyName: string | null }> {
    const renaming = ctx.state.get('renaming') as { entityId: string };
    const { stepName, newName } = ctx.state.get('renamedTo') as { stepName: string; newName: string };
    await press(ctx, target('ha-button', { text: 'Update', within: 'entity-registry-settings' }), 'Press Update');
    const closed = await dialogClosed(ctx, 'ha-more-info-dialog');
    const seen = await observe<{ done: boolean; name: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.entity_id === ${JSON.stringify(renaming.entityId)}); const name = s ? s.attributes.friendly_name : null; return { done: !!name && name.endsWith(${JSON.stringify(newName)}), name }; }`,
      'Read the new name in Home Assistant',
    );
    // HA puts the device in front of the entity's own name.
    if (seen.data?.name) ctx.state.set(`renamed:${stepName}`, seen.data.name);
    return { saved: closed && seen.satisfied, friendlyName: seen.data?.name ?? null };
  },

  // The device page's menu > Recreate entity IDs; the dialog stays open for
  // the next step to read and confirm.
  // A sensor announced over MQTT once, not retained; then MQTT is reloaded
  // from its integration page (entry menu > Reload). Unloading keeps the
  // entity's registry entry and marks its state restored; after the reload
  // nothing announces it again, so nothing provides it any more.
  async haveOrphan(ctx: VerbContext, body?: { entity?: string }): Promise<{ orphaned: boolean; entityId: string }> {
    const stepName = required(body?.entity, 'entity');
    const name = unique(stepName);
    const node = slugify(name);
    const config = { name, unique_id: node, state_topic: `${node}/state`, device_class: 'temperature', unit_of_measurement: '°C' };
    await mqtt.publish(ctx, { topic: `homeassistant/sensor/${node}/config`, payload: JSON.stringify(config) });
    const seen = await observe<{ id: string | null }>(ctx, '/api/states', `(states) => { const s = states.find((x) => x.attributes.friendly_name === ${JSON.stringify(name)}); return { done: !!s, id: s ? s.entity_id : null }; }`, `Wait for ${name} to appear`, 15_000);
    const entityId = seen.data?.id ?? `sensor.${node}`;
    ctx.state.set(`orphan:${stepName}`, { name, entityId });
    await goto(ctx, '/config/integrations/integration/mqtt', 'Open the MQTT integration');
    await waitFor(ctx, target('ha-config-entry-row', { within: 'ha-config-integration-page' }), 'Wait for the MQTT connection');
    await pressFound(ctx, `(ha) => { const row = ha.deepAll('ha-config-entry-row').find(ha.visible); return row ? ha.deepAll('ha-dropdown > ha-icon-button', row).find(ha.visible) ?? null : null; }`, 'Open the menu of the MQTT connection');
    await press(ctx, target('ha-dropdown-item[value="reload"]'), 'Choose Reload');
    const orphaned = await observe(ctx, '/api/states', `(states) => { const s = states.find((x) => x.entity_id === ${JSON.stringify(entityId)}); return { done: !!s && s.attributes.restored === true, state: s ? s.state : null }; }`, `Wait for ${name} to be left behind`, 30_000);
    return { orphaned: orphaned.satisfied, entityId };
  },

  async openFromList(ctx: VerbContext, body?: { entity?: string }): Promise<{ opened: boolean }> {
    const { name } = orphanNamed(ctx, required(body?.entity, 'entity'));
    await goto(ctx, `/config/entities?search=${encodeURIComponent(name)}`, `Search Entities for ${name}`);
    await until(ctx, `(ha) => { const r = (${ENTITY_ROWS(name)})(ha); return { ...r, done: r.listed }; }`, `Find ${name} in Entities`, 15_000);
    await pressFound(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-entities')[0];
        const headers = ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h));
        const row = ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).find((r) => { const c = r.querySelectorAll('.mdc-data-table__cell')[headers.indexOf('Entity')]; return !!c && ha.text(c) === ${JSON.stringify(name)}; });
        return row ? row.querySelectorAll('.mdc-data-table__cell')[headers.indexOf('Entity')] : null;
      }`,
      `Open ${name}`,
    );
    // The dialog's host draws nothing itself; its content showing is the dialog open.
    const opened = await until(ctx, `(ha) => { const host = ha.deepAll('ha-more-info-dialog')[0]; return { done: !!host && ha.deepAll('*', host).some(ha.visible) }; }`, `Wait for ${name}'s dialog`, 10_000);
    await capture(ctx, `${name}'s dialog`);
    return { opened: opened.satisfied };
  },

  // The open dialog warns that nothing provides the entity, the list behind
  // it says "Not provided", and its settings offer Delete (Home Assistant
  // enables it only for an entity nothing provides).
  async notProvided(ctx: VerbContext, body?: { entity?: string }): Promise<{ warned: boolean; markedNotProvided: boolean; canDelete: boolean; status: string[] }> {
    const { name, entityId } = orphanNamed(ctx, required(body?.entity, 'entity'));
    const warned = await present(ctx, target('ha-alert', { textIncludes: 'no longer being provided', within: 'ha-more-info-dialog' }), 'Look for "no longer being provided"', 10_000);
    await capture(ctx, `${name}: not provided`);
    const row = await read<{ statuses: string[] }>(ctx, ENTITY_ROWS(name), `Read ${name}'s status in the list`);
    await openSettings(ctx, entityId, name);
    const { enabled } = await read<{ enabled: boolean }>(ctx, `(ha) => { const b = ha.deepAll('ha-button', ha.deepAll('entity-registry-settings')[0]).find((x) => ha.visible(x) && ha.text(x) === 'Delete'); return { enabled: !!b && !ha.disabled(b) }; }`, 'Is Delete offered?');
    await capture(ctx, `${name}'s settings`);
    return { warned, markedNotProvided: warned && row.statuses.some((s) => s.includes('Not provided')), canDelete: enabled, status: row.statuses };
  },

  async removeEntity(ctx: VerbContext, body?: { entity?: string }): Promise<{ removed: boolean }> {
    const { name, entityId } = orphanNamed(ctx, required(body?.entity, 'entity'));
    await openSettings(ctx, entityId, name);
    await press(ctx, target('ha-button', { text: 'Delete', within: 'entity-registry-settings' }), 'Press Delete');
    const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
    await waitFor(ctx, confirm, 'Wait for the confirmation');
    await press(ctx, confirm, 'Confirm Delete');
    await dialogClosed(ctx, 'ha-more-info-dialog');
    const gone = await observe(ctx, '/api/states', `(states) => ({ done: !states.some((s) => s.entity_id === ${JSON.stringify(entityId)}) })`, `Wait for ${name} to go`, 15_000);
    return { removed: gone.satisfied };
  },

  // `how`: "fresh" opens the list searched for the name, every status shown;
  // "after-reload" reads the page the reload drew. Either way the registry
  // (the page's own copy, hass.entities) must not hold it either.
  async entityGone(ctx: VerbContext, body?: { entity?: string; how?: string }): Promise<{ gone: boolean; listed: boolean; registered: boolean }> {
    const { name, entityId } = orphanNamed(ctx, required(body?.entity, 'entity'));
    if (body?.how !== 'after-reload') await goto(ctx, `/config/entities?status=&search=${encodeURIComponent(name)}`, `Search Entities for ${name}`);
    const seen = await until<{ drawn: boolean; listed: boolean; registered: boolean }>(
      ctx,
      `(ha) => { const r = (${ENTITY_ROWS(name)})(ha); const hass = document.querySelector('home-assistant').hass; const registered = !!hass.entities[${JSON.stringify(entityId)}]; return { ...r, registered, done: r.drawn && !r.listed && !registered }; }`,
      `Check ${name} is not listed`,
      10_000,
    );
    await capture(ctx, `Entities without ${name}`);
    return { gone: seen.satisfied, listed: seen.data?.listed === true, registered: seen.data?.registered === true };
  },

  async askToRecreate(ctx: VerbContext): Promise<{ asked: boolean }> {
    const renaming = ctx.state.get('renaming') as { deviceId: string };
    await goto(ctx, `/config/devices/device/${renaming.deviceId}`, 'Open the device page');
    await waitFor(ctx, target('ha-button', { text: 'Add to…', within: 'ha-config-device-page' }), 'Wait for the device page', 20_000);
    await pressFound(ctx, `(ha) => { const page = ha.deepAll('ha-config-device-page')[0]; const menu = page ? ha.deepAll('ha-dropdown[slot="toolbar-icon"]', page)[0] : undefined; return menu ? menu.querySelector('ha-icon-button') : null; }`, 'Open the device menu');
    await press(ctx, target('ha-dropdown-item[value="reset_entity_ids"]'), 'Choose Recreate entity IDs');
    const asked = await present(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Wait for the proposed entity IDs', 15_000);
    return { asked };
  },

  async recreateWarning(ctx: VerbContext): Promise<{ warned: boolean; proposed: boolean }> {
    const renaming = ctx.state.get('renaming') as { entityId: string };
    const seen = await until<{ done: boolean; warned: boolean; proposed: boolean }>(
      ctx,
      `(ha) => {
        const box = ha.deepAll('dialog-box')[0];
        const text = box ? (${TEXT})(box) : '';
        const warned = /will not change any configuration/.test(text) && /automations/.test(text) && /dashboards/.test(text);
        return { done: warned, warned, proposed: text.includes(${JSON.stringify(renaming.entityId)}) || /will be renamed/.test(text) };
      }`,
      'Read the warning',
      10_000,
    );
    await capture(ctx, 'The Recreate entity IDs warning');
    return { warned: seen.data?.warned === true, proposed: seen.data?.proposed === true };
  },

  // The new ID is the one the rename proposes (renamedTo), or, when an earlier
  // step knows the exact start of the ID it asked for (`expectedPrefix`, set
  // by entity-id-format.ts applyToDevice), an ID starting with that.
  async confirmRecreate(ctx: VerbContext): Promise<{ changed: boolean }> {
    const renaming = ctx.state.get('renaming') as { entityId: string; expectedPrefix?: string };
    const wanted = renaming.expectedPrefix
      ? `s.entity_id.startsWith(${JSON.stringify(renaming.expectedPrefix)})`
      : `s.entity_id.includes(${JSON.stringify(slugify((ctx.state.get('renamedTo') as { newName: string }).newName))})`;
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Press Update');
    await dialogClosed(ctx, 'dialog-box');
    const seen = await observe<{ done: boolean }>(
      ctx,
      '/api/states',
      `(states) => ({ done: !states.some((s) => s.entity_id === ${JSON.stringify(renaming.entityId)}) && states.some((s) => ${wanted}) })`,
      'Wait for the new entity ID',
    );
    return { changed: seen.satisfied };
  },

  // After the reload, on the entities list already showing (searched by name).
  async stillRenamed(ctx: VerbContext, body?: { entity?: string }): Promise<{ listed: boolean; idKept: boolean }> {
    const stepName = required(body?.entity, 'entity');
    const name = remembered(ctx, `renamed:${stepName}`, 'renamed entity');
    const { newName } = ctx.state.get('renamedTo') as { newName: string };
    const listed = await until<{ done: boolean }>(
      ctx,
      `(ha) => ({ done: ((${tableRows('ha-config-entities')})(ha) || []).some((r) => r.Entity === ${JSON.stringify(name)} || r.Entity === ${JSON.stringify(newName)}) })`,
      `Find ${name} after the reload`,
      15_000,
    );
    await capture(ctx, 'Entities after the reload');
    const id = await observe<{ done: boolean }>(
      ctx,
      '/api/states',
      `(states) => ({ done: states.some((s) => s.attributes.friendly_name === ${JSON.stringify(name)} && s.entity_id.includes(${JSON.stringify(slugify(newName))})) })`,
      `Read ${name} in Home Assistant`,
    );
    return { listed: listed.satisfied, idKept: id.satisfied };
  },

  // Undo for every other scenario: the main entity again (no name of its
  // own), and the original entity ID typed back in.
  async putBack(ctx: VerbContext, body?: { entity?: string }): Promise<{ restored: boolean }> {
    const entity = required(body?.entity, 'entity');
    const original = ctx.state.get(`original:${entity}`) as { deviceId: string; entityIds: string[] } | undefined;
    if (!original) throw new Error(`"${entity}" was not renamed by this scenario`);
    const { current } = await read<{ current: string[] }>(
      ctx,
      `() => ({ current: Object.values(document.querySelector('home-assistant').hass.entities).filter((e) => e.device_id === ${JSON.stringify(original.deviceId)}).map((e) => e.entity_id) })`,
      'Read the entity ID now',
    );
    const now = current.find((id) => id.split('.')[0] === original.entityIds[0].split('.')[0]);
    if (!now) throw new Error(`no entity of ${entity}'s device is left to put back`);
    await openSettings(ctx, now, entity);
    if (!(await mainEntityOn(ctx))) await pressFound(ctx, MAIN_ENTITY_SWITCH, 'Turn Main entity of the device back on');
    if (now !== original.entityIds[0]) {
      await type(ctx, await fieldLabeled(ctx, 'entity-registry-settings-editor', 'Entity ID'), original.entityIds[0].split('.')[1], 'Type the original entity ID');
    }
    await press(ctx, target('ha-button', { text: 'Update', within: 'entity-registry-settings' }), 'Press Update');
    return { restored: await dialogClosed(ctx, 'ha-more-info-dialog') };
  },
};

export const verbsMeta = {
  haveOrphan: { title: 'An entity nothing provides' },
  openFromList: { title: 'Open an entity from the list' },
  notProvided: { title: 'Check nothing provides the entity' },
  removeEntity: { title: 'Remove an entity' },
  entityGone: { title: 'Check the entity is not listed' },
  hide: { title: 'Hide an entity' },
  show: { title: 'Show an entity again' },
  disable: { title: 'Disable an entity' },
  enable: { title: 'Enable an entity again' },
  onOverview: { title: 'Look for the entity on the Overview' },
  listed: { title: 'Find the entity in Entities' },
  markedDisabled: { title: 'Check the entity is marked disabled' },
  unavailable: { title: 'Check the entity is no longer available' },
  availableAgain: { title: 'Check the entity is available again' },
  search: { title: 'Search the entities list' },
  shownNow: { title: 'Read the entities list as it stands' },
  filterTo: { title: 'Filter the entities list' },
  groupBy: { title: 'Group the entities list' },
  awayAndBack: { title: 'Leave the entities list and come back' },
  stillFiltered: { title: 'Check the entities list kept its filters' },
  selectEntities: { title: 'Select several entities' },
  labelSelected: { title: 'Label the selected entities' },
  selectedCarryLabel: { title: 'Read the labels of the selected entities' },
  disableSelected: { title: 'Disable the selected entities' },
  disabledTogether: { title: 'Read which entities are disabled' },
  enableTogether: { title: 'Enable the entities again' },
  availableTogether: { title: 'Check the entities are available again' },
  openEntitySettings: { title: "Open an entity's settings" },
  renameEntity: { title: 'Give the entity a name of its own' },
  voiceRoundTrip: { title: 'Visit the voice assistant settings and come back' },
  updateSettings: { title: 'Save the entity settings' },
  askToRecreate: { title: 'Ask to recreate the entity IDs' },
  recreateWarning: { title: 'Read the Recreate entity IDs warning' },
  confirmRecreate: { title: 'Confirm the new entity IDs' },
  stillRenamed: { title: 'Check the name and ID after a reload' },
  putBack: { title: 'Put the entity back' },
};

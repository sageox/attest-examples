import type { VerbContext } from '@sageox/attest';

import { areaNamed, verbs as areas } from './areas.js';
import { capture, goto, observe, press, read, target, until, waitFor } from './home.js';
import { verbs as mqtt } from './mqtt.js';
import { pressFound, present, slugify, unique } from './settings.js';
import { need, openPage } from './settings-home.js';

// Settings > System > Entity ID format (/config/entity-id-format): the parts a
// new entity's ID is built from, in order, as chips: Area, Parent device,
// Device, Entity (the 2026.11 default; Device and Entity are required). A
// chip's "x" removes it, "Add" appends one, Save stores the format, "Reset to
// default" restores the default (then Save).
//
// The format applies to every entity created on the instance, so scenarios
// changing it are @restart (they run alone) and reset it before they end.

const PAGE = '/config/entity-id-format';
const EDITOR = 'ha-entity-id-format-editor';
const CARD = 'ha-config-entity-id-format';

// The chips in order, by the part each names ("Add" is not a part).
const PARTS = `(ha) => {
  const editor = ha.deepAll('${EDITOR}')[0];
  const chips = editor ? ha.deepAll('ha-input-chip, ha-assist-chip', editor).filter(ha.visible) : [];
  const label = (chip) => { const l = chip.shadowRoot ? chip.shadowRoot.querySelector('.label') : null; return (l ? l.textContent : chip.getAttribute('label') || '').trim(); };
  const parts = chips.map(label).filter((p) => p && p !== 'Add');
  return { done: parts.length >= 2, parts };
}`;

async function readParts(ctx: VerbContext, label: string): Promise<string[]> {
  const seen = await until<{ parts: string[] }>(ctx, PARTS, label, 10_000);
  return seen.data?.parts ?? [];
}

async function openFormat(ctx: VerbContext): Promise<string[]> {
  await openPage(ctx, PAGE, 'Open Settings > System > Entity ID format');
  await waitFor(ctx, target('ha-assist-chip', { textIncludes: 'Add', within: EDITOR }), 'Wait for the entity ID format');
  return readParts(ctx, 'Read the entity ID format');
}

async function save(ctx: VerbContext): Promise<void> {
  await press(ctx, target('ha-progress-button', { text: 'Save', within: CARD }), 'Save the entity ID format');
  // The button shows a check once Home Assistant stored the format.
  await until(ctx, `(ha) => { const b = ha.deepAll('ha-progress-button', ha.deepAll('${CARD}')[0]).find(ha.visible); return { done: !!b && !b.progress }; }`, 'Wait for the format to be saved', 10_000);
}

/** The area part's own remove "x", tagged so the real click lands on it (see dashboards.ts markOne). */
async function removePart(ctx: VerbContext, part: string): Promise<void> {
  const mark = `attest-remove-${part.toLowerCase().replace(/\W+/g, '-')}`;
  const { found } = await read<{ found: number }>(
    ctx,
    `(ha) => {
      const chips = ha.deepAll('ha-input-chip', ha.deepAll('${EDITOR}')[0]).filter((c) => ha.visible(c) && c.shadowRoot && (c.shadowRoot.querySelector('.label') || {}).textContent?.trim() === ${JSON.stringify(part)});
      const buttons = chips.map((c) => c.shadowRoot.querySelector('button.remove')).filter(Boolean);
      if (buttons.length === 1) buttons[0].setAttribute('data-attest-press', ${JSON.stringify(mark)});
      return { found: buttons.length };
    }`,
    `Find the "${part}" chip`,
  );
  if (found !== 1) throw new Error(`Expected one removable "${part}" chip, found ${found}`);
  await press(ctx, target(`button[data-attest-press="${mark}"]`), `Remove "${part}"`);
}

/** Page-side source: the entities list's row whose Device column reads `device`, or null. */
const DEVICE_ROW = (device: string) => `(ha) => {
  const page = ha.deepAll('ha-config-entities')[0];
  if (!page) return null;
  const headers = ha.deepAll('.mdc-data-table__header-cell', page).map((h) => ha.text(h));
  return ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).find((r) => { const c = r.querySelectorAll('.mdc-data-table__cell')[headers.indexOf('Device')]; return !!c && ha.text(c) === ${JSON.stringify(device)}; }) ?? null;
}`;

export const verbs = {
  // Given: the default format, area first (2026.11's default), reset to it
  // if an earlier run left another.
  async ensureAreaFirst(ctx: VerbContext) {
    let parts = await openFormat(ctx);
    if (parts[0] !== 'Area') parts = (await verbs.resetToDefault(ctx)).parts;
    await capture(ctx, 'The entity ID format');
    return { areaFirst: parts[0] === 'Area', parts };
  },

  // An MQTT device announces a temperature sensor while it has no room, so
  // its ID is made without an area; then it is put in the area, a fresh one
  // of this run (areas.ts devicesInArea). The announcement is not retained.
  async deviceOutOfLine(ctx: VerbContext, body?: { device?: string; area?: string }) {
    const { device, area } = need('deviceOutOfLine', body, 'device', 'area');
    const name = unique(device);
    const node = slugify(name);
    const config = { name: 'Temperature', unique_id: `${node}_temperature`, state_topic: `${node}/temperature`, device_class: 'temperature', unit_of_measurement: '°C', device: { identifiers: [node], name } };
    await mqtt.publish(ctx, { topic: `homeassistant/sensor/${node}/temperature/config`, payload: JSON.stringify(config) });
    const sensor = `${name} Temperature`;
    const seen = await observe<{ id: string | null }>(ctx, '/api/states', `(states) => { const s = states.find((x) => x.attributes.friendly_name === ${JSON.stringify(sensor)}); return { done: !!s, id: s ? s.entity_id : null }; }`, `Wait for ${sensor} to appear`, 15_000);
    const oldId = seen.data?.id ?? '';
    const placed = await areas.devicesInArea(ctx, { first: name, area });
    const room = areaNamed(ctx, area);
    const areaPrefix = `sensor.${slugify(room.name)}_`;
    ctx.state.set(`idFormatDevice:${device}`, { name, sensor, oldId, area: room.name, areaPrefix });
    return { device: name, oldId, inArea: placed.ready === true, outOfLine: oldId !== '' && !oldId.startsWith(areaPrefix) };
  },

  // The entities list searched for the device, selection mode, its rows
  // ticked, then Action > Recreate entity IDs. Stops at Home Assistant's
  // dialog of proposed changes, leaving what entities.ts needs to read the
  // warning and confirm it (`renaming`).
  async applyToDevice(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('applyToDevice', body, 'device');
    const made = ctx.state.get(`idFormatDevice:${device}`) as { name: string; oldId: string; areaPrefix: string } | undefined;
    if (!made) throw new Error(`No device "${device}" was made in this scenario: an earlier step must announce it`);
    await goto(ctx, `/config/entities?search=${encodeURIComponent(made.name)}`, `Search Entities for ${made.name}`);
    await waitFor(ctx, target('ha-data-table', { within: 'ha-config-entities' }), 'Wait for the entities list', 20_000);
    // The list shows no entity IDs; the device's own row is the one to tick.
    await until(ctx, `(ha) => ({ done: (${DEVICE_ROW(made.name)})(ha) !== null })`, `Wait for the entities of ${made.name}`, 15_000);
    await pressFound(ctx, `(ha) => ha.deepAll('ha-assist-chip').find((c) => ha.visible(c) && !!c.shadowRoot && !!c.shadowRoot.querySelector('button[title="Enter selection mode"]')) ?? null`, 'Enter selection mode');
    await pressFound(
      ctx,
      `(ha) => { const row = (${DEVICE_ROW(made.name)})(ha); return row ? row.querySelector('ha-checkbox') : null; }`,
      `Tick the sensor of ${made.name}`,
    );
    await pressFound(ctx, `(ha) => ha.deepAll('ha-icon-button').find((b) => ha.visible(b) && b.label === 'Action') ?? null`, 'Open the Action menu');
    await press(ctx, target('ha-dropdown-item[value="restore_entity_id_selected"]'), 'Choose Recreate entity IDs');
    ctx.state.set('renaming', { entityId: made.oldId, expectedPrefix: made.areaPrefix });
    const asked = await present(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Wait for the proposed entity IDs', 15_000);
    await capture(ctx, 'The proposed entity IDs');
    return { asked };
  },

  // The sensor's ID as Home Assistant reports it (area, then device, then the
  // sensor), and the entities list showing that ID.
  async idFollows(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('idFollows', body, 'device');
    const made = ctx.state.get(`idFormatDevice:${device}`) as { name: string; sensor: string; areaPrefix: string } | undefined;
    if (!made) throw new Error(`No device "${device}" was made in this scenario`);
    const seen = await observe<{ id: string | null }>(ctx, '/api/states', `(states) => { const s = states.find((x) => x.attributes.friendly_name === ${JSON.stringify(made.sensor)}); return { done: !!s && s.entity_id.startsWith(${JSON.stringify(made.areaPrefix)}), id: s ? s.entity_id : null }; }`, `Read the entity ID of ${made.sensor}`, 10_000);
    const id = seen.data?.id ?? '';
    // The list searches entity IDs too: searched for the new ID, it shows the device's sensor.
    await goto(ctx, `/config/entities?search=${encodeURIComponent(id)}`, `Search Entities for ${id}`);
    const listed = await until(ctx, `(ha) => ({ done: (${DEVICE_ROW(made.name)})(ha) !== null })`, `Find ${id} in Entities`, 15_000);
    await capture(ctx, `Entities: ${made.name}`);
    return { id, follows: seen.satisfied && id.includes(`_${slugify(made.name)}_`), listed: id !== '' && listed.satisfied };
  },

  async leaveAreaOut(ctx: VerbContext) {
    let parts = await openFormat(ctx);
    if (parts.includes('Area')) {
      await removePart(ctx, 'Area');
      parts = await readParts(ctx, 'Read the format after removing Area');
      await save(ctx);
    }
    // A fresh load proves the format was stored, not only edited.
    const saved = await openFormat(ctx);
    await capture(ctx, 'The entity ID format');
    return { areaLeftOut: !saved.includes('Area'), parts: saved, edited: parts };
  },

  // A fresh load of the page: which parts the format holds.
  async partsShown(ctx: VerbContext) {
    const parts = await openFormat(ctx);
    await capture(ctx, 'The entity ID format');
    return { areaLeftOut: !parts.includes('Area'), parts };
  },

  async resetToDefault(ctx: VerbContext) {
    await openFormat(ctx);
    const reset = target('ha-button', { textIncludes: 'Reset to default', within: CARD });
    const enabled = await read<{ enabled: boolean }>(ctx, `(ha) => { const b = ha.deepAll('ha-button', ha.deepAll('${CARD}')[0]).find((x) => ha.visible(x) && ha.text(x).includes('Reset to default')); return { enabled: !!b && !ha.disabled(b) }; }`, 'Is the format already the default?');
    if (enabled.enabled) {
      await press(ctx, reset, 'Reset to default');
      await save(ctx);
    }
    const parts = await openFormat(ctx);
    await capture(ctx, 'The default entity ID format');
    return { isDefault: parts.join(',') === 'Area,Parent device,Device,Entity', parts };
  },

  // The entity's ID as Home Assistant reports it (its REST state), and whether
  // the area's name is part of it.
  async entityIdOf(ctx: VerbContext, body?: { entity?: string; area?: string }) {
    const { entity, area } = need('entityIdOf', body, 'entity', 'area');
    const areaSlug = area.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const seen = await observe<{ id: string | null }>(ctx, '/api/states', `(states) => { const s = states.filter((x) => x.attributes.friendly_name === ${JSON.stringify(entity)}); return { done: s.length === 1, id: s.length === 1 ? s[0].entity_id : null }; }`, `Read the entity ID of "${entity}"`);
    const id = seen.data?.id ?? null;
    return { entity, found: id !== null, id, includesArea: id !== null && id.includes(areaSlug) };
  },
};

export const verbsMeta = {
  ensureAreaFirst: { title: 'Make sure entity IDs start with the area' },
  deviceOutOfLine: { title: 'A device whose IDs predate its area' },
  applyToDevice: { title: "Recreate a device's entity IDs" },
  idFollows: { title: 'Check the entity ID follows the format' },
  leaveAreaOut: { title: 'Leave the area out of new entity IDs' },
  partsShown: { title: 'Read the entity ID format' },
  resetToDefault: { title: 'Reset the entity ID format to the default' },
  entityIdOf: { title: "Read an entity's ID" },
};

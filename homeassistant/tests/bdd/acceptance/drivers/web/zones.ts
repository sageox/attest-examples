import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, goto, observe, press, read, target, type, until, waitFor } from './home.js';
import { dialogClosed, fieldLabeled, iconButton, performAction, present, pressFound, remembered, required, slugify, unique } from './settings.js';

// Settings > Areas, labels & zones > Zones. Each scenario's zone carries a
// per-run tag. The zone form has the map plus latitude, longitude and radius
// fields; the scenarios type the radius, which is what "adjust its size"
// changes, and keep the map's default spot (the home location).

const DIALOG = 'dialog-zone-detail';

function zoneNamed(ctx: VerbContext, stepName: string): string {
  return remembered(ctx, `zone:${stepName}`, `zone "${stepName}"`);
}

/** "200 meters" -> "200". */
function meters(text: string): string {
  const match = /^\s*([0-9]+(?:\.[0-9]+)?)\s*(m|meters?|metres?)?\s*$/i.exec(text);
  if (!match) throw new Error(`"${text}" is not a distance in meters`);
  return match[1];
}

async function openZone(ctx: VerbContext, name: string): Promise<void> {
  await goto(ctx, '/config/zone', 'Open Zones');
  const row = target('ha-list-item', { textIncludes: name, within: 'ha-config-zone' });
  await waitFor(ctx, row, `Find ${name}`, 15_000);
  // Clicking the row centers the map on the zone; its pencil opens the form.
  await pressFound(ctx, iconButton(`Edit ${name}`, 'ha-config-zone'), `Edit ${name}`);
  await waitFor(ctx, target('input[name="name"]', { within: DIALOG }), `Wait for ${name}'s details`);
}

async function readRadius(ctx: VerbContext): Promise<string> {
  const { radius } = await read<{ radius: string }>(
    ctx,
    `(ha) => { const f = ha.deepAll('ha-input', ha.deepAll('${DIALOG}')[0] ?? document).find((x) => ha.visible(x) && x.label === 'Radius'); return { radius: f ? String(f.value) : '' }; }`,
    'Read the radius',
  );
  return radius;
}


// --- The home zone ----------------------------------------------------------
//
// Its pencil on the Zones list opens dialog-home-zone-detail: the map plus
// Latitude, Longitude and Radius fields (a location selector). Saving writes
// Home Assistant's core config (latitude, longitude, radius).

const HOME_DIALOG = 'dialog-home-zone-detail';

interface HomePlace extends JsonObject {
  latitude: number;
  longitude: number;
  radius: number;
}

// Coordinates compare to a millionth of a degree (about 0.1 m): what a typed
// value keeps after Home Assistant stores it as a float.
const SAME_DEGREE = 1e-6;
// Metres per degree of latitude, anywhere on Earth (to well under 1%).
const METRES_PER_DEGREE = 111_320;

/** The home zone as Home Assistant's core config holds it (the page's copy, hass.config). */
const HOME_PLACE = `() => { const c = document.querySelector('home-assistant').hass.config; return { latitude: c.latitude, longitude: c.longitude, radius: c.radius }; }`;

function same(a: HomePlace, b: Partial<HomePlace>): boolean {
  return (b.latitude === undefined || Math.abs(a.latitude - b.latitude) < SAME_DEGREE)
    && (b.longitude === undefined || Math.abs(a.longitude - b.longitude) < SAME_DEGREE)
    && (b.radius === undefined || a.radius === b.radius);
}

/** Note where home is, once, so the last step can put it back. */
async function rememberHome(ctx: VerbContext): Promise<void> {
  if (ctx.state.get('homeBefore')) return;
  ctx.state.set('homeBefore', await read<HomePlace>(ctx, HOME_PLACE, 'Note where home is'));
}

async function openHomeZone(ctx: VerbContext): Promise<void> {
  // A dialog an earlier step closed (Add person) steps the browser back when
  // it goes; on a busy host that can land after this navigation and take the
  // page back with it. A person would open Zones again.
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    await goto(ctx, '/config/zone', attempt === 1 ? 'Open Zones' : 'Open Zones again: the page went back');
    const here = await until(ctx, `(ha) => ({ done: location.pathname === '/config/zone' && ha.deepAll('ha-config-zone').some(ha.visible) })`, 'Wait for Zones', 5_000);
    if (here.satisfied) break;
  }
  const pencil = target('ha-icon-button#zone-zone_home', { within: 'ha-config-zone' });
  await waitFor(ctx, pencil, 'Wait for the home zone', 15_000);
  await press(ctx, pencil, 'Edit the home zone');
  await waitFor(ctx, target('ha-locations-editor', { within: HOME_DIALOG }), "Wait for the home zone's details");
}

/** Type the fields given, then Save (Cancel when nothing changed: Save stays disabled). Waits for Home Assistant to hold them. */
async function saveHome(ctx: VerbContext, place: Partial<HomePlace>): Promise<{ saved: boolean; unchanged: boolean }> {
  await openHomeZone(ctx);
  const fields: [keyof HomePlace, string][] = [['latitude', 'Latitude'], ['longitude', 'Longitude'], ['radius', 'Radius']];
  for (const [key, label] of fields) {
    const value = place[key];
    if (value !== undefined) await type(ctx, await fieldLabeled(ctx, HOME_DIALOG, label), String(value), `Type the ${label.toLowerCase()} ${value}`);
  }
  const { enabled } = await read<{ enabled: boolean }>(ctx, `(ha) => { const b = ha.deepAll('ha-button[slot="primaryAction"]', ha.deepAll('${HOME_DIALOG}')[0]).find(ha.visible); return { enabled: !!b && !ha.disabled(b) }; }`, 'Is Save enabled?');
  const unchanged = !enabled;
  await press(ctx, target(unchanged ? 'ha-button[slot="secondaryAction"]' : 'ha-button[slot="primaryAction"]', { within: HOME_DIALOG }), unchanged ? 'Cancel: home is already there' : 'Press Save');
  await dialogClosed(ctx, HOME_DIALOG);
  const held = await until<HomePlace>(
    ctx,
    `() => { const p = (${HOME_PLACE})(); const want = ${JSON.stringify(place)}; const ok = (k, tol) => want[k] === undefined || Math.abs(p[k] - want[k]) < tol; return { ...p, done: ok('latitude', ${SAME_DEGREE}) && ok('longitude', ${SAME_DEGREE}) && ok('radius', 0.5) }; }`,
    'Wait for Home Assistant to hold the home zone',
    10_000,
  );
  return { saved: held.satisfied, unchanged };
}

function meterValue(text: string): number {
  return Number(meters(text));
}

export const verbs = {
  async moveHome(ctx: VerbContext, body?: { latitude?: string; longitude?: string }): Promise<{ saved: boolean; unchanged: boolean }> {
    const latitude = Number(required(body?.latitude, 'latitude'));
    const longitude = Number(required(body?.longitude, 'longitude'));
    await rememberHome(ctx);
    return saveHome(ctx, { latitude, longitude });
  },

  async homeRadius(ctx: VerbContext, body?: { radius?: string }): Promise<{ saved: boolean; unchanged: boolean }> {
    await rememberHome(ctx);
    return saveHome(ctx, { radius: meterValue(required(body?.radius, 'radius')) });
  },

  // After the reload: the home zone's own dialog shows the place and radius,
  // and Home Assistant's home zone entity has them too.
  async homeIs(ctx: VerbContext, body?: { latitude?: string; longitude?: string; radius?: string }): Promise<{ shown: boolean; saved: boolean; fields: Record<string, string> }> {
    const want: HomePlace = { latitude: Number(required(body?.latitude, 'latitude')), longitude: Number(required(body?.longitude, 'longitude')), radius: meterValue(required(body?.radius, 'radius')) };
    await openHomeZone(ctx);
    const { fields } = await read<{ fields: Record<string, string> }>(
      ctx,
      `(ha) => { const dialog = ha.deepAll('${HOME_DIALOG}')[0]; const out = {}; for (const f of ha.deepAll('ha-input', dialog)) { if (ha.visible(f) && f.label) out[String(f.label).replace(/\\*$/, '').trim()] = String(f.value); } return { fields: out }; }`,
      "Read the home zone's fields",
    );
    await capture(ctx, "The home zone's details");
    const shownPlace = { latitude: Number(fields.Latitude), longitude: Number(fields.Longitude), radius: Number(fields.Radius) };
    await press(ctx, target('ha-button[slot="secondaryAction"]', { within: HOME_DIALOG }), 'Close without changing anything');
    await dialogClosed(ctx, HOME_DIALOG);
    const zone = await observe<HomePlace>(ctx, '/api/states', `(states) => { const z = states.find((s) => s.entity_id === 'zone.home'); const p = z ? { latitude: z.attributes.latitude, longitude: z.attributes.longitude, radius: z.attributes.radius } : { latitude: NaN, longitude: NaN, radius: NaN }; return { ...p, done: Math.abs(p.latitude - ${want.latitude}) < ${SAME_DEGREE} && Math.abs(p.longitude - ${want.longitude}) < ${SAME_DEGREE} && p.radius === ${want.radius} }; }`, 'Read the home zone in Home Assistant');
    return { shown: same(shownPlace, want), saved: zone.satisfied, fields };
  },

  // device_tracker.see with GPS coordinates `distance` north of the home
  // zone's center, accurate to 5 m, the way a phone's app reports a fix.
  async trackerNearHome(ctx: VerbContext, body?: { tracker?: string; distance?: string }): Promise<{ reported: boolean; latitude: number; longitude: number }> {
    const tracker = remembered(ctx, `tracker:${required(body?.tracker, 'tracker name')}`, 'device tracker');
    const metres = meterValue(required(body?.distance, 'distance'));
    const home = await read<HomePlace>(ctx, HOME_PLACE, 'Read where home is');
    const latitude = home.latitude + metres / METRES_PER_DEGREE;
    const { performed } = await performAction(
      ctx,
      ['action: device_tracker.see', 'data:', `  dev_id: ${slugify(tracker)}`, `  gps: [${latitude.toFixed(6)}, ${home.longitude}]`, '  gps_accuracy: 5', ''].join('\n'),
      `Report "${tracker}" ${metres} m from home`,
    );
    return { reported: performed, latitude, longitude: home.longitude };
  },

  async restoreHome(ctx: VerbContext): Promise<{ restored: boolean; before: HomePlace | null }> {
    const before = ctx.state.get('homeBefore') as HomePlace | undefined;
    if (!before) throw new Error('Nothing to put back: no earlier step moved home or changed its size');
    const { saved } = await saveHome(ctx, before);
    await capture(ctx, 'Home put back');
    return { restored: saved, before };
  },

  async createZone(ctx: VerbContext, body?: { name?: string; radius?: string }): Promise<{ created: boolean }> {
    const stepName = required(body?.name, 'zone name');
    const name = unique(stepName);
    ctx.state.set(`zone:${stepName}`, name);
    await goto(ctx, '/config/zone', 'Open Zones');
    await press(ctx, target('ha-button[slot="fab"]', { within: 'ha-config-zone' }), 'Press Add zone');
    await waitFor(ctx, target('input[name="name"]', { within: DIALOG }), 'Wait for the zone form');
    await type(ctx, target('input[name="name"]', { within: DIALOG }), name, 'Name the zone');
    await type(ctx, await fieldLabeled(ctx, DIALOG, 'Radius'), meters(required(body?.radius, 'radius')), 'Type the radius');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: DIALOG }), 'Press Create');
    await dialogClosed(ctx, DIALOG);
    const created = await present(ctx, target('ha-list-item', { textIncludes: name, within: 'ha-config-zone' }), 'Find the zone', 10_000);
    return { created };
  },

  async zoneListed(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean }> {
    const name = zoneNamed(ctx, required(body?.name, 'zone name'));
    await goto(ctx, '/config/zone', 'Open Zones');
    const listed = await present(ctx, target('ha-list-item', { textIncludes: name, within: 'ha-config-zone' }), `Find ${name}`, 15_000);
    await capture(ctx, 'Zones');
    return { listed };
  },

  async zoneInEntities(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean }> {
    const name = zoneNamed(ctx, required(body?.name, 'zone name'));
    await goto(ctx, `/config/entities?search=${encodeURIComponent(name)}`, 'Search Entities for the zone');
    const listed = await present(ctx, target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-entities' }), 'Find the zone', 15_000);
    await capture(ctx, 'Entities');
    return { listed };
  },

  async changeRadius(ctx: VerbContext, body?: { name?: string; radius?: string }): Promise<{ saved: boolean }> {
    const name = zoneNamed(ctx, required(body?.name, 'zone name'));
    await openZone(ctx, name);
    await type(ctx, await fieldLabeled(ctx, DIALOG, 'Radius'), meters(required(body?.radius, 'radius')), 'Type the new radius');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: DIALOG }), 'Press Update');
    const saved = await dialogClosed(ctx, DIALOG);
    // Leave the screen on the zone list, ready for the reload step.
    await goto(ctx, '/config/zone', 'Back to Zones');
    await waitFor(ctx, target('ha-list-item', { textIncludes: name, within: 'ha-config-zone' }), `Find ${name}`, 15_000);
    return { saved };
  },

  // After the reload: the zone's own form shows the radius, and Home
  // Assistant's zone entity carries it.
  async zoneRadius(ctx: VerbContext, body?: { name?: string; radius?: string }): Promise<{ shown: string; entity: number | null; matches: boolean }> {
    const name = zoneNamed(ctx, required(body?.name, 'zone name'));
    const wanted = Number(meters(required(body?.radius, 'radius')));
    await openZone(ctx, name);
    const shown = await readRadius(ctx);
    await capture(ctx, `${name}'s details`);
    const seen = await observe<{ done: boolean; radius: number | null }>(
      ctx,
      '/api/states',
      `(states) => { const z = states.find((s) => s.entity_id.startsWith('zone.') && s.attributes.friendly_name === ${JSON.stringify(name)}); const r = z ? Number(z.attributes.radius) : null; return { done: r === ${wanted}, radius: r }; }`,
      `Read the zone "${name}" in Home Assistant`,
    );
    return { shown, entity: seen.data?.radius ?? null, matches: Number(shown) === wanted && seen.satisfied };
  },
};

export const verbsMeta = {
  moveHome: { title: 'Move the home location' },
  homeRadius: { title: "Change the home zone's radius" },
  homeIs: { title: 'Read where home is and how big' },
  trackerNearHome: { title: 'A phone reports a spot near home' },
  restoreHome: { title: 'Put home back' },
  createZone: { title: 'Create a zone' },
  zoneListed: { title: 'Find the zone in Zones' },
  zoneInEntities: { title: 'Find the zone in Entities' },
  changeRadius: { title: "Change the zone's radius" },
  zoneRadius: { title: "Read the zone's radius" },
};

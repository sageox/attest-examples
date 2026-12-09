import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, drag, goto, observe, press, read, target, type, until, waitFor } from './home.js';
import { markIconButton, markOne, remembered, tag } from './more-info.js';
import { performAction, slugify } from './settings.js';

// The Map (/map, src/panels/map and components/map/ha-map.ts in
// home-assistant/frontend) and the zones it draws. Each zone is a circle with
// a marker at its center; the marker carries the zone's name as its title
// and accessible name (common/map/zone-marker.ts, marker-accessibility.ts).
// Zones are made and removed in Settings > Areas, labels & zones > Zones.

const ZONE_DIALOG = 'dialog-zone-detail';
// How far (CSS px) a new zone's center is dragged on the dialog's map: a few
// hundred meters at the zoom it opens at.
const AWAY_PX = 200;

/** The name a zone has on screen: "Home" as is, a zone this scenario made with its per-run tag. */
function zoneNamed(ctx: VerbContext, name: string): string {
  const made = ctx.state.get(`zone:${name}`);
  return typeof made === 'string' ? made : name;
}

async function zoneExists(ctx: VerbContext, name: string, timeoutMs: number): Promise<boolean> {
  const seen = await until(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant').hass;
      return { done: Object.values(hass.states).some((s) => s.entity_id.startsWith('zone.') && s.attributes.friendly_name === ${JSON.stringify(name)}) };
    }`,
    `Is there a zone named "${name}"?`,
    timeoutMs,
  );
  return seen.satisfied;
}


// --- People on the map (2026.10: one map, an overview of people and zones) --
//
// The Map draws each located person as a marker; people standing on the same
// spot share one bubble, labeled with all their names. The overview beside it
// has People, Devices and Zones tabs; a zone's row opens its detail: how many
// people are in it and who entered it. People are placed the way a phone
// integration reports them: device_tracker.see with GPS, from Tools > Actions
// (the container has no phone). A person a scenario adds is People's own
// `person:<name>` record (people driver: addTrackedPerson).

const OVERVIEW = 'hui-map-overview';
// How far (CSS px) a person's marker may sit from the zone's center marker and
// still read as on the zone: a zone's 100 m circle spans tens of pixels at the
// zoom the map fits people at, and the person reports from its exact center.
const ON_ZONE_PX = 40;

/** The name a person has on screen: one this scenario added carries a per-run tag. */
function personNamed(ctx: VerbContext, name: string): string {
  const made = ctx.state.get(`person:${name}`);
  return typeof made === 'string' ? made : name;
}

/** The zone's center as Home Assistant's frontend holds it. */
async function zoneCenter(ctx: VerbContext, zone: string): Promise<{ latitude: number; longitude: number }> {
  const { center } = await read<{ center: { latitude: number; longitude: number } | null }>(
    ctx,
    `() => {
      const states = document.querySelector('home-assistant').hass.states;
      const found = Object.values(states).filter((s) => s.entity_id.startsWith('zone.') && s.attributes.friendly_name === ${JSON.stringify(zone)});
      return { center: found.length === 1 ? { latitude: found[0].attributes.latitude, longitude: found[0].attributes.longitude } : null };
    }`,
    `Find where the zone "${zone}" is`,
  );
  if (!center) throw new Error(`Expected one zone named "${zone}"`);
  return center;
}

/** What a person's state reads while in the zone: "home" for Home, the zone's name otherwise. */
function stateInZone(zone: string): string {
  return zone === 'Home' ? 'home' : zone;
}

/** Report the phone at the zone's center, as its integration would. */
async function reportAt(ctx: VerbContext, devId: string, hostName: string | null, zone: string): Promise<boolean> {
  await goto(ctx, '/config/zone', 'Open Settings > Zones');
  const { latitude, longitude } = await zoneCenter(ctx, zone);
  const lines = ['action: device_tracker.see', 'data:', `  dev_id: ${devId}`];
  if (hostName) lines.push(`  host_name: "${hostName}"`);
  lines.push(`  gps: [${latitude}, ${longitude}]`, '  gps_accuracy: 10', '');
  const { performed } = await performAction(ctx, lines.join('\n'), `Report the phone at ${zone}`);
  return performed;
}

/** Wait for Home Assistant to place the person in the zone. */
async function personInZone(ctx: VerbContext, person: string, zone: string): Promise<{ state: string | null; inZone: boolean }> {
  const seen = await observe<{ state: string | null }>(
    ctx,
    '/api/states',
    `(states) => {
      const found = states.filter((s) => s.entity_id.startsWith('person.') && s.attributes.friendly_name === ${JSON.stringify(person)});
      const state = found.length === 1 ? found[0].state : null;
      return { done: state === ${JSON.stringify(stateInZone(zone))}, state };
    }`,
    `Is ${person} in ${zone}?`,
    15_000,
  );
  return { state: seen.data?.state ?? null, inZone: seen.satisfied };
}

// Page-side source: every marker the map draws (a person, a bubble of
// people, a zone's center) with its accessible name and its center on screen.
const MARKERS = `
  const map = ha.deepAll('ha-map').find(ha.visible);
  const markers = map ? ha.deepAll('.maplibregl-marker', map).filter(ha.visible).map((m) => {
    const box = m.getBoundingClientRect();
    return { label: m.getAttribute('aria-label') || m.getAttribute('title') || '', zone: m.classList.contains('zone-circle'), x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }) : [];
`;

interface Marker extends JsonObject {
  label: string;
  zone: boolean;
  x: number;
  y: number;
}

/** The names a person marker or bubble carries. */
const namesOn = (marker: Marker) => marker.label.split(',').map((n) => n.trim()).filter(Boolean);

export const verbs = {
  // A zone by this name: "Home" always exists; any other is made now (Create
  // zone, a name, Create) with a per-run tag. HA places a new zone near home.
  async ensureZone(ctx: VerbContext, body?: { name?: string }): Promise<{ name: string; exists: boolean; madeNow: boolean }> {
    const asked = body?.name;
    if (!asked) throw new Error('ensureZone needs the zone name');
    await goto(ctx, '/config/zone', 'Open Settings > Zones');
    if (await zoneExists(ctx, asked, 1_000)) return { name: asked, exists: true, madeNow: false };
    const name = `${asked} ${tag()}`;
    await press(ctx, target('ha-button[slot="fab"]', { text: 'Create zone' }), 'Press Create zone', 20_000);
    const nameField = target('input[name="name"]', { within: ZONE_DIALOG });
    await waitFor(ctx, nameField, 'Wait for the new zone form');
    await type(ctx, nameField, name, 'Name the zone');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: ZONE_DIALOG }), 'Press Create');
    const exists = await zoneExists(ctx, name, 10_000);
    ctx.state.set(`zone:${asked}`, name);
    return { name, exists, madeNow: true };
  },

  // A zone away from home: Create zone, a name (tagged per run), then its
  // center dragged across the dialog's map before Create. Home Assistant puts
  // a new zone at the center of the map it shows, which is home itself.
  async ensureZoneAway(ctx: VerbContext, body?: { name?: string }): Promise<{ name: string; exists: boolean; metersFromHome: number | null; away: boolean }> {
    if (!body?.name) throw new Error('ensureZoneAway needs the zone name');
    const name = `${body.name} ${tag()}`;
    await goto(ctx, '/config/zone', 'Open Settings > Zones');
    await press(ctx, target('ha-button[slot="fab"]', { text: 'Create zone' }), 'Press Create zone', 20_000);
    const nameField = target('input[name="name"]', { within: ZONE_DIALOG });
    await waitFor(ctx, nameField, 'Wait for the new zone form');
    await type(ctx, nameField, name, 'Name the zone');
    const center = await markOne(ctx, `(ha) => ha.deepAll('.maplibregl-marker', ha.deepAll('${ZONE_DIALOG}')[0] || document).filter(ha.visible).slice(0, 1)`, "Find the zone's center on the map");
    await drag(ctx, target(center), { dx: AWAY_PX, dy: 0 }, 'Drag the zone away from home');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: ZONE_DIALOG }), 'Press Create');
    const exists = await zoneExists(ctx, name, 10_000);
    ctx.state.set(`zone:${body.name}`, name);
    const { meters } = await read<{ meters: number | null }>(
      ctx,
      `() => {
        const states = Object.values(document.querySelector('home-assistant').hass.states);
        const zone = states.find((s) => s.entity_id.startsWith('zone.') && s.attributes.friendly_name === ${JSON.stringify(name)});
        const home = states.find((s) => s.entity_id === 'zone.home');
        if (!zone || !home) return { meters: null };
        const rad = Math.PI / 180;
        const dLat = (zone.attributes.latitude - home.attributes.latitude) * rad;
        const dLon = (zone.attributes.longitude - home.attributes.longitude) * rad;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(home.attributes.latitude * rad) * Math.cos(zone.attributes.latitude * rad) * Math.sin(dLon / 2) ** 2;
        return { meters: Math.round(6371000 * 2 * Math.asin(Math.sqrt(a))) };
      }`,
      'Measure how far the zone is from home',
    );
    // Clear of home's 100 m circle and of its own: two zones that overlap
    // would draw everyone in one place.
    return { name, exists, metersFromHome: meters, away: meters !== null && meters > 250 };
  },

  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    // /map is a dashboard (map strategy, one map card) on current releases.
    await goto(ctx, '/map', 'Open the Map');
    await waitFor(ctx, target('ha-map'), 'Wait for the map', 20_000);
    return { opened: true };
  },

  // Each zone's marker is on the map, named after the zone.
  async zonesDrawn(ctx: VerbContext, body?: { first?: string; second?: string; third?: string }): Promise<{ wanted: string[]; drawn: string[]; allDrawn: boolean }> {
    const wanted = [body?.first, body?.second, body?.third].filter((n): n is string => !!n).map((n) => zoneNamed(ctx, n));
    if (wanted.length !== 3) throw new Error('zonesDrawn needs three zone names');
    const settled = await until<{ drawn: string[] }>(
      ctx,
      `(ha) => {
        const map = ha.deepAll('ha-map').find(ha.visible);
        const drawn = map ? ha.deepAll('.zone-circle', map).filter(ha.visible).map((m) => m.getAttribute('aria-label') || m.getAttribute('title') || '') : [];
        const wanted = ${JSON.stringify(wanted)};
        return { done: wanted.every((w) => drawn.includes(w)), drawn };
      }`,
      'Wait for the zones on the map',
      20_000,
    );
    await capture(ctx, 'The zones on the map');
    return { wanted, drawn: settled.data?.drawn ?? [], allDrawn: settled.satisfied };
  },

  // Remove a zone this scenario made: its edit button in Settings > Zones,
  // Delete, then confirm.
  async removeZone(ctx: VerbContext, body?: { name?: string }): Promise<{ name: string; removed: boolean }> {
    if (!body?.name) throw new Error('removeZone needs the zone name');
    const name = remembered(ctx, `zone:${body.name}`);
    await goto(ctx, '/config/zone', 'Open Settings > Zones');
    await waitFor(ctx, target('ha-list-item-button, ha-list-item', { textIncludes: name, within: 'ha-config-zone' }), `Wait for ${name} in the list`, 20_000);
    await press(ctx, target(await markIconButton(ctx, `Edit ${name}`, 'ha-config-zone')), `Edit ${name}`);
    // The zone's form must be drawn before Delete: a press while the dialog
    // is still opening may not open the confirmation.
    await waitFor(ctx, target('input[name="name"]', { within: ZONE_DIALOG }), `Wait for ${name}'s settings`);
    const confirm = target('ha-button', { text: 'Delete', within: 'dialog-box' });
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      // Delete only asks for confirmation; pressing it again is harmless.
      await press(ctx, target('ha-button[slot="secondaryAction"]', { text: 'Delete', within: ZONE_DIALOG }), attempt === 1 ? 'Press Delete' : 'Press Delete again');
      const asked = await until(ctx, `(ha) => ({ done: ha.deepAll('dialog-box').some((d) => ha.deepAll('ha-button', d).some((b) => ha.visible(b) && (b.innerText || '').trim() === 'Delete')) })`, 'Wait for the confirmation', 5_000);
      if (asked.satisfied) break;
    }
    await press(ctx, confirm, 'Confirm Delete');
    const gone = await until(
      ctx,
      `() => {
        const hass = document.querySelector('home-assistant').hass;
        return { done: !Object.values(hass.states).some((s) => s.entity_id.startsWith('zone.') && s.attributes.friendly_name === ${JSON.stringify(name)}) };
      }`,
      `Wait for ${name} to be gone`,
      10_000,
    );
    return { name, removed: gone.satisfied };
  },

  // A person of the household the fixture seeded ("Taylor Example"), who
  // must already be in the zone; nothing is changed about them.
  async personIsIn(ctx: VerbContext, body?: { person?: string; zone?: string }): Promise<{ person: string; state: string | null; inZone: boolean }> {
    if (!body?.person || !body.zone) throw new Error('personIsIn needs the person and the zone');
    const zone = zoneNamed(ctx, body.zone);
    const seen = await personInZone(ctx, personNamed(ctx, body.person), zone);
    return { person: body.person, ...seen };
  },

  // A phone of this run's own reports from the zone's center; the people
  // driver then adds the person it tracks under `tracker:<person>`.
  async phoneAt(ctx: VerbContext, body?: { person?: string; zone?: string }): Promise<{ phone: string; reported: boolean }> {
    if (!body?.person || !body.zone) throw new Error('phoneAt needs the person and the zone');
    const phone = `${body.person}'s phone ${tag()}`;
    const devId = slugify(phone);
    const reported = await reportAt(ctx, devId, phone, zoneNamed(ctx, body.zone));
    ctx.state.set(`tracker:${body.person}`, phone);
    ctx.state.set(`phone:${body.person}`, devId);
    return { phone, reported };
  },

  // The person's phone reports from another zone's center.
  async moveTo(ctx: VerbContext, body?: { person?: string; zone?: string }): Promise<{ reported: boolean; state: string | null; inZone: boolean }> {
    if (!body?.person || !body.zone) throw new Error('moveTo needs the person and the zone');
    const devId = remembered(ctx, `phone:${body.person}`);
    const zone = zoneNamed(ctx, body.zone);
    const reported = await reportAt(ctx, devId, null, zone);
    const seen = await personInZone(ctx, personNamed(ctx, body.person), zone);
    return { reported, ...seen };
  },

  // Both people are in the zone, and the map draws them as one bubble: the
  // same marker carries both names.
  async together(ctx: VerbContext, body?: { first?: string; second?: string; zone?: string }): Promise<{ bubble: string; together: boolean; bothInZone: boolean }> {
    if (!body?.first || !body.second || !body.zone) throw new Error('together needs both people and the zone');
    const zone = zoneNamed(ctx, body.zone);
    const names = [personNamed(ctx, body.first), personNamed(ctx, body.second)];
    const first = await personInZone(ctx, names[0], zone);
    const second = await personInZone(ctx, names[1], zone);
    const settled = await until<{ bubble: string }>(
      ctx,
      `(ha) => {
        ${MARKERS}
        const names = ${JSON.stringify(names)};
        const bubble = markers.find((m) => !m.zone && names.every((n) => m.label.split(',').map((x) => x.trim()).includes(n)));
        return { done: !!bubble, bubble: bubble ? bubble.label : '' };
      }`,
      `Wait for ${names.join(' and ')} on the map`,
      20_000,
    );
    await capture(ctx, `${names.join(' and ')} on the map`);
    return { bubble: settled.data?.bubble ?? '', together: settled.satisfied, bothInZone: first.inZone && second.inZone };
  },

  // The overview's Zones tab, then the zone's row: its detail opens.
  async openZoneInOverview(ctx: VerbContext, body?: { zone?: string }): Promise<{ zone: string; opened: boolean }> {
    if (!body?.zone) throw new Error('openZoneInOverview needs the zone');
    const zone = zoneNamed(ctx, body.zone);
    const tab = target('button[role="tab"]', { text: 'Zones', within: OVERVIEW });
    await waitFor(ctx, tab, "Wait for the map's overview", 20_000);
    await press(ctx, tab, 'Open the Zones tab');
    const row = await markOne(
      ctx,
      `(ha) => ha.deepAll('ha-list-item-button', ha.deepAll('${OVERVIEW}')[0] || document).filter(ha.visible)
        .filter((r) => { const h = r.querySelector('[slot="headline"]'); return !!h && (h.textContent || '').trim() === ${JSON.stringify(zone)}; })`,
      `Find ${zone} among the zones`,
    );
    await press(ctx, target(row), `Select ${zone}`);
    const opened = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('.detail-name', ha.deepAll('${OVERVIEW}')[0] || document).some((n) => ha.visible(n) && (n.textContent || '').trim() === ${JSON.stringify(zone)}) })`,
      `Wait for ${zone}'s detail`,
      10_000,
    );
    await capture(ctx, `${zone} in the overview`);
    return { zone, opened: opened.satisfied };
  },

  // The zone's detail lists who entered it, and counts at least these two.
  async listedInZone(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ count: string; listed: string[]; both: boolean }> {
    if (!body?.first || !body.second) throw new Error('listedInZone needs both people');
    const names = [personNamed(ctx, body.first), personNamed(ctx, body.second)];
    const settled = await until<{ count: string; listed: string[] }>(
      ctx,
      `(ha) => {
        const overview = ha.deepAll('${OVERVIEW}')[0];
        const count = overview ? ha.deepAll('.detail-state', overview).filter(ha.visible).map((n) => (n.innerText || '').trim()).join(' ') : '';
        const timeline = overview ? ha.deepAll('.timeline', overview).find(ha.visible) : null;
        const listed = timeline ? (timeline.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean) : [];
        const people = Number((/(\\d+) (person|people)/.exec(count) || [])[1] || 0);
        return { done: ${JSON.stringify(names)}.every((n) => listed.includes(n)) && people >= 2, count, listed };
      }`,
      'Read who is in the zone',
      15_000,
    );
    await capture(ctx, 'Who is in the zone');
    return { count: settled.data?.count ?? '', listed: (settled.data?.listed ?? []).slice(0, 20), both: settled.satisfied };
  },

  // On a freshly opened Map, the overview's People tab says the person is in
  // the zone, and the person's own marker sits on the zone's center marker.
  // The map groups people who are close at the zoom it fits them at; if the
  // person shares a bubble, its "Toggle grouping" shows each one on its own.
  async onZone(ctx: VerbContext, body?: { person?: string; zone?: string }): Promise<{ person: string; row: string; marker: string; ungrouped: boolean; distancePx: number | null; onZone: boolean }> {
    if (!body?.person || !body.zone) throw new Error('onZone needs the person and the zone');
    const person = personNamed(ctx, body.person);
    const zone = zoneNamed(ctx, body.zone);
    await goto(ctx, '/map', 'Open the Map');
    await waitFor(ctx, target('ha-map'), 'Wait for the map', 20_000);
    const look = `(ha) => {
      ${MARKERS}
      const mine = markers.find((m) => !m.zone && m.label.split(',').map((x) => x.trim()).includes(${JSON.stringify(person)}));
      const zone = markers.find((m) => m.zone && m.label === ${JSON.stringify(zone)});
      const distance = mine && zone ? Math.round(Math.hypot(mine.x - zone.x, mine.y - zone.y)) : null;
      const overview = ha.deepAll('${OVERVIEW}')[0];
      const rowEl = overview ? ha.deepAll('ha-list-item-button', overview).filter(ha.visible).find((r) => { const h = r.querySelector('[slot="headline"]'); return !!h && (h.textContent || '').trim() === ${JSON.stringify(person)}; }) : null;
      const row = rowEl ? (rowEl.innerText || '').replace(/\\s+/g, ' ').trim() : '';
      const alone = !!mine && mine.label === ${JSON.stringify(person)};
      return { done: !!mine && row.includes(${JSON.stringify(zone)}), row, marker: mine ? mine.label : '', alone, distance };
    }`;
    const first = await until<{ row: string; marker: string; alone: boolean; distance: number | null }>(ctx, look, `Wait for ${person} in ${zone}`, 20_000);
    let seen = first;
    let ungrouped = false;
    if (first.satisfied && first.data && !first.data.alone) {
      const toggle = await markOne(ctx, `(ha, hostOf) => ha.deepAll('button[aria-label="Toggle grouping"]', ha.deepAll('hui-map-card').find(ha.visible) || document).filter(ha.visible).map((b) => hostOf(b, 'HA-ICON-BUTTON') || b).slice(0, 1)`, 'Find Toggle grouping');
      await press(ctx, target(toggle), 'Show everyone on their own');
      ungrouped = true;
      seen = await until(ctx, `(ha) => { const r = (${look})(ha); return { ...r, done: r.done && r.alone }; }`, `Wait for ${person}'s own marker`, 10_000);
    }
    await capture(ctx, `${person} on ${zone}`);
    const data = seen.data;
    return {
      person,
      row: data?.row ?? '',
      marker: data?.marker ?? '',
      ungrouped,
      distancePx: data?.distance ?? null,
      onZone: seen.satisfied && !!data?.alone && data.distance !== null && data.distance <= ON_ZONE_PX,
    };
  },

  // Settings > People > the person > Delete, confirmed.
  async removePerson(ctx: VerbContext, body?: { person?: string }): Promise<{ person: string; removed: boolean }> {
    if (!body?.person) throw new Error('removePerson needs the person');
    const person = remembered(ctx, `person:${body.person}`);
    await goto(ctx, '/config/person', 'Open People');
    const row = target('ha-list-item', { text: person, within: 'ha-config-person' });
    await waitFor(ctx, row, `Find ${person}`, 15_000);
    await press(ctx, row, `Open ${person}`);
    await press(ctx, target('ha-button', { text: 'Delete', within: 'dialog-person-detail' }), 'Press Delete');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-box' }), 'Confirm Delete');
    const gone = await until(
      ctx,
      `() => ({ done: !Object.values(document.querySelector('home-assistant').hass.states).some((s) => s.entity_id.startsWith('person.') && s.attributes.friendly_name === ${JSON.stringify(person)}) })`,
      `Wait for ${person} to be gone`,
      15_000,
    );
    return { person, removed: gone.satisfied };
  },
};

export const verbsMeta = {
  ensureZone: { title: 'Make sure the zone exists' },
  ensureZoneAway: { title: 'Make a zone away from home' },
  open: { title: 'Open the Map' },
  zonesDrawn: { title: 'Read the zones on the map' },
  removeZone: { title: 'Remove a zone' },
  personIsIn: { title: 'Check the person is in the zone' },
  phoneAt: { title: 'A phone reports from the zone' },
  moveTo: { title: 'The phone reports from another zone' },
  together: { title: 'Read the bubble the people share' },
  openZoneInOverview: { title: "Open the zone in the map's overview" },
  listedInZone: { title: 'Read who is in the zone' },
  onZone: { title: 'Find the person on the zone' },
  removePerson: { title: 'Remove the person' },
};

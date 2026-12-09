import type { JsonObject, VerbContext } from '@sageox/attest';

import { askAssist } from './assist-dialog.js';
import { markOne } from './more-info.js';
import { MORE_INFO, PROMPT } from './scripts.js';
import { attachFile, capture, goto, observe, press, read, setSlider, target, type, until, waitFor } from './home.js';
import { startIntegration } from './connectivity.js';
import { TEXT_INPUT, dialogClosed, fieldLabeled, performAction, pickFromOpenPicker, present, remembered, required, slugify, unique, createAutomationFromYaml } from './settings.js';

// Voice, presence and lists, from Home Assistant's own user docs: people
// followed by several trackers, zones that only automations see, Assist
// sentence triggers, aliases and device types, the shopping list, imported
// calendars and proximity.
//
// Trackers are MQTT device trackers on the project's shared broker. Each run
// names its own trackers and topics ("g6/<slug>/..."), so concurrent scenarios
// and earlier runs never share a topic. They are announced and moved with the
// mqtt.publish action from Tools > Actions: the broker is not reachable from
// the session browser, and a phone or a router is outside the house anyway.

const TOPIC_ROOT = 'g6';
// A GPS fix this far north of home (degrees of latitude, about 110 km) is in no zone.
const FAR_AWAY_DEGREES = 1;
const METERS_PER_DEGREE = 111_320;
const FLOW = 'dialog-data-entry-flow';

interface Tracker extends JsonObject {
  name: string;
  slug: string;
  kind: 'gps' | 'router';
  entityId: string;
}

interface Place extends JsonObject {
  name: string;
  entityId: string;
  latitude: number;
  longitude: number;
}

// --- Plumbing ---------------------------------------------------------------

function trackerNamed(ctx: VerbContext, stepName: string): Tracker {
  return JSON.parse(remembered(ctx, `vp-tracker:${stepName}`, `tracker "${stepName}"`)) as Tracker;
}

function placeNamed(ctx: VerbContext, stepName: string): Place {
  return JSON.parse(remembered(ctx, `vp-zone:${stepName}`, `zone "${stepName}"`)) as Place;
}

function personNamed(ctx: VerbContext, stepName: string): string {
  return remembered(ctx, `vp-person:${stepName}`, `person "${stepName}"`);
}

/** One mqtt.publish from Tools > Actions. The payload is single-quoted YAML, so it may hold JSON but no apostrophe. */
async function publish(ctx: VerbContext, topic: string, payload: string, label: string): Promise<void> {
  if (payload.includes("'")) throw new Error('an MQTT payload here cannot contain an apostrophe');
  const { performed, error } = await performAction(ctx, ['action: mqtt.publish', 'data:', `  topic: ${topic}`, `  payload: '${payload}'`, ''].join('\n'), label);
  if (!performed) throw new Error(`Home Assistant refused to publish to ${topic}: ${error}`);
}

/** The entity id of the one entity shown under this name, once Home Assistant has it. */
async function entityIdOfName(ctx: VerbContext, name: string, domain: string, label: string): Promise<string> {
  const seen = await observe<{ done: boolean; ids: string[] }>(
    ctx,
    '/api/states',
    `(states) => { const ids = states.filter((s) => s.entity_id.startsWith(${JSON.stringify(`${domain}.`)}) && s.attributes.friendly_name === ${JSON.stringify(name)}).map((s) => s.entity_id); return { done: ids.length === 1, ids }; }`,
    label,
    15_000,
  );
  if (!seen.satisfied || !seen.data) throw new Error(`Home Assistant does not show exactly one ${domain} named "${name}"`);
  return seen.data.ids[0];
}

/** Home's own coordinates, as the home zone reports them. */
async function homePlace(ctx: VerbContext): Promise<{ latitude: number; longitude: number }> {
  const seen = await observe<{ done: boolean; latitude: number; longitude: number }>(
    ctx,
    '/api/states',
    `(states) => { const z = states.find((s) => s.entity_id === 'zone.home'); return { done: !!z, latitude: z ? z.attributes.latitude : 0, longitude: z ? z.attributes.longitude : 0 }; }`,
    'Read where home is',
  );
  if (!seen.satisfied || !seen.data) throw new Error('Home Assistant has no home zone');
  return { latitude: seen.data.latitude, longitude: seen.data.longitude };
}

async function announce(ctx: VerbContext, stepName: string, kind: 'gps' | 'router'): Promise<Tracker> {
  const name = unique(stepName);
  const slug = slugify(name);
  // A GPS tracker has no state topic: Home Assistant works the state out from
  // the coordinates and the zones, as it does for a phone. A router only says
  // home or not_home, and has no coordinates at all.
  const config =
    kind === 'gps'
      ? { name, unique_id: `${TOPIC_ROOT}_${slug}`, json_attributes_topic: `${TOPIC_ROOT}/${slug}/attr`, source_type: 'gps' }
      : { name, unique_id: `${TOPIC_ROOT}_${slug}`, state_topic: `${TOPIC_ROOT}/${slug}/state`, source_type: 'router' };
  await publish(ctx, `homeassistant/device_tracker/${TOPIC_ROOT}_${slug}/config`, JSON.stringify(config), `Announce the ${kind} tracker "${name}"`);
  const entityId = await entityIdOfName(ctx, name, 'device_tracker', `Wait for "${name}" to appear`);
  const tracker: Tracker = { name, slug, kind, entityId };
  ctx.state.set(`vp-tracker:${stepName}`, JSON.stringify(tracker));
  return tracker;
}

// --- People -----------------------------------------------------------------

async function createPerson(ctx: VerbContext, stepName: string, trackers: Tracker[]): Promise<{ added: boolean; tracked: number }> {
  const name = unique(stepName);
  ctx.state.set(`vp-person:${stepName}`, name);
  await goto(ctx, '/config/person', 'Open People');
  await press(ctx, target('ha-button', { text: 'Add person', within: 'ha-config-person' }), 'Press Add person');
  const field = target(TEXT_INPUT, { within: 'dialog-person-detail' });
  await waitFor(ctx, field, 'Wait for the person form');
  await type(ctx, field, name, 'Type their name');
  let tracked = 0;
  for (const tracker of trackers) {
    // The first device has a combo box to press; once one is chosen, the empty
    // picker that follows is a button (HA's "Add device").
    const opener = tracked === 0 ? target('ha-combo-box-item', { textIncludes: 'Select an entity', within: 'dialog-person-detail' }) : target('ha-button', { text: 'Add entity', within: 'ha-generic-picker' });
    await press(ctx, opener, 'Choose a device');
    if (!(await pickFromOpenPicker(ctx, tracker.name, 'device'))) throw new Error(`could not pick the tracker "${tracker.name}"`);
    await waitFor(ctx, target('ha-combo-box-item', { textIncludes: tracker.name, within: 'dialog-person-detail' }), `Wait for "${tracker.name}" to be added`);
    tracked += 1;
  }
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Add', within: 'dialog-person-detail' }), 'Press Add');
  const added = await present(ctx, target('ha-list-item', { text: name, within: 'ha-config-person' }), 'Find them in People', 15_000);
  await dialogClosed(ctx, 'dialog-person-detail');
  return { added, tracked };
}

interface PersonFacts extends JsonObject {
  done: boolean;
  state: string | null;
  source: string | null;
  inZones: string[];
  latitude: number | null;
  trackerLatitude: number | null;
  trackerInZones: string[];
}

/** The person and (optionally) one tracker, as Home Assistant reports them now; `done` once the person's state is `wanted`. */
async function personAs(ctx: VerbContext, person: string, wanted: string, trackerId: string | null, label: string): Promise<PersonFacts | null> {
  const seen = await observe<PersonFacts>(
    ctx,
    '/api/states',
    `(states) => {
      const p = states.find((s) => s.entity_id.startsWith('person.') && s.attributes.friendly_name === ${JSON.stringify(person)});
      const t = ${JSON.stringify(trackerId)} ? states.find((s) => s.entity_id === ${JSON.stringify(trackerId)}) : null;
      const a = p ? p.attributes : {};
      const ta = t ? t.attributes : {};
      const source = a.source ?? null;
      const sourceOk = ${JSON.stringify(trackerId)} === null || source === ${JSON.stringify(trackerId)};
      return {
        done: !!p && p.state === ${JSON.stringify(wanted)} && sourceOk,
        state: p ? p.state : null,
        source,
        inZones: a.in_zones ?? [],
        latitude: a.latitude ?? null,
        trackerLatitude: ta.latitude ?? null,
        trackerInZones: ta.in_zones ?? [],
      };
    }`,
    label,
    15_000,
  );
  return seen.data;
}

// --- Zones ------------------------------------------------------------------

const ZONE_DIALOG = 'dialog-zone-detail';

async function createZoneAt(ctx: VerbContext, stepName: string, passive: boolean, at: { latitude: number; longitude: number } | null): Promise<{ created: boolean; passive: boolean }> {
  const name = unique(stepName);
  // A spot of its own, far from home and from every other run's zones, so the
  // tracker is inside this zone and no other. Four decimals is about 10 m.
  const latitude = at?.latitude ?? Math.round((55 + Math.random() * 10) * 1e4) / 1e4;
  const longitude = at?.longitude ?? Math.round((100 + Math.random() * 50) * 1e4) / 1e4;
  await goto(ctx, '/config/zone', 'Open Zones');
  await press(ctx, target('ha-button[slot="fab"]', { within: 'ha-config-zone' }), 'Press Add zone');
  await waitFor(ctx, target('input[name="name"]', { within: ZONE_DIALOG }), 'Wait for the zone form');
  await type(ctx, target('input[name="name"]', { within: ZONE_DIALOG }), name, 'Name the zone');
  await type(ctx, await fieldLabeled(ctx, ZONE_DIALOG, 'Latitude'), String(latitude), 'Type the latitude');
  await type(ctx, await fieldLabeled(ctx, ZONE_DIALOG, 'Longitude'), String(longitude), 'Type the longitude');
  await type(ctx, await fieldLabeled(ctx, ZONE_DIALOG, 'Radius'), '100', 'Type the radius');
  if (passive) await press(ctx, target('ha-switch', { textIncludes: 'Passive', within: ZONE_DIALOG }), 'Turn on Passive');
  await capture(ctx, 'The zone form');
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: ZONE_DIALOG }), 'Press Create');
  await dialogClosed(ctx, ZONE_DIALOG);
  const entityId = await entityIdOfName(ctx, name, 'zone', `Wait for the zone "${name}"`);
  const place: Place = { name, entityId, latitude, longitude };
  ctx.state.set(`vp-zone:${stepName}`, JSON.stringify(place));
  const seen = await observe<{ done: boolean; passive: boolean }>(
    ctx,
    '/api/states',
    `(states) => { const z = states.find((s) => s.entity_id === ${JSON.stringify(entityId)}); return { done: !!z, passive: !!z && z.attributes.passive === true }; }`,
    `Read the zone "${name}"`,
  );
  return { created: seen.satisfied, passive: seen.data?.passive === true };
}

// --- Automations ------------------------------------------------------------

async function lastTriggered(ctx: VerbContext, alias: string, label: string, wantRun: boolean): Promise<string | null> {
  const seen = await observe<{ done: boolean; at: string | null }>(
    ctx,
    '/api/states',
    `(states) => { const a = states.find((s) => s.entity_id.startsWith('automation.') && s.attributes.friendly_name === ${JSON.stringify(alias)}); const at = a ? a.attributes.last_triggered ?? null : null; return { done: !!a && (${wantRun} ? at !== null : true), at }; }`,
    label,
    wantRun ? 15_000 : 3_000,
  );
  return seen.data?.at ?? null;
}

function automationNamed(ctx: VerbContext, stepName: string): string {
  return remembered(ctx, `vp-automation:${stepName}`, `automation "${stepName}"`);
}

// --- Names that carry this scenario's tag ---------------------------------------------

/** One short tag per scenario: floors, areas and aliases all carry it, so earlier runs never answer. */
function scenarioTag(ctx: VerbContext): string {
  const known = ctx.state.get('vp-tag');
  if (typeof known === 'string') return known;
  const tag = unique('x').split(' ')[1];
  ctx.state.set('vp-tag', tag);
  return tag;
}

/** The tagged name for a base name, remembered so a spoken sentence can use it. */
function registerName(ctx: VerbContext, base: string): string {
  const tagged = `${base} ${scenarioTag(ctx)}`;
  const names = JSON.parse(String(ctx.state.get('vp-names') ?? '{}')) as Record<string, string>;
  names[base.toLowerCase()] = tagged.toLowerCase();
  ctx.state.set('vp-names', JSON.stringify(names));
  ctx.state.set(`vp-name:${base}`, tagged);
  return tagged;
}

function namedHere(ctx: VerbContext, base: string): string {
  return remembered(ctx, `vp-name:${base}`, `name "${base}"`);
}

async function createPlaceAliased(ctx: VerbContext, kind: 'area' | 'floor', base: string, floorBase: string | null, aliasBase: string | null): Promise<{ created: boolean; aliased: boolean }> {
  const name = registerName(ctx, base);
  const alias = aliasBase ? registerName(ctx, aliasBase) : null;
  const dialog = kind === 'area' ? 'dialog-area-registry-detail' : 'dialog-floor-registry-detail';
  await goto(ctx, '/config/areas/dashboard', 'Open Areas');
  await press(ctx, target('ha-button', { text: 'Add', within: 'ha-config-areas-dashboard' }), 'Press Add');
  await press(ctx, target('ha-dropdown-item', { text: kind === 'area' ? 'Create area' : 'Create floor' }), `Choose Create ${kind}`);
  await waitFor(ctx, target(TEXT_INPUT, { within: dialog }), `Wait for the ${kind} form`);
  await type(ctx, await fieldLabeled(ctx, dialog, 'Name'), name, `Name the ${kind}`);
  if (floorBase) {
    await press(ctx, target('ha-combo-box-item', { textIncludes: 'Floor', within: dialog }), 'Open the floor picker');
    if (!(await pickFromOpenPicker(ctx, namedHere(ctx, floorBase), 'floor'))) throw new Error(`could not pick the floor ${floorBase}`);
  }
  if (alias) {
    await press(ctx, target('ha-button', { text: 'Add alias', within: dialog }), 'Press Add alias');
    const field = target('input', { within: 'ha-input-multi' });
    await waitFor(ctx, field, 'Wait for the alias field');
    await type(ctx, field, alias, `Type the alias "${alias}"`);
  }
  await capture(ctx, `The ${kind} form`);
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: dialog }), 'Press Create');
  await dialogClosed(ctx, dialog);
  const registry = kind === 'area' ? 'areas' : 'floors';
  const seen = await until<{ aliases: string[] }>(
    ctx,
    `() => { const hass = document.querySelector('home-assistant').hass; const entry = Object.values(hass.${registry}).find((e) => e.name === ${JSON.stringify(name)}); return { done: !!entry && (${JSON.stringify(alias)} === null || (entry.aliases || []).includes(${JSON.stringify(alias)})), aliases: entry ? entry.aliases || [] : [] }; }`,
    `Wait for the ${kind} "${name}"`,
    10_000,
  );
  return { created: seen.satisfied, aliased: alias === null || seen.satisfied };
}

export const verbs = {
  async announceGps(ctx: VerbContext, body?: { name?: string }): Promise<{ announced: boolean; entityId: string }> {
    const tracker = await announce(ctx, required(body?.name, 'tracker name'), 'gps');
    return { announced: true, entityId: tracker.entityId };
  },

  async announceRouter(ctx: VerbContext, body?: { name?: string }): Promise<{ announced: boolean; entityId: string }> {
    const tracker = await announce(ctx, required(body?.name, 'tracker name'), 'router');
    return { announced: true, entityId: tracker.entityId };
  },

  async personFollowing(ctx: VerbContext, body?: { person?: string; first?: string; second?: string }): Promise<{ added: boolean; tracked: number }> {
    const trackers = [trackerNamed(ctx, required(body?.first, 'first tracker'))];
    if (body?.second) trackers.push(trackerNamed(ctx, body.second));
    return createPerson(ctx, required(body?.person, 'person name'), trackers);
  },

  // The GPS tracker says where it is as a phone does: coordinates only.
  async gpsReports(ctx: VerbContext, body?: { name?: string; where?: string; zone?: string }): Promise<{ reported: boolean }> {
    const tracker = trackerNamed(ctx, required(body?.name, 'tracker name'));
    let spot: { latitude: number; longitude: number };
    if (body?.where === 'home') spot = await homePlace(ctx);
    else if (body?.where === 'away') {
      const home = await homePlace(ctx);
      spot = { latitude: home.latitude + FAR_AWAY_DEGREES, longitude: home.longitude };
    } else spot = placeNamed(ctx, required(body?.zone, 'zone name'));
    const payload = JSON.stringify({ latitude: spot.latitude, longitude: spot.longitude, gps_accuracy: 5 });
    await publish(ctx, `${TOPIC_ROOT}/${tracker.slug}/attr`, payload, `"${tracker.name}" reports ${body?.where ?? 'a zone'}`);
    const arrived = await observe(
      ctx,
      '/api/states',
      `(states) => { const t = states.find((s) => s.entity_id === ${JSON.stringify(tracker.entityId)}); return { done: !!t && t.attributes.latitude === ${spot.latitude} && t.attributes.longitude === ${spot.longitude} }; }`,
      `Wait for "${tracker.name}" to be at the new spot`,
    );
    return { reported: arrived.satisfied };
  },

  async routerReports(ctx: VerbContext, body?: { name?: string; where?: string }): Promise<{ reported: boolean }> {
    const tracker = trackerNamed(ctx, required(body?.name, 'tracker name'));
    const state = body?.where === 'home' ? 'home' : 'not_home';
    await publish(ctx, `${TOPIC_ROOT}/${tracker.slug}/state`, state, `"${tracker.name}" reports ${state}`);
    const arrived = await observe(ctx, '/api/states', `(states) => { const t = states.find((s) => s.entity_id === ${JSON.stringify(tracker.entityId)}); return { done: !!t && t.state === ${JSON.stringify(state)} }; }`, `Wait for "${tracker.name}" to say ${state}`);
    return { reported: arrived.satisfied };
  },

  async zoneAtOwnSpot(ctx: VerbContext, body?: { zone?: string; passive?: string }): Promise<{ created: boolean; passive: boolean }> {
    return createZoneAt(ctx, required(body?.zone, 'zone name'), body?.passive === 'yes', null);
  },

  async zoneAtSameSpot(ctx: VerbContext, body?: { zone?: string; other?: string }): Promise<{ created: boolean; passive: boolean }> {
    const other = placeNamed(ctx, required(body?.other, 'other zone'));
    return createZoneAt(ctx, required(body?.zone, 'zone name'), false, other);
  },

  // --- Verifications over people and zones -----------------------------------

  // `where` is home, away or a zone's step name. With a tracker, Home Assistant
  // must also say the person follows that tracker: same source, same coordinates, same zones.
  async personIs(ctx: VerbContext, body?: { person?: string; where?: string; tracker?: string; zone?: string }): Promise<{ state: string | null; source: string | null; followsTracker: boolean; matches: boolean }> {
    const person = personNamed(ctx, required(body?.person, 'person name'));
    const tracker = body?.tracker ? trackerNamed(ctx, body.tracker) : null;
    const wanted = body?.where === 'home' ? 'home' : body?.where === 'away' ? 'not_home' : placeNamed(ctx, required(body?.zone, 'zone name')).name;
    const facts = await personAs(ctx, person, wanted, tracker?.entityId ?? null, `Read ${person} in Home Assistant`);
    await capture(ctx, `${person} in Home Assistant`);
    const follows = !tracker || (!!facts && facts.source === tracker.entityId && facts.latitude === facts.trackerLatitude && JSON.stringify(facts.inZones) === JSON.stringify(facts.trackerInZones));
    return { state: facts?.state ?? null, source: facts?.source ?? null, followsTracker: follows, matches: !!facts && facts.state === wanted };
  },

  // A passive zone is listed among the zones the person is in, but never becomes their state.
  async personAwayInPassiveZone(ctx: VerbContext, body?: { person?: string; zone?: string }): Promise<{ state: string | null; listedInZone: boolean; zonePassive: boolean }> {
    const person = personNamed(ctx, required(body?.person, 'person name'));
    const zone = placeNamed(ctx, required(body?.zone, 'zone name'));
    const seen = await observe<{ done: boolean; state: string | null; zones: string[]; passive: boolean }>(
      ctx,
      '/api/states',
      `(states) => {
        const p = states.find((s) => s.entity_id.startsWith('person.') && s.attributes.friendly_name === ${JSON.stringify(person)});
        const z = states.find((s) => s.entity_id === ${JSON.stringify(zone.entityId)});
        const zones = p ? p.attributes.in_zones ?? [] : [];
        return { done: !!p && zones.includes(${JSON.stringify(zone.entityId)}), state: p ? p.state : null, zones, passive: !!z && z.attributes.passive === true };
      }`,
      `Read ${person} and the zone`,
      15_000,
    );
    await capture(ctx, `${person} inside a passive zone`);
    return { state: seen.data?.state ?? null, listedInZone: seen.satisfied, zonePassive: seen.data?.passive === true };
  },

  // --- Automations ------------------------------------------------------------

  async automationOnZoneEnter(ctx: VerbContext, body?: { automation?: string; tracker?: string; zone?: string }): Promise<{ saved: boolean }> {
    const alias = unique(required(body?.automation, 'automation name'));
    const tracker = trackerNamed(ctx, required(body?.tracker, 'tracker name'));
    const zone = placeNamed(ctx, required(body?.zone, 'zone name'));
    ctx.state.set(`vp-automation:${body?.automation}`, alias);
    const yaml = [
      `alias: ${alias}`,
      "description: ''",
      'triggers:',
      '  - trigger: zone',
      `    entity_id: ${tracker.entityId}`,
      `    zone: ${zone.entityId}`,
      '    event: enter',
      'conditions: []',
      'actions:',
      '  - action: persistent_notification.create',
      '    data:',
      '      message: Someone entered the zone',
      'mode: single',
      '',
    ].join('\n');
    const { saved } = await createAutomationFromYaml(ctx, yaml);
    return { saved };
  },

  async automationRan(ctx: VerbContext, body?: { automation?: string }): Promise<{ ran: boolean }> {
    const alias = automationNamed(ctx, required(body?.automation, 'automation name'));
    const at = await lastTriggered(ctx, alias, `Has "${alias}" run?`, true);
    return { ran: at !== null };
  },

  // --- Assist sentence triggers ---------------------------------------------------

  // Home Assistant has no per-run isolation for sentences: every automation on
  // the instance hears every sentence. A per-run tail on each sentence keeps an
  // earlier run's automation from answering this run's question.
  async sentenceAutomation(ctx: VerbContext, body?: { automation?: string; first?: string; second?: string }): Promise<{ saved: boolean }> {
    const stepName = required(body?.automation, 'automation name');
    const alias = unique(stepName);
    const tail = ` on deck ${alias.split(' ').pop()}`;
    ctx.state.set(`vp-automation:${stepName}`, alias);
    ctx.state.set(`vp-tail:${stepName}`, tail);
    const yaml = [
      `alias: ${alias}`,
      "description: ''",
      'triggers:',
      '  - trigger: conversation',
      '    command:',
      `      - "${required(body?.first, 'first sentence')}${tail}"`,
      `      - "${required(body?.second, 'second sentence')}${tail}"`,
      'conditions: []',
      'actions:',
      '  - set_conversation_response: "Playing {{ trigger.slots.album }} by {{ trigger.slots.artist }}"',
      'mode: single',
      '',
    ].join('\n');
    const { saved } = await createAutomationFromYaml(ctx, yaml);
    return { saved };
  },

  // Types the sentence into Assist with the automation's tail on the end, and
  // notes when the automation last ran so a later step can tell whether this
  // sentence made it run again.
  async asksForAutomation(ctx: VerbContext, body?: { automation?: string; sentence?: string }): Promise<{ answered: boolean }> {
    const stepName = required(body?.automation, 'automation name');
    const alias = automationNamed(ctx, stepName);
    const tail = remembered(ctx, `vp-tail:${stepName}`, 'sentence tail');
    const before = await lastTriggered(ctx, alias, `When did "${alias}" last run?`, false);
    ctx.state.set(`vp-last:${stepName}`, before ?? 'never');
    const sentence = required(body?.sentence, 'sentence');
    // punctuation goes after the tail, where a person would put it
    const trailing = /[!?.]+$/.exec(sentence)?.[0] ?? '';
    const reply = await askAssist(ctx, `${sentence.slice(0, sentence.length - trailing.length)}${tail}${trailing}`);
    return { answered: reply.answered };
  },

  async assistNamed(ctx: VerbContext, body?: { album?: string; artist?: string }): Promise<{ answered: boolean; refused: boolean; namesAlbum: boolean; namesArtist: boolean; reply: string }> {
    const last = ctx.state.get('assistReply') as { reply: string; error: boolean; answered: boolean } | undefined;
    if (!last) throw new Error('Nobody has asked Assist anything yet');
    const text = last.reply.toLowerCase();
    return { answered: last.answered, refused: last.error, namesAlbum: text.includes(required(body?.album, 'album').toLowerCase()), namesArtist: text.includes(required(body?.artist, 'artist').toLowerCase()), reply: last.reply };
  },

  async automationNotRunAgain(ctx: VerbContext, body?: { automation?: string }): Promise<{ unchanged: boolean }> {
    const stepName = required(body?.automation, 'automation name');
    const before = remembered(ctx, `vp-last:${stepName}`, 'earlier run time');
    const now = await lastTriggered(ctx, automationNamed(ctx, stepName), 'Has it run again?', false);
    return { unchanged: (now ?? 'never') === before };
  },

  // --- A smart plug that becomes a valve ------------------------------------------

  // No state topic: the plug is optimistic, so a command from Home Assistant
  // is its state, as for a plug whose reports we are not simulating.
  async announceSwitch(ctx: VerbContext, body?: { name?: string }): Promise<{ announced: boolean; entityId: string }> {
    const stepName = required(body?.name, 'plug name');
    const name = unique(stepName);
    const slug = slugify(name);
    const config = { name, unique_id: `${TOPIC_ROOT}_${slug}`, command_topic: `${TOPIC_ROOT}/${slug}/set` };
    await publish(ctx, `homeassistant/switch/${TOPIC_ROOT}_${slug}/config`, JSON.stringify(config), `Announce the plug "${name}"`);
    const entityId = await entityIdOfName(ctx, name, 'switch', `Wait for "${name}" to appear`);
    ctx.state.set(`vp-plug:${stepName}`, JSON.stringify({ name, entityId }));
    return { announced: true, entityId };
  },

  async asksToOpen(ctx: VerbContext, body?: { name?: string }): Promise<{ answered: boolean }> {
    const plug = JSON.parse(remembered(ctx, `vp-plug:${required(body?.name, 'plug name')}`, 'plug')) as { name: string };
    const reply = await askAssist(ctx, `open the ${plug.name.toLowerCase()}`);
    return { answered: reply.answered };
  },

  // The plug's own settings > Show as > Valve, the "Change device type" of the docs.
  async changeDeviceType(ctx: VerbContext, body?: { name?: string; to?: string }): Promise<{ created: boolean; valveId: string | null }> {
    const plug = JSON.parse(remembered(ctx, `vp-plug:${required(body?.name, 'plug name')}`, 'plug')) as { name: string; entityId: string };
    const to = required(body?.to, 'new device type');
    await goto(ctx, `/config/entities?more-info-entity-id=${plug.entityId}&more-info-view=settings`, `Open the settings of ${plug.name}`);
    await waitFor(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), 'Wait for its settings');
    await press(ctx, target('ha-select', { textIncludes: 'Show as', within: MORE_INFO }), 'Open Show as');
    await press(ctx, target('ha-dropdown-item', { text: to, within: 'entity-registry-settings-editor' }), `Choose ${to}`);
    await press(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), 'Press Update');
    const ok = target('ha-button[slot="primaryAction"]', { within: PROMPT });
    if (await present(ctx, ok, 'See whether Home Assistant asks first', 5_000)) await press(ctx, ok, `Agree to add the ${to.toLowerCase()}`);
    const valve = await observe<{ id: string | null }>(ctx, '/api/states', `(states) => { const s = states.find((x) => x.entity_id.startsWith('valve.') && x.attributes.friendly_name === ${JSON.stringify(plug.name)}); return { done: !!s, id: s ? s.entity_id : null }; }`, 'Wait for the valve', 15_000);
    ctx.state.set(`vp-valve:${body?.name}`, valve.data?.id ?? '');
    return { created: valve.satisfied, valveId: valve.data?.id ?? null };
  },

  async valveOpened(ctx: VerbContext, body?: { name?: string }): Promise<{ state: string | null; opened: boolean; answered: boolean; refused: boolean }> {
    const stepName = required(body?.name, 'plug name');
    const valveId = remembered(ctx, `vp-valve:${stepName}`, 'valve');
    const last = ctx.state.get('assistReply') as { reply: string; error: boolean; answered: boolean } | undefined;
    const seen = await observe<{ done: boolean; state: string | null }>(ctx, '/api/states', `(states) => { const v = states.find((s) => s.entity_id === ${JSON.stringify(valveId)}); return { done: !!v && (v.state === 'open' || v.state === 'opening'), state: v ? v.state : null }; }`, 'Read the valve', 15_000);
    return { state: seen.data?.state ?? null, opened: seen.satisfied, answered: last?.answered === true, refused: last?.error === true };
  },

  // The frontend's own registry copy says whether the switch is hidden, as the entities list shows it.
  async plugHidden(ctx: VerbContext, body?: { name?: string }): Promise<{ hidden: boolean }> {
    const plug = JSON.parse(remembered(ctx, `vp-plug:${required(body?.name, 'plug name')}`, 'plug')) as { entityId: string };
    const seen = await until<{ hidden: boolean }>(ctx, `() => { const e = document.querySelector('home-assistant').hass.entities[${JSON.stringify(plug.entityId)}]; return { done: !!e && !!e.hidden, hidden: !!e && !!e.hidden }; }`, 'Is the plug hidden?', 10_000);
    return { hidden: seen.satisfied };
  },

  // --- The shopping list, by voice -------------------------------------------------

  async shoppingListWatcher(ctx: VerbContext, body?: { automation?: string; item?: string }): Promise<{ saved: boolean }> {
    const stepName = required(body?.automation, 'automation name');
    const alias = unique(stepName);
    const item = unique(required(body?.item, 'item'));
    ctx.state.set(`vp-automation:${stepName}`, alias);
    ctx.state.set(`vp-item:${body?.item}`, item);
    const yaml = [
      `alias: ${alias}`,
      "description: ''",
      'triggers:',
      '  - trigger: event',
      '    event_type: shopping_list_updated',
      'conditions:',
      '  - condition: template',
      `    value_template: "{{ trigger.event.data.action == 'add' and trigger.event.data.item.name | lower == '${item.toLowerCase()}' }}"`,
      'actions:',
      '  - action: persistent_notification.create',
      '    data:',
      '      message: Added to the shopping list',
      'mode: single',
      '',
    ].join('\n');
    const { saved } = await createAutomationFromYaml(ctx, yaml);
    return { saved };
  },

  async asksToAddToList(ctx: VerbContext, body?: { item?: string }): Promise<{ answered: boolean; refused: boolean }> {
    const item = remembered(ctx, `vp-item:${required(body?.item, 'item')}`, 'item');
    const before = await observe<{ done: boolean; open: string }>(ctx, '/api/states', `(states) => { const l = states.find((s) => s.entity_id === 'todo.shopping_list'); return { done: !!l, open: l ? l.state : '' }; }`, 'Count the open items');
    if (!before.satisfied || !before.data) throw new Error('Home Assistant has no shopping list');
    ctx.state.set('vp-open-before', before.data.open);
    const reply = await askAssist(ctx, `add ${item.toLowerCase()} to my shopping list`);
    return { answered: reply.answered, refused: reply.error };
  },

  async itemOnShoppingList(ctx: VerbContext, body?: { item?: string; change?: string }): Promise<{ listed: boolean; completed: boolean; openCount: string | null; countRight: boolean }> {
    const item = remembered(ctx, `vp-item:${required(body?.item, 'item')}`, 'item');
    const before = Number(remembered(ctx, 'vp-open-before', 'earlier count'));
    const wantedCount = body?.change === 'up' ? before + 1 : before;
    const wantCompleted = body?.change !== 'up';
    await goto(ctx, '/todo?entity_id=todo.shopping_list', 'Open the shopping list');
    const shown = await until<{ listed: boolean; completed: boolean }>(
      ctx,
      `(ha) => {
        const card = ha.deepAll('hui-todo-list-card').find(ha.visible);
        const rows = card ? ha.deepAll('ha-check-list-item', card).filter(ha.visible) : [];
        const row = rows.find((r) => { const s = ha.deepAll('span.summary', r)[0]; return !!s && (s.innerText || '').trim().toLowerCase() === ${JSON.stringify(item.toLowerCase())}; });
        return { done: !!row && row.classList.contains('completed') === ${wantCompleted}, listed: !!row, completed: !!row && row.classList.contains('completed') };
      }`,
      `Look for "${item}" on the list`,
      15_000,
    );
    await capture(ctx, 'The shopping list');
    const count = await observe<{ done: boolean; open: string }>(ctx, '/api/states', `(states) => { const l = states.find((s) => s.entity_id === 'todo.shopping_list'); return { done: !!l && l.state === ${JSON.stringify(String(wantedCount))}, open: l ? l.state : '' }; }`, 'Count the open items');
    return { listed: shown.data?.listed === true, completed: shown.data?.completed === true, openCount: count.data?.open ?? null, countRight: count.satisfied };
  },

  async ticksOffOnShoppingList(ctx: VerbContext, body?: { item?: string }): Promise<{ completed: boolean }> {
    const item = remembered(ctx, `vp-item:${required(body?.item, 'item')}`, 'item');
    await goto(ctx, '/todo?entity_id=todo.shopping_list', 'Open the shopping list');
    const box = await markOne(
      ctx,
      `(ha) => ha.deepAll('ha-check-list-item').filter(ha.visible)
        .filter((row) => !row.classList.contains('completed'))
        .filter((row) => ha.deepAll('span.summary', row).some((s) => (s.innerText || '').trim().toLowerCase() === ${JSON.stringify(item.toLowerCase())}))
        .map((row) => ha.deepAll('ha-checkbox', row).find(ha.visible))`,
      `Find the checkbox for "${item}"`,
    );
    await press(ctx, target(box), `Tick off "${item}"`);
    const done = await until<{ done: boolean }>(ctx, `(ha) => ({ done: ha.deepAll('ha-check-list-item').some((r) => ha.visible(r) && r.classList.contains('completed') && ha.deepAll('span.summary', r).some((s) => (s.innerText || '').trim().toLowerCase() === ${JSON.stringify(item.toLowerCase())})) })`, 'Wait for it under Completed', 10_000);
    return { completed: done.satisfied };
  },

  // --- A calendar imported from an .ics file ----------------------------------------

  async importCalendar(ctx: VerbContext, body?: { name?: string; file?: string }): Promise<{ created: boolean }> {
    const stepName = required(body?.name, 'calendar name');
    const name = unique(stepName);
    ctx.state.set(`vp-calendar:${stepName}`, name);
    await goto(ctx, '/config/integrations/dashboard', 'Open Integrations');
    await press(ctx, target('ha-button', { textIncludes: 'Add integration', within: 'ha-config-integrations-dashboard' }), 'Press Add integration');
    const search = target(TEXT_INPUT, { within: 'dialog-add-integration' });
    await waitFor(ctx, search, 'Wait for the brand search');
    await type(ctx, search, 'Local calendar', 'Search for Local calendar');
    await press(ctx, target('button', { text: 'Local calendar', within: 'dialog-add-integration' }), 'Choose Local calendar');
    await waitFor(ctx, target('input[name="calendar_name"]', { within: FLOW }), 'Wait for the setup form');
    await type(ctx, target('input[name="calendar_name"]', { within: FLOW }), name, 'Name the calendar');
    await press(ctx, target('ha-radio-option', { textIncludes: '.ics', within: FLOW }), 'Choose to upload an .ics file');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: FLOW }), 'Press Submit');
    await waitFor(ctx, target('ha-file-upload', { within: FLOW }), 'Wait for the file chooser');
    await attachFile(ctx, target('ha-file-upload', { within: FLOW }), required(body?.file, 'file'), 'Choose the .ics file');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: FLOW }), 'Press Submit');
    const finish = target('ha-button', { text: 'Finish', within: FLOW });
    const created = await present(ctx, finish, 'Wait for the success screen', 20_000);
    if (created) await press(ctx, finish, 'Press Finish');
    return { created };
  },

  // The Calendar page's month view holds every event it draws, tagged with its calendar.
  async calendarShows(ctx: VerbContext, body?: { name?: string; shown?: string; left_out?: string }): Promise<{ shown: boolean; leftOut: boolean; titles: string[] }> {
    const name = remembered(ctx, `vp-calendar:${required(body?.name, 'calendar name')}`, 'calendar');
    const entityId = await entityIdOfName(ctx, name, 'calendar', `Find the calendar "${name}"`);
    await goto(ctx, '/calendar', 'Open Calendar');
    await waitFor(ctx, target('ha-full-calendar', { within: 'ha-panel-calendar' }), 'Wait for Calendar', 20_000);
    const seen = await until<{ titles: string[] }>(
      ctx,
      `(ha) => {
        const fc = ha.deepAll('ha-full-calendar').find(ha.visible);
        const events = fc && fc.events ? fc.events : [];
        const titles = [...new Set(events.filter((e) => (e.calendar || (e.extendedProps && e.extendedProps.calendar)) === ${JSON.stringify(entityId)}).map((e) => e.title))];
        return { done: titles.includes(${JSON.stringify(required(body?.shown, 'shown event'))}), titles };
      }`,
      'Read the events of the imported calendar',
      20_000,
    );
    await capture(ctx, 'The month with the imported calendar');
    const titles = seen.data?.titles ?? [];
    return { shown: seen.satisfied, leftOut: !titles.includes(required(body?.left_out, 'left-out event')), titles };
  },

  // --- Proximity ---------------------------------------------------------------------

  // The tracker is the given number of meters due north of the zone's center.
  async gpsMetersFrom(ctx: VerbContext, body?: { name?: string; zone?: string; meters?: string }): Promise<{ reported: boolean }> {
    const tracker = trackerNamed(ctx, required(body?.name, 'tracker name'));
    const zone = placeNamed(ctx, required(body?.zone, 'zone name'));
    const meters = Number(required(body?.meters, 'distance'));
    const latitude = Math.round((zone.latitude + meters / METERS_PER_DEGREE) * 1e6) / 1e6;
    await publish(ctx, `${TOPIC_ROOT}/${tracker.slug}/attr`, JSON.stringify({ latitude, longitude: zone.longitude, gps_accuracy: 5 }), `"${tracker.name}" reports ${meters} m from the zone`);
    const arrived = await observe(ctx, '/api/states', `(states) => { const t = states.find((s) => s.entity_id === ${JSON.stringify(tracker.entityId)}); return { done: !!t && t.attributes.latitude === ${latitude} }; }`, `Wait for "${tracker.name}" to be at the new spot`);
    return { reported: arrived.satisfied };
  },

  async proximityFor(ctx: VerbContext, body?: { zone?: string; tracker?: string; tolerance?: string }): Promise<{ created: boolean; toleranceOk: boolean }> {
    const zone = placeNamed(ctx, required(body?.zone, 'zone name'));
    const tracker = trackerNamed(ctx, required(body?.tracker, 'tracker name'));
    await startIntegration(ctx, 'Proximity', 'Proximity');
    // The zone picker already shows Home; the tracker picker is the first empty "Select an entity".
    const zoneFace = await markOne(ctx, `(ha) => ha.deepAll('ha-combo-box-item', ha.deepAll('${FLOW}')[0] ?? document).filter((i) => ha.visible(i) && ha.text(i).includes('Home'))`, 'Find the zone picker');
    await waitFor(ctx, target(zoneFace), 'Wait for the proximity form');
    await press(ctx, target(zoneFace), 'Open the zone picker');
    if (!(await pickFromOpenPicker(ctx, zone.name, 'zone'))) throw new Error(`could not pick the zone "${zone.name}"`);
    const trackerFace = await markOne(ctx, `(ha) => ha.deepAll('ha-combo-box-item', ha.deepAll('${FLOW}')[0] ?? document).filter((i) => ha.visible(i) && ha.text(i).includes('Select an entity')).slice(0, 1)`, 'Find the tracked entities picker');
    await press(ctx, target(trackerFace), 'Open the tracked entities picker');
    if (!(await pickFromOpenPicker(ctx, tracker.name, 'device'))) throw new Error(`could not pick the tracker "${tracker.name}"`);
    const slid = await setSlider(ctx, target('ha-slider', { within: FLOW }), Number(required(body?.tolerance, 'tolerance')), 'Set the tolerance');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: FLOW }), 'Press Submit');
    const finish = target('ha-button', { textIncludes: 'inish', within: FLOW });
    const created = await present(ctx, finish, 'Wait for the success screen', 20_000);
    if (created) await press(ctx, finish, 'Press Finish');
    // the slider lands on the nearest step of its track, so allow a couple of meters
    return { created, toleranceOk: slid.value !== null && Math.abs(slid.value - Number(body?.tolerance)) <= 2 };
  },

  async proximityReads(ctx: VerbContext, body?: { zone?: string; direction?: string; meters?: string }): Promise<{ matches: boolean; direction: string | null; meters: number | null }> {
    const zone = placeNamed(ctx, required(body?.zone, 'zone name'));
    const wantMeters = Number(required(body?.meters, 'distance'));
    const direction = body?.direction ?? '';
    const seen = await observe<{ done: boolean; direction: string | null; meters: number | null }>(
      ctx,
      '/api/states',
      `(states) => {
        const own = states.filter((s) => s.entity_id.startsWith('sensor.') && String(s.attributes.friendly_name || '').startsWith(${JSON.stringify(zone.name)}));
        const dist = own.find((s) => /distance$/i.test(s.attributes.friendly_name));
        const dir = own.find((s) => /direction of travel$/i.test(s.attributes.friendly_name));
        const toMeters = { m: 1, km: 1000, ft: 0.3048, mi: 1609.344, yd: 0.9144 };
        const unit = dist ? dist.attributes.unit_of_measurement : 'm';
        const meters = dist && !isNaN(Number(dist.state)) ? Number(dist.state) * (toMeters[unit] ?? 1) : null;
        const directionNow = dir ? dir.state : null;
        // 100 m of slack: tracker coordinates round to 1e-6 degrees and Home Assistant rounds the distance
        return { done: meters !== null && Math.abs(meters - ${wantMeters}) <= 100 && (${JSON.stringify(direction)} === '' || directionNow === ${JSON.stringify(direction)}), direction: directionNow, meters };
      }`,
      `Read the proximity to "${zone.name}"`,
      20_000,
    );
    await capture(ctx, 'The proximity readings');
    return { matches: seen.satisfied, direction: seen.data?.direction ?? null, meters: seen.data?.meters ?? null };
  },

  // --- Assist aliases on lamps, areas and floors ---------------------------------------

  async announceLamp(ctx: VerbContext, body?: { name?: string }): Promise<{ announced: boolean }> {
    const stepName = required(body?.name, 'lamp name');
    const name = unique(stepName);
    const slug = slugify(name);
    // No state topic: the lamp is optimistic, so a command from Home Assistant is its state.
    const config = { name, unique_id: `${TOPIC_ROOT}_${slug}`, command_topic: `${TOPIC_ROOT}/${slug}/set` };
    await publish(ctx, `homeassistant/light/${TOPIC_ROOT}_${slug}/config`, JSON.stringify(config), `Announce the lamp "${name}"`);
    const entityId = await entityIdOfName(ctx, name, 'light', `Wait for "${name}" to appear`);
    ctx.state.set(`vp-lamp:${stepName}`, JSON.stringify({ name, entityId }));
    return { announced: true };
  },

  async lampsOff(ctx: VerbContext, body?: { first?: string; second?: string }): Promise<{ off: boolean }> {
    const ids = [body?.first, body?.second].map((n) => (JSON.parse(remembered(ctx, `vp-lamp:${required(n, 'lamp')}`, 'lamp')) as { entityId: string }).entityId);
    const { performed, error } = await performAction(ctx, ['action: light.turn_off', 'target:', `  entity_id: ${ids.join(', ')}`, ''].join('\n'), 'Switch both lamps off');
    if (!performed) throw new Error(`could not switch the lamps off: ${error}`);
    const seen = await observe(ctx, '/api/states', `(states) => ({ done: ${JSON.stringify(ids)}.every((id) => states.some((s) => s.entity_id === id && s.state === 'off')) })`, 'Wait for both lamps to be off');
    return { off: seen.satisfied };
  },

  async floorWithAlias(ctx: VerbContext, body?: { floor?: string; alias?: string }): Promise<{ created: boolean; aliased: boolean }> {
    return createPlaceAliased(ctx, 'floor', required(body?.floor, 'floor name'), null, required(body?.alias, 'alias'));
  },

  async areaWithAlias(ctx: VerbContext, body?: { area?: string; floor?: string; alias?: string }): Promise<{ created: boolean; aliased: boolean }> {
    return createPlaceAliased(ctx, 'area', required(body?.area, 'area name'), body?.floor ?? null, body?.alias ?? null);
  },

  async putLampInArea(ctx: VerbContext, body?: { lamp?: string; area?: string }): Promise<{ moved: boolean }> {
    const lamp = JSON.parse(remembered(ctx, `vp-lamp:${required(body?.lamp, 'lamp')}`, 'lamp')) as { name: string; entityId: string };
    const area = namedHere(ctx, required(body?.area, 'area name'));
    await goto(ctx, `/config/entities?more-info-entity-id=${lamp.entityId}&more-info-view=settings`, `Open the settings of ${lamp.name}`);
    await waitFor(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), 'Wait for its settings');
    await press(ctx, target('ha-combo-box-item', { textIncludes: 'Area', within: MORE_INFO }), 'Open the area picker');
    if (!(await pickFromOpenPicker(ctx, area, 'area'))) throw new Error(`could not pick the area ${area}`);
    await press(ctx, target('ha-button', { text: 'Update', within: MORE_INFO }), 'Press Update');
    const moved = await until<{ area: string | null }>(ctx, `() => { const hass = document.querySelector('home-assistant').hass; const e = hass.entities[${JSON.stringify(lamp.entityId)}]; return { done: !!e && !!e.area_id && hass.areas[e.area_id]?.name === ${JSON.stringify(area)}, area: e && e.area_id ? hass.areas[e.area_id]?.name ?? null : null }; }`, 'Wait for the lamp to be in the area', 10_000);
    return { moved: moved.satisfied };
  },

  // Voice assistants > Expose > the lamp > Add alias; HA saves it when the field loses focus.
  async lampAlias(ctx: VerbContext, body?: { lamp?: string; alias?: string }): Promise<{ aliased: boolean }> {
    const lamp = JSON.parse(remembered(ctx, `vp-lamp:${required(body?.lamp, 'lamp')}`, 'lamp')) as { name: string; entityId: string };
    const aliasBase = required(body?.alias, 'alias');
    const alias = typeof ctx.state.get(`vp-name:${aliasBase}`) === 'string' ? namedHere(ctx, aliasBase) : registerName(ctx, aliasBase);
    await goto(ctx, '/config/voice-assistants/expose', 'Open Voice assistants > Expose');
    const search = target('input:not([type="checkbox"])', { within: 'ha-config-voice-assistants-expose' });
    await waitFor(ctx, search, 'Wait for the list of exposed devices');
    await type(ctx, search, lamp.name, `Search for ${lamp.name}`);
    await press(ctx, target('button.row-button', { text: lamp.name, within: 'ha-config-voice-assistants-expose' }), `Open ${lamp.name}'s voice settings`);
    await waitFor(ctx, target('h3.header', { text: 'Aliases', within: 'dialog-voice-settings' }), 'Wait for the voice settings');
    await press(ctx, target('ha-button', { text: 'Add alias', within: 'dialog-voice-settings' }), 'Press Add alias');
    const field = target('input', { within: 'ha-input-multi' });
    await waitFor(ctx, field, 'Wait for the new alias field');
    await type(ctx, field, alias, `Type "${alias}"`);
    await press(ctx, target('h3.header', { text: 'Aliases', within: 'dialog-voice-settings' }), 'Click away so HA saves the alias');
    await capture(ctx, `${lamp.name} with the alias "${alias}"`);
    await press(ctx, target('button[aria-label="Close"]', { within: 'dialog-voice-settings' }), 'Close the voice settings');
    // The Expose list shows each device's aliases beside it.
    const kept = await until<{ row: string }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-voice-assistants-expose')[0];
        const rows = page ? ha.deepAll('div.mdc-data-table__row', page).filter(ha.visible) : [];
        const row = rows.find((r) => ha.deepAll('button.row-button', r).some((b) => ha.text(b) === ${JSON.stringify(lamp.name)}));
        const text = row ? row.innerText.replace(/\\s+/g, ' ').trim() : '';
        return { done: text.includes(${JSON.stringify(alias)}), row: text };
      }`,
      'Wait for the alias beside the lamp',
      10_000,
    );
    return { aliased: kept.satisfied };
  },

  // Names the sentence the way this scenario named things: "lamp" becomes the lamp alias it set up, and so on.
  async asksAssistNamingThings(ctx: VerbContext, body?: { sentence?: string }): Promise<{ answered: boolean }> {
    const names = JSON.parse(String(ctx.state.get('vp-names') ?? '{}')) as Record<string, string>;
    let sentence = required(body?.sentence, 'sentence');
    for (const base of Object.keys(names).sort((a, b) => b.length - a.length)) {
      sentence = sentence.replace(new RegExp(`\\b${base}\\b`, 'gi'), names[base]);
    }
    const reply = await askAssist(ctx, sentence);
    return { answered: reply.answered };
  },

  async lampIs(ctx: VerbContext, body?: { lamp?: string; state?: string }): Promise<{ state: string | null; matches: boolean }> {
    const lamp = JSON.parse(remembered(ctx, `vp-lamp:${required(body?.lamp, 'lamp')}`, 'lamp')) as { entityId: string };
    const wanted = required(body?.state, 'state');
    const seen = await observe<{ done: boolean; state: string | null }>(ctx, '/api/states', `(states) => { const l = states.find((s) => s.entity_id === ${JSON.stringify(lamp.entityId)}); return { done: !!l && l.state === ${JSON.stringify(wanted)}, state: l ? l.state : null }; }`, `Read the lamp`, 8_000);
    return { state: seen.data?.state ?? null, matches: seen.satisfied };
  },
};

export const verbsMeta = {
  announceGps: { title: 'Announce a GPS tracker over MQTT' },
  announceRouter: { title: 'Announce a router tracker over MQTT' },
  personFollowing: { title: 'Add a person followed by trackers' },
  gpsReports: { title: 'A GPS tracker reports a spot' },
  routerReports: { title: 'A router tracker reports home or away' },
  zoneAtOwnSpot: { title: 'Create a zone at a spot of its own' },
  zoneAtSameSpot: { title: 'Create a zone at the same spot as another' },
  personIs: { title: "Check the person's place" },
  personAwayInPassiveZone: { title: 'Check the person stays away inside a passive zone' },
  automationOnZoneEnter: { title: 'Create an automation on a zone being entered' },
  automationRan: { title: 'Check the automation ran' },
  sentenceAutomation: { title: 'Create an automation with sentence triggers' },
  asksForAutomation: { title: "Ask Assist a sentence meant for the automation" },
  assistNamed: { title: "Check Assist's reply names the album and artist" },
  automationNotRunAgain: { title: 'Check the automation did not run again' },
  announceSwitch: { title: 'Announce a smart plug over MQTT' },
  asksToOpen: { title: 'Ask Assist to open the plug' },
  changeDeviceType: { title: 'Change the device type of a switch' },
  valveOpened: { title: 'Check the valve opened' },
  plugHidden: { title: 'Check the original switch is hidden' },
  shoppingListWatcher: { title: 'Create an automation on shopping list additions' },
  asksToAddToList: { title: 'Ask Assist to add to the shopping list' },
  itemOnShoppingList: { title: 'Check the item on the shopping list' },
  ticksOffOnShoppingList: { title: 'Tick off the item on the shopping list' },
  importCalendar: { title: 'Create a Local calendar from an .ics file' },
  calendarShows: { title: 'Check the events the imported calendar shows' },
  gpsMetersFrom: { title: 'A GPS tracker reports a distance from a zone' },
  proximityFor: { title: 'Set up Proximity for a zone' },
  proximityReads: { title: 'Read the proximity sensors' },
  announceLamp: { title: 'Announce a lamp over MQTT' },
  lampsOff: { title: 'Switch both lamps off' },
  floorWithAlias: { title: 'Create a floor with an alias' },
  areaWithAlias: { title: 'Create an area with an alias' },
  putLampInArea: { title: 'Put a lamp in an area' },
  lampAlias: { title: 'Give a lamp an alias for Assist' },
  asksAssistNamingThings: { title: 'Ask Assist using the names set up in this scenario' },
  lampIs: { title: 'Check the lamp state' },
};

// Used by later verbs in this module.
void goto;
void read;
void until;
void askAssist;

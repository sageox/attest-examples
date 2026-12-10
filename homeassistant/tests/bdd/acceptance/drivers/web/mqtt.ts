import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, observe, paste, press, read, target, type, until, waitFor, waitForPath } from './home.js';
import { appears, need, openPage, remembered } from './settings-home.js';

// MQTT: the integration (Settings > Devices & services), and its own page
// (/config/mqtt, Settings > Connectivity > MQTT): broker status, "Connection"
// (the broker settings), a publish card and a listen card.
//
// The broker is a Mosquitto container in this instance's Docker project,
// reachable from Home Assistant as "mosquitto". A device that announces
// itself, or reports a state, is played by Home Assistant's own publish card
// sending exactly what the device would: the session's browser cannot reach
// the broker itself.

const MQTT_PAGE = '/config/mqtt';
const PANEL = 'mqtt-config-panel';
const LISTEN = 'mqtt-subscribe-card';
const INTEGRATION_PAGE = '/config/integrations/integration/mqtt';
const FLOW = 'dialog-data-entry-flow';
// Home Assistant's MQTT discovery prefix (MQTT options, default).
const DISCOVERY_PREFIX = 'homeassistant';

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

// --- The integration ---------------------------------------------------------

/** Config entries and sub-entries (MQTT devices) the integration page lists. */
const INTEGRATION_ROWS = `(ha) => {
  const page = ha.deepAll('ha-config-integration-page')[0];
  const shadowText = (el) => el.shadowRoot ? el.shadowRoot.textContent.replace(/\\s+/g, ' ').trim() : '';
  const entries = page ? ha.deepAll('ha-config-entry-row', page).filter(ha.visible).map(shadowText) : [];
  const subEntries = page ? ha.deepAll('ha-config-sub-entry-row', page).filter(ha.visible).map(shadowText) : [];
  const devices = page ? ha.deepAll('ha-config-entry-device-row', page).filter(ha.visible).map(shadowText) : [];
  return { done: !!page && !!ha.deepAll('hass-subpage', page).length, entries, subEntries, devices };
}`;

interface IntegrationRows extends JsonObject {
  entries: string[];
  subEntries: string[];
  devices: string[];
}

async function integrationRows(ctx: VerbContext, label: string): Promise<IntegrationRows> {
  const seen = await until<IntegrationRows & { done: boolean }>(ctx, INTEGRATION_ROWS, label, 10_000);
  return { entries: seen.data?.entries ?? [], subEntries: seen.data?.subEntries ?? [], devices: seen.data?.devices ?? [] };
}

/**
 * One choice from a row's own menu (the "⋮" at the row's end). Rows nest (a
 * connection's row holds its devices' rows), and their menu buttons look
 * alike, so the row's own button is tagged with a data attribute first and
 * then pressed with a real click, as dashboards.ts markOne does: the tag
 * changes nothing a person could see or trigger.
 */
async function rowMenu(ctx: VerbContext, rowTag: string, rowText: string, item: string, label: string): Promise<void> {
  const mark = `attest-${slug(rowText)}-${Math.random().toString(16).slice(2, 8)}`;
  const { found } = await read<{ found: number }>(
    ctx,
    `(ha) => {
      const rows = ha.deepAll(${JSON.stringify(rowTag)}).filter((r) => ha.visible(r) && r.shadowRoot && r.shadowRoot.textContent.includes(${JSON.stringify(rowText)}));
      const buttons = rows.map((r) => r.shadowRoot.querySelector('ha-dropdown[slot="end"] > ha-icon-button')).filter(Boolean);
      if (buttons.length === 1) buttons[0].setAttribute('data-attest-press', ${JSON.stringify(mark)});
      return { found: buttons.length };
    }`,
    `Find the menu of "${rowText}"`,
  );
  if (found !== 1) throw new Error(`Expected one "${rowText}" row with a menu, found ${found}`);
  await press(ctx, target(`[data-attest-press="${mark}"]`), `Open the menu of "${rowText}"`);
  await press(ctx, target(`ha-dropdown-item[value="${item}"]`), label);
}

async function confirmDelete(ctx: VerbContext, what: string): Promise<void> {
  const button = target('ha-button', { text: 'Delete', within: 'dialog-box' });
  await waitFor(ctx, button, `Wait for "Delete ${what}?"`);
  await press(ctx, button, `Confirm deleting ${what}`);
}

/** Press the flow dialog's primary action (Submit, Next, Finish) by its label. */
async function flowAction(ctx: VerbContext, label: string): Promise<void> {
  const button = target('ha-button[slot="primaryAction"]', { text: label, within: FLOW });
  await waitFor(ctx, button, `Wait for "${label}"`);
  await press(ctx, button, `Press ${label}`);
}

/**
 * What the open flow dialog shows: which kind of step (the step component HA
 * draws: step-flow-form, -abort, -create-entry, ...), its fields, its text.
 * The footer can draw before the form, so the kind is what tells a form from
 * an answer.
 */
const FLOW_STEP = `(ha) => {
  const dialog = ha.deepAll('${FLOW}')[0];
  const kinds = ['form', 'abort', 'create-entry', 'menu', 'progress', 'loading', 'external'];
  const kind = dialog ? kinds.find((k) => ha.deepAll('step-flow-' + k, dialog).some(ha.visible)) || null : null;
  const inputs = dialog ? ha.deepAll('input[name]', dialog).filter(ha.visible).map((i) => i.getAttribute('name')) : [];
  const text = dialog ? ha.deepAll('ha-markdown, p', dialog).filter(ha.visible).map((el) => ha.text(el) || (el.shadowRoot ? el.shadowRoot.textContent : '')).join(' ').replace(/\\s+/g, ' ').trim() : '';
  const actions = dialog ? ha.deepAll('ha-button[slot="primaryAction"]', dialog).filter(ha.visible).map(ha.text) : [];
  return { open: !!dialog && actions.length > 0, kind, inputs, text, actions, form: kind === 'form' };
}`;

interface FlowStep extends JsonObject {
  open: boolean;
  kind: string | null;
  inputs: string[];
  text: string;
  actions: string[];
  form: boolean;
}

async function flowStep(ctx: VerbContext, label: string, condition = '(s) => s.open'): Promise<FlowStep> {
  const seen = await until<FlowStep & { done: boolean }>(ctx, `(ha) => { const s = (${FLOW_STEP})(ha); return { ...s, done: (${condition})(s) }; }`, label, 15_000);
  return seen.data ?? { open: false, kind: null, inputs: [], text: '', actions: [], form: false };
}

/** Pick an option in a select of the open flow, by the label of the select and the option's text. */
async function chooseInFlow(ctx: VerbContext, selectLabel: string, option: string): Promise<void> {
  await press(ctx, target('ha-select', { textIncludes: selectLabel, within: FLOW }), `Open "${selectLabel}"`);
  const item = target('ha-dropdown-item', { text: option, within: FLOW });
  await waitFor(ctx, item, `Wait for "${option}"`);
  await press(ctx, item, `Choose "${option}"`);
}

async function addIntegration(ctx: VerbContext, broker: string): Promise<{ created: boolean; alreadyConfigured: boolean; text: string }> {
  await openPage(ctx, '/config/integrations/dashboard', 'Open Settings > Devices & services');
  await press(ctx, target('ha-button, ha-fab', { textIncludes: 'Add integration', within: 'ha-config-integrations-dashboard' }), 'Press Add integration');
  const search = target('input', { within: 'dialog-add-integration' });
  await waitFor(ctx, search, 'Wait for the list of integrations');
  await type(ctx, search, 'MQTT', 'Search for MQTT');
  await press(ctx, target('ha-integration-list-item', { text: 'MQTT', within: 'dialog-add-integration' }), 'Choose MQTT');
  // MQTT groups several integrations; the broker connection is the one named MQTT.
  const exact = target('ha-integration-list-item', { text: 'MQTT', within: 'ha-domain-integrations' });
  if (await appears(ctx, exact, 'Look for the MQTT broker integration', 5_000)) await press(ctx, exact, 'Choose MQTT (the broker connection)');
  const step = await flowStep(ctx, 'Wait for the broker settings, or an answer', '(s) => s.open && (s.inputs.includes("broker") || s.kind === "abort")');
  if (step.kind === 'abort') {
    // Home Assistant allows one MQTT connection; it says so instead of asking.
    await capture(ctx, 'MQTT is already set up');
    await flowAction(ctx, step.actions[0] ?? 'Close');
    return { created: false, alreadyConfigured: /already|single/i.test(step.text), text: step.text };
  }
  await type(ctx, target('input[name="broker"]', { within: FLOW }), broker, `Enter the broker "${broker}"`);
  await flowAction(ctx, 'Submit');
  const done = await flowStep(ctx, 'Wait for the answer', '(s) => s.open && (s.kind === "abort" || s.kind === "create-entry")');
  await capture(ctx, 'MQTT set up');
  if (done.actions.length) await flowAction(ctx, done.actions[0]);
  return { created: /Created configuration/i.test(done.text), alreadyConfigured: false, text: done.text };
}

// --- The MQTT page -----------------------------------------------------------

const STATUS = `(ha) => {
  const panel = ha.deepAll('${PANEL}')[0];
  const card = panel ? ha.deepAll('ha-card.network-status', panel)[0] : null;
  const text = card ? ha.text(card) : '';
  const empty = panel ? ha.deepAll('ha-empty-state', panel).some(ha.visible) : false;
  return { done: !!card || empty, online: /^Online/.test(text), offline: /^Offline/.test(text), configured: !!card, status: text.split('\\n')[0] || null };
}`;

async function openMqttPage(ctx: VerbContext): Promise<void> {
  const here = await read<{ path: string }>(ctx, '() => ({ path: location.pathname })', 'Note the page');
  if (here.path !== MQTT_PAGE) await openPage(ctx, MQTT_PAGE, 'Open the MQTT page');
}

async function status(ctx: VerbContext, wantOnline: boolean): Promise<{ configured: boolean; online: boolean; status: string | null }> {
  // HA reconnects to the broker on its own after a reload or restart; give it
  // the time a reconnect takes, then report what the page says.
  const seen = await until<{ configured: boolean; online: boolean; status: string | null }>(
    ctx,
    `(ha) => { const s = (${STATUS})(ha); return { ...s, done: s.done && (${wantOnline} ? s.online : true) }; }`,
    'Read the broker status',
    30_000,
  );
  await capture(ctx, 'The MQTT broker status');
  return { configured: seen.data?.configured === true, online: seen.data?.online === true, status: seen.data?.status ?? null };
}

/** Publish one message from the MQTT page's publish card. */
async function publish(ctx: VerbContext, topic: string, payload: string, retain: boolean): Promise<void> {
  await openMqttPage(ctx);
  const fields = '.panel-dev-mqtt-fields';
  const topicBox = target('input[type="text"]', { within: fields });
  await waitFor(ctx, topicBox, 'Wait for the publish card');
  await type(ctx, topicBox, topic, `Topic "${topic}"`);
  await paste(ctx, target('.cm-content', { within: PANEL }), payload, 'Type the payload');
  const retained = await read<{ on: boolean }>(ctx, `(ha) => { const s = ha.deepAll('ha-switch', ha.deepAll('${fields}')[0]).find(ha.visible); return { on: !!s && s.checked === true }; }`, 'Read Retain');
  if (retained.on !== retain) await press(ctx, target('ha-switch', { textIncludes: 'Retain', within: fields }), `Turn Retain ${retain ? 'on' : 'off'}`);
  await press(ctx, target('ha-button', { text: 'Publish', within: PANEL }), `Publish to "${topic}"`);
}

/** The messages the listen card shows, newest first: topic and payload. */
const MESSAGES = `(ha) => {
  const card = ha.deepAll('${LISTEN}')[0];
  const events = card ? ha.deepAll('.event', card).filter(ha.visible) : [];
  const messages = events.map((ev) => {
    const head = ha.text(ev).split('\\n')[0] || '';
    const match = /received on (.+) at /.exec(head);
    const block = ha.deepAll('code', ev)[0] || ha.deepAll('pre', ev)[0];
    const code = block ? block.textContent.trim() : '';
    return { topic: match ? match[1] : null, payload: code };
  });
  const listening = card ? ha.deepAll('ha-button', card).some((b) => ha.visible(b) && ha.text(b) === 'Stop listening') : false;
  return { messages, listening };
}`;

interface Messages extends JsonObject {
  messages: { topic: string | null; payload: string }[];
  listening: boolean;
}

/** MQTT page > Connection, with its "Other settings" section open. */
async function openConnection(ctx: VerbContext): Promise<void> {
  await openPage(ctx, MQTT_PAGE, 'Open the MQTT page');
  await press(ctx, target('ha-list-item-button', { textIncludes: 'Connection', within: PANEL }), 'Open Connection');
  await flowStep(ctx, 'Wait for the broker settings', '(s) => s.inputs.includes("broker")');
  await press(ctx, target('ha-expansion-panel', { textIncludes: 'Other settings', within: FLOW }), 'Open "Other settings"');
  await waitFor(ctx, target('input[name="client_id"]', { within: FLOW }), 'Wait for the client ID');
}

// --- Devices -----------------------------------------------------------------

/** Settings > Devices, searched for the name: the rows the table shows. */
async function devicesNamed(ctx: VerbContext, device: string): Promise<string[]> {
  await openPage(ctx, '/config/devices/dashboard', 'Open Settings > Devices');
  const search = target('input', { within: 'ha-input-search' });
  await waitFor(ctx, search, 'Wait for the devices list');
  await type(ctx, search, device, `Search the devices for "${device}"`);
  const seen = await until<{ rows: string[] }>(
    ctx,
    `(ha) => { const rows = ha.deepAll('.mdc-data-table__row').filter(ha.visible).map((r) => ha.text(r).replace(/\\s+/g, ' ')); return { done: rows.some((r) => r.includes(${JSON.stringify(device)})), rows }; }`,
    `Look for "${device}"`,
    15_000,
  );
  await capture(ctx, `Devices named "${device}"`);
  return seen.data?.rows ?? [];
}

/** Open the device's page from the devices list and read the names of its entities. */
async function entitiesOf(ctx: VerbContext, device: string): Promise<{ opened: boolean; text: string }> {
  const rows = await devicesNamed(ctx, device);
  if (!rows.some((row) => row.includes(device))) return { opened: false, text: '' };
  await press(ctx, target('.mdc-data-table__row', { textIncludes: device }), `Open "${device}"`);
  const opened = await waitForPath(ctx, '/config/devices/device/[^/]+$', `Wait for the page of "${device}"`, 10_000);
  const seen = await until<{ text: string }>(
    ctx,
    `(ha) => { const cards = ha.deepAll('ha-device-entities-card').filter(ha.visible); const rows = cards.flatMap((c) => ha.deepAll('hui-generic-entity-row', c)).filter(ha.visible); const text = rows.map((r) => r.shadowRoot ? r.shadowRoot.textContent : '').join(' | ').replace(/\\s+/g, ' '); return { done: rows.length > 0, text }; }`,
    `Read the entities of "${device}"`,
    15_000,
  );
  await capture(ctx, `The entities of "${device}"`);
  return { opened, text: seen.data?.text ?? '' };
}

export const verbs = {
  // Settings > Devices & services > MQTT: delete the broker connection if one
  // exists (its devices go with it), so the connect journey starts clean.
  async brokerAbsent(ctx: VerbContext) {
    await openPage(ctx, INTEGRATION_PAGE, 'Open the MQTT integration');
    let rows = await integrationRows(ctx, 'Read the MQTT connections');
    for (const entry of rows.entries) {
      const title = entry.split(' ')[0];
      await rowMenu(ctx, 'ha-config-entry-row', title, 'delete', `Delete the MQTT connection "${title}"`);
      await confirmDelete(ctx, `the MQTT connection "${title}"`);
    }
    const gone = await until(ctx, `(ha) => { const s = (${INTEGRATION_ROWS})(ha); return { done: s.entries.length === 0 }; }`, 'Wait for the connection to be gone', 15_000);
    rows = await integrationRows(ctx, 'Read the MQTT connections');
    await capture(ctx, 'No MQTT connection');
    return { absent: gone.satisfied && rows.entries.length === 0 };
  },

  async connect(ctx: VerbContext, body?: { broker?: string }) {
    const { broker } = need('connect', body, 'broker');
    const result = await addIntegration(ctx, broker);
    return { broker, ...result };
  },

  // Connected already, or connect now. Concurrent scenarios may race to set
  // MQTT up; Home Assistant allows one connection, so "already configured" is
  // a fine answer as long as the page then reports the broker online.
  async ensureConnected(ctx: VerbContext, body?: { broker?: string }) {
    const { broker } = need('ensureConnected', body, 'broker');
    await openPage(ctx, MQTT_PAGE, 'Open the MQTT page');
    let seen = await status(ctx, false);
    if (!seen.configured) {
      await addIntegration(ctx, broker);
      await openPage(ctx, MQTT_PAGE, 'Open the MQTT page');
    }
    seen = await status(ctx, true);
    return { configured: seen.configured, online: seen.online };
  },

  async listedAmongIntegrations(ctx: VerbContext) {
    await openPage(ctx, '/config/integrations/dashboard', 'Open Settings > Devices & services');
    const listed = await appears(ctx, target('ha-integration-card', { text: 'MQTT' }), 'Look for MQTT among the integrations', 10_000);
    await capture(ctx, 'The integrations');
    return { listed };
  },

  // The status at the top of the MQTT page. `fresh` opens it anew.
  async brokerStatus(ctx: VerbContext, body?: { fresh?: boolean }) {
    if (body?.fresh) await openPage(ctx, MQTT_PAGE, 'Open the MQTT page');
    else await openMqttPage(ctx);
    const seen = await status(ctx, true);
    return { online: seen.online, status: seen.status };
  },

  // Settings > Connectivity, then MQTT, the way a person finds it.
  async openFromConnectivity(ctx: VerbContext) {
    await openPage(ctx, '/config/connectivity', 'Open Settings > Connectivity');
    // Each network is a row whose headline is its name over a description.
    const entry = target('ha-list-item-button', { textIncludes: 'MQTT', within: 'partial-panel-resolver' });
    await waitFor(ctx, entry, 'Wait for MQTT under Connectivity');
    await press(ctx, entry, 'Open MQTT');
    const arrived = await waitForPath(ctx, `${MQTT_PAGE}$`, 'Wait for the MQTT page', 10_000);
    await waitFor(ctx, target('ha-card', { within: PANEL }), 'Wait for the MQTT page to draw');
    return { arrived };
  },

  // MQTT page > Connection: the broker settings, "Other settings" opened, the
  // client ID (the name Home Assistant gives itself at the broker) typed, Submit.
  async reconfigureClientId(ctx: VerbContext, body?: { clientId?: string }) {
    const { clientId } = need('reconfigureClientId', body, 'clientId');
    await openConnection(ctx);
    await type(ctx, target('input[name="client_id"]', { within: FLOW }), clientId, `Client ID "${clientId}"`);
    await flowAction(ctx, 'Submit');
    const done = await flowStep(ctx, 'Wait for the answer', '(s) => s.open && (s.kind === "abort" || s.kind === "create-entry")');
    await capture(ctx, 'Connection saved');
    if (done.actions.length) await flowAction(ctx, done.actions[0]);
    return { clientId, saved: /success/i.test(done.text), text: done.text };
  },

  // Opens Connection to read the client ID, then closes it without changing anything.
  async clientIdShown(ctx: VerbContext, body?: { clientId?: string }) {
    const { clientId } = need('clientIdShown', body, 'clientId');
    await openConnection(ctx);
    const shown = await read<{ value: string | null }>(ctx, `(ha) => { const input = ha.deepAll('input[name="client_id"]', ha.deepAll('${FLOW}')[0]).find(ha.visible); return { value: input ? input.value : null }; }`, 'Read the client ID');
    await capture(ctx, 'The broker settings');
    await press(ctx, target('ha-icon-button[slot="headerNavigationIcon"]', { within: FLOW }), 'Close without changing anything');
    return { clientId, shown: shown.value === clientId, value: shown.value };
  },

  // A device announcing itself the MQTT discovery way: one retained config
  // message per entity, under one device. Earlier announcements of this device
  // are withdrawn first (empty retained config), so what the lists show next
  // is this announcement.
  async announce(ctx: VerbContext, body?: { device?: string; switchName?: string; sensorName?: string }) {
    const { device, switchName, sensorName } = need('announce', body, 'device', 'switchName', 'sensorName');
    const node = slug(device);
    const entities = [
      { platform: 'switch', name: switchName, extra: { command_topic: `${node}/${slug(switchName)}/set`, state_topic: `${node}/${slug(switchName)}/state` } },
      { platform: 'sensor', name: sensorName, extra: { state_topic: `${node}/${slug(sensorName)}/state`, device_class: 'temperature', unit_of_measurement: '°C' } },
    ];
    const configTopic = (e: (typeof entities)[number]) => `${DISCOVERY_PREFIX}/${e.platform}/${node}/${slug(e.name)}/config`;
    for (const entity of entities) await publish(ctx, configTopic(entity), '', true);
    const withdrawn = await observe(ctx, '/api/states', `(states) => ({ done: !states.some((s) => (s.attributes.friendly_name || '').startsWith(${JSON.stringify(device)})) })`, `Wait for the old "${device}" to be gone`, 15_000);
    for (const entity of entities) {
      const payload = { name: entity.name, unique_id: `${node}_${slug(entity.name)}`, ...entity.extra, device: { identifiers: [node], name: device } };
      await publish(ctx, configTopic(entity), JSON.stringify(payload), true);
    }
    ctx.state.set('mqttDevice', JSON.stringify({ device, node, switchName, sensorName }));
    const appeared = await observe(ctx, '/api/states', `(states) => ({ done: ${JSON.stringify(entities.map((e) => `${device} ${e.name}`))}.every((n) => states.some((s) => s.attributes.friendly_name === n)) })`, `Wait for "${device}" to appear`, 15_000);
    return { device, withdrawn: withdrawn.satisfied, appeared: appeared.satisfied };
  },

  // A device that knows which room it is in announces one sensor, suggesting
  // its area (MQTT discovery's suggested_area): Home Assistant puts the device
  // in that area, creating it if needed, before it names the entity. An
  // earlier announcement of the device is withdrawn first, which also removes
  // its entity from the registry, so the entity ID is made afresh.
  async announceInArea(ctx: VerbContext, body?: { device?: string; area?: string; sensorName?: string }) {
    const { device, area, sensorName } = need('announceInArea', body, 'device', 'area', 'sensorName');
    const node = slug(device);
    const topic = `${DISCOVERY_PREFIX}/sensor/${node}/${slug(sensorName)}/config`;
    const friendly = `${device} ${sensorName}`;
    await publish(ctx, topic, '', true);
    const withdrawn = await observe(ctx, '/api/states', `(states) => ({ done: !states.some((s) => s.attributes.friendly_name === ${JSON.stringify(friendly)}) })`, `Wait for the old "${device}" to be gone`, 15_000);
    const payload = { name: sensorName, unique_id: `${node}_${slug(sensorName)}`, state_topic: `${node}/${slug(sensorName)}/state`, device: { identifiers: [node], name: device, suggested_area: area } };
    await publish(ctx, topic, JSON.stringify(payload), true);
    const appeared = await observe(ctx, '/api/states', `(states) => ({ done: states.some((s) => s.attributes.friendly_name === ${JSON.stringify(friendly)}) })`, `Wait for "${friendly}" to appear`, 15_000);
    return { device, withdrawn: withdrawn.satisfied, appeared: appeared.satisfied };
  },

  // The announced device reporting its states on its own state topics.
  async reportStates(ctx: VerbContext, body?: { switchName?: string; switchState?: string; sensorName?: string; sensorValue?: string }) {
    const { switchName, switchState, sensorName, sensorValue } = need('reportStates', body, 'switchName', 'switchState', 'sensorName', 'sensorValue');
    const announced = JSON.parse(remembered(ctx, 'mqttDevice', 'announced MQTT device')) as { node: string };
    await publish(ctx, `${announced.node}/${slug(switchName)}/state`, switchState, false);
    await publish(ctx, `${announced.node}/${slug(sensorName)}/state`, sensorValue, false);
    return { published: true };
  },

  async deviceListed(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('deviceListed', body, 'device');
    const rows = await devicesNamed(ctx, device);
    return { device, listed: rows.filter((row) => row.startsWith(device)).length === 1, rows };
  },

  async entitiesOnDevice(ctx: VerbContext, body?: { device?: string; first?: string; second?: string }) {
    const { device, first, second } = need('entitiesOnDevice', body, 'device', 'first', 'second');
    const seen = await entitiesOf(ctx, device);
    return { device, opened: seen.opened, firstShown: seen.text.includes(first), secondShown: seen.text.includes(second) };
  },

  // The device's page after a restart lists the entities it announced.
  async bothEntitiesKept(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('bothEntitiesKept', body, 'device');
    const announced = JSON.parse(remembered(ctx, 'mqttDevice', 'announced MQTT device')) as { switchName: string; sensorName: string };
    const seen = await entitiesOf(ctx, device);
    return { device, opened: seen.opened, both: seen.text.includes(announced.switchName) && seen.text.includes(announced.sensorName) };
  },

  // Settings > Devices & services > MQTT > "Add MQTT device": a device with
  // one switch, its name left empty so the switch is the device's main feature.
  // Notes whether any step asked for the broker again.
  async addManualDevice(ctx: VerbContext, body?: { device?: string; topic?: string }) {
    const { device, topic } = need('addManualDevice', body, 'device', 'topic');
    await openPage(ctx, INTEGRATION_PAGE, 'Open the MQTT integration');
    // An earlier run's device of the same name, removed so the lists and the
    // device's state checked next can only be this run's.
    let rows = await integrationRows(ctx, 'Read the MQTT devices');
    for (const leftover of rows.subEntries.filter((row) => row.startsWith(device))) {
      await rowMenu(ctx, 'ha-config-sub-entry-row', device, 'delete', `Delete an earlier "${device}"`);
      await confirmDelete(ctx, `"${device}"`);
      await until(ctx, `(ha) => { const s = (${INTEGRATION_ROWS})(ha); return { done: s.subEntries.length < ${rows.subEntries.length} }; }`, `Wait for the earlier "${leftover.slice(0, 20)}" to go`, 10_000);
      rows = await integrationRows(ctx, 'Read the MQTT devices');
    }
    const askedFor: string[] = [];
    const note = (step: FlowStep) => askedFor.push(...step.inputs.filter((name) => ['broker', 'port', 'username', 'password'].includes(name)));
    await press(ctx, target('ha-button', { text: 'Add MQTT device', within: 'ha-config-integration-page' }), 'Press Add MQTT device');
    note(await flowStep(ctx, 'Wait for the device details', '(s) => s.inputs.includes("name")'));
    await type(ctx, target('input[name="name"]', { within: FLOW }), device, `Name the device "${device}"`);
    await flowAction(ctx, 'Next');
    note(await flowStep(ctx, 'Wait for the entity settings', '(s) => s.text.includes("basic entity settings")'));
    await chooseInFlow(ctx, 'Type of entity', 'Switch');
    await flowAction(ctx, 'Next');
    note(await flowStep(ctx, 'Wait for the switch details', '(s) => s.text.includes("specific details for switch")'));
    await flowAction(ctx, 'Next');
    note(await flowStep(ctx, 'Wait for the MQTT topics', '(s) => s.inputs.includes("command_topic")'));
    const command = topic.endsWith('/state') ? `${topic.slice(0, -'/state'.length)}/set` : `${topic}/set`;
    await type(ctx, target('input[name="command_topic"]', { within: FLOW }), command, `Command topic "${command}"`);
    await type(ctx, target('input[name="state_topic"]', { within: FLOW }), topic, `State topic "${topic}"`);
    await flowAction(ctx, 'Next');
    const done = await flowStep(ctx, 'Wait for the answer', '(s) => s.open && (s.kind === "abort" || s.kind === "create-entry")');
    note(done);
    await capture(ctx, `"${device}" set up`);
    if (done.actions.length) await flowAction(ctx, done.actions[0]);
    ctx.state.set('mqttAskedForBroker', askedFor.length ? 'yes' : 'no');
    return { device, created: /successfully|Created configuration/i.test(done.text), askedForBroker: askedFor.length > 0 };
  },

  async brokerNotAskedAgain(ctx: VerbContext) {
    return { notAsked: remembered(ctx, 'mqttAskedForBroker', 'MQTT device setup') === 'no' };
  },

  async deviceUnderIntegration(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('deviceUnderIntegration', body, 'device');
    await openPage(ctx, INTEGRATION_PAGE, 'Open the MQTT integration');
    const seen = await until<IntegrationRows>(ctx, `(ha) => { const s = (${INTEGRATION_ROWS})(ha); return { ...s, done: s.devices.some((d) => d.startsWith(${JSON.stringify(device)})) }; }`, `Look for "${device}"`, 10_000);
    await capture(ctx, 'The MQTT integration');
    return { device, listed: seen.satisfied };
  },

  async publish(ctx: VerbContext, body?: { topic?: string; payload?: string }) {
    const { topic, payload } = need('publish', body, 'topic', 'payload');
    await publish(ctx, topic, payload, false);
    return { topic, published: true };
  },

  async listen(ctx: VerbContext, body?: { topic?: string }) {
    const { topic } = need('listen', body, 'topic');
    await openMqttPage(ctx);
    await type(ctx, target('input[type="text"]', { within: LISTEN }), topic, `Topic to listen to "${topic}"`);
    // The card takes the topic when the field loses focus, and only then
    // enables Start listening; a person clicks out of the field first.
    await press(ctx, target('.card-header', { within: LISTEN }), 'Click out of the topic field');
    await press(ctx, target('ha-button', { text: 'Start listening', within: LISTEN }), 'Start listening');
    const seen = await until<Messages>(ctx, `(ha) => { const m = (${MESSAGES})(ha); return { ...m, done: m.listening }; }`, 'Wait until listening', 10_000);
    return { topic, listening: seen.satisfied };
  },

  async stopListening(ctx: VerbContext) {
    await press(ctx, target('ha-button', { text: 'Stop listening', within: LISTEN }), 'Stop listening');
    const seen = await until<Messages>(ctx, `(ha) => { const m = (${MESSAGES})(ha); return { ...m, done: !m.listening }; }`, 'Wait until no longer listening', 10_000);
    return { stopped: seen.satisfied };
  },

  async messageShown(ctx: VerbContext, body?: { topic?: string; payload?: string }) {
    const { topic, payload } = need('messageShown', body, 'topic', 'payload');
    const seen = await until<Messages>(
      ctx,
      `(ha) => { const m = (${MESSAGES})(ha); return { ...m, done: m.messages.some((x) => x.topic === ${JSON.stringify(topic)} && x.payload === ${JSON.stringify(payload)}) }; }`,
      `Wait for "${payload}" on "${topic}"`,
      10_000,
    );
    await capture(ctx, 'Messages received');
    return { topic, payload, shown: seen.satisfied, messages: seen.data?.messages ?? [] };
  },

  // Watches the listen card for a while: the message must never show up.
  // Five seconds is many round trips through a local broker, which delivers in
  // milliseconds; a message that arrived would show well within it.
  async messageNeverShown(ctx: VerbContext, body?: { payload?: string }) {
    const { payload } = need('messageNeverShown', body, 'payload');
    const watch = await until<Messages>(
      ctx,
      `(ha) => { const m = (${MESSAGES})(ha); return { ...m, done: false, seen: m.messages.some((x) => x.payload === ${JSON.stringify(payload)}) }; }`,
      `Watch the page for "${payload}"`,
      5_000,
      ['seen'],
    );
    await capture(ctx, 'Messages after the listening stopped');
    return { payload, neverShown: watch.ever.seen !== true, messages: watch.data?.messages ?? [] };
  },
};

export const verbsMeta = {
  brokerAbsent: { title: 'Remove any MQTT connection' },
  connect: { title: 'Connect Home Assistant to the MQTT broker' },
  ensureConnected: { title: 'Make sure Home Assistant is connected to the MQTT broker' },
  listedAmongIntegrations: { title: 'Look for MQTT among the integrations' },
  brokerStatus: { title: 'Read the MQTT broker status' },
  openFromConnectivity: { title: 'Open the MQTT page from Connectivity' },
  reconfigureClientId: { title: "Change the MQTT connection's client ID" },
  clientIdShown: { title: "Read the MQTT connection's client ID" },
  announce: { title: 'A device announces itself over MQTT' },
  reportStates: { title: 'The device reports its states over MQTT' },
  announceInArea: { title: 'A device in an area announces itself over MQTT' },
  deviceListed: { title: 'Look for the device in the devices list' },
  entitiesOnDevice: { title: "Read the device's entities" },
  bothEntitiesKept: { title: "Read the device's entities after the restart" },
  addManualDevice: { title: 'Add an MQTT device by hand' },
  brokerNotAskedAgain: { title: 'Check the broker was not asked for again' },
  deviceUnderIntegration: { title: 'Look for the device under MQTT' },
  publish: { title: 'Publish a message over MQTT' },
  listen: { title: 'Listen to an MQTT topic' },
  stopListening: { title: 'Stop listening' },
  messageShown: { title: 'Look for a received message' },
  messageNeverShown: { title: 'Check a message never showed' },
};

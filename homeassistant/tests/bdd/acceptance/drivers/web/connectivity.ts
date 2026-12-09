import { randomInt } from 'node:crypto';

import type { JsonObject, VerbContext } from '@sageox/attest';

import type { HaUiAction } from '../../../executors/ha-ui.js';
import { capture, goto, observe, origin, press, read, target, type, until, waitFor, waitForPath } from './home.js';
import { appears, need } from './settings-home.js';

// Settings > Connectivity, and the networks behind it: Zigbee (ZHA), Z-Wave
// and Thread. The radios are mocks beside Home Assistant (ha/sidecars/README.md):
//
//   Zigbee  an emulated Z-Stack coordinator HA joins at socket://zigbee:<port>
//   Z-Wave  a zwave-js mock controller and devices behind Z-Wave JS Server,
//           at ws://zwave:<port>
//
// Each `ready` instance has its own of each, named by the instance's host
// port, so a scenario only ever touches its own home's network. What a person
// does with the hardware itself (unplug a device, hold its button) goes
// through the mock-hardware page (ha/sidecars/mock_control.py).

const FLOW = 'dialog-data-entry-flow';
const ADD_INTEGRATION = 'dialog-add-integration';
const DEVICE_PAGE = 'ha-config-device-page';
const DEVICE_CARD = 'ha-device-info-card';

// The port the mock-hardware page listens on inside its own container
// (ha/compose.yaml mock-control). Its host address arrives as session env
// (attest.server.ts HA_URL_FRESH_PORT_8080), which only ha-ui can read.
const MOCK_PAGE_PORT = 8080;

interface Network {
  /** The integration that runs it, as Home Assistant's components list names it. */
  domain: string;
  /** What to type in Add integration, and the entry to choose. */
  search: string;
  integration: string;
  /** The network's own settings page. */
  path: RegExp;
}

const NETWORKS: Record<string, Network> = {
  Zigbee: { domain: 'zha', search: 'Zigbee', integration: 'Zigbee Home Automation', path: /^\/config\/zha\/dashboard/ },
  'Z-Wave': { domain: 'zwave_js', search: 'Z-Wave', integration: 'Z-Wave', path: /^\/config\/zwave_js\/dashboard/ },
  Thread: { domain: 'thread', search: 'Thread', integration: 'Thread', path: /^\/config\/thread/ },
};

function network(name: string): Network {
  const found = NETWORKS[name];
  if (!found) throw new Error(`No mock or setup known for the network "${name}" (known: ${Object.keys(NETWORKS).join(', ')})`);
  return found;
}

/** This scenario's Home Assistant instance, by its host port: the name of its mock home. */
export function homePort(ctx: VerbContext): number {
  return Number(new URL(origin(ctx)).port);
}

// --- The mock-hardware page ---------------------------------------------------

interface MockReply extends JsonObject {
  ok: boolean;
  body: JsonObject | null;
}

/**
 * Open a page of the mock-hardware site (e.g. `zwave/8382/quiet/Hall sensor`)
 * and read what the mock answered. The browser leaves Home Assistant for it;
 * the next HA step navigates back. Exported for voice-assistants.ts.
 */
export async function mockHardware(ctx: VerbContext, path: string, label: string): Promise<MockReply> {
  const action: HaUiAction = { executor: 'ha-ui', kind: 'origin', payload: { slot: 'fresh', port: MOCK_PAGE_PORT } };
  const outcome = await ctx.dispatch(action);
  const found = outcome.raw as { origin?: string; forwarded?: boolean } | undefined;
  // Not forwarded: the session has no address for the page (an instance
  // record from before it, or a project started without the mocks), and the
  // fallback address answers nothing.
  if (outcome.status !== 'completed' || !found?.origin || found.forwarded !== true) {
    throw new Error(`${label}: no address for the mock-hardware page in this session; run scripts/ha.sh up (it records the page's port)`);
  }
  // Segments may hold spaces ("Hall sensor"); a query string is already encoded by the caller.
  const [route, query] = path.split('?', 2);
  const page = `${new URL(found.origin).origin}/${route.split('/').map(encodeURIComponent).join('/')}${query ? `?${query}` : ''}`;
  await goto(ctx, page, label);
  const seen = await until<MockReply & { done: boolean }>(
    ctx,
    `() => {
      const el = document.querySelector('#result');
      let body = null;
      try { body = el ? JSON.parse(el.textContent) : null; } catch (error) { body = null; }
      return { done: !!el, ok: !!el && el.dataset.ok === 'true', body };
    }`,
    `${label}: read the mock's answer`,
    10_000,
  );
  return { ok: seen.data?.ok === true, body: seen.data?.body ?? null };
}

// --- Setting a network up -----------------------------------------------------

/** Whether Home Assistant has loaded an integration (its components list, read over REST). */
async function loaded(ctx: VerbContext, domain: string, timeoutMs = 1_000): Promise<boolean> {
  const seen = await observe<{ loaded: boolean }>(
    ctx,
    '/api/config',
    `(config) => { const loaded = (config.components || []).includes(${JSON.stringify(domain)}); return { done: loaded, loaded }; }`,
    `Is ${domain} set up?`,
    timeoutMs,
  );
  return seen.data?.loaded === true;
}

/**
 * What the open setup dialog shows: which kind of step HA draws (form, menu,
 * progress, create-entry, abort), its field names, and its words. The same
 * reading mqtt.ts makes, plus the menu's choices.
 */
const FLOW_STEP = `(ha) => {
  const dialog = ha.deepAll('${FLOW}')[0];
  const kinds = ['form', 'abort', 'create-entry', 'menu', 'progress', 'loading', 'external'];
  const kind = dialog ? kinds.find((k) => ha.deepAll('step-flow-' + k, dialog).some(ha.visible)) || null : null;
  const inputs = dialog ? ha.deepAll('input[name], ha-selector-serial_port', dialog).filter(ha.visible).map((i) => i.getAttribute('name') || i.localName) : [];
  const menuStep = dialog ? ha.deepAll('step-flow-menu', dialog)[0] : undefined;
  const menu = menuStep ? ha.deepAll('ha-list-item', menuStep).filter(ha.visible).map(ha.text) : [];
  const text = dialog ? ha.deepAll('ha-markdown, p, h2', dialog).filter(ha.visible).map((el) => ha.text(el) || (el.shadowRoot ? el.shadowRoot.textContent : '')).join(' ').replace(/\\s+/g, ' ').trim() : '';
  const actions = dialog ? ha.deepAll('ha-button[slot="primaryAction"]', dialog).filter(ha.visible).map(ha.text) : [];
  return { open: !!dialog, kind, inputs, menu, text, actions };
}`;

interface FlowStep extends JsonObject {
  open: boolean;
  kind: string | null;
  inputs: string[];
  menu: string[];
  text: string;
  actions: string[];
}

async function flowStep(ctx: VerbContext, label: string, condition: string, timeoutMs = 20_000): Promise<FlowStep> {
  const seen = await until<FlowStep & { done: boolean }>(ctx, `(ha) => { const s = (${FLOW_STEP})(ha); return { ...s, done: (${condition})(s) }; }`, label, timeoutMs);
  return seen.data ?? { open: false, kind: null, inputs: [], menu: [], text: '', actions: [] };
}

async function flowAction(ctx: VerbContext, label: string): Promise<void> {
  const button = target('ha-button[slot="primaryAction"]', { text: label, within: FLOW });
  await waitFor(ctx, button, `Wait for "${label}"`);
  await press(ctx, button, `Press ${label}`);
}

/** Settings > Devices & services > Add integration > search > choose. */
export async function startIntegration(ctx: VerbContext, search: string, integration: string, brand?: string): Promise<void> {
  await goto(ctx, '/config/integrations/dashboard', 'Open Settings > Devices & services');
  await press(ctx, target('ha-button', { textIncludes: 'Add integration', within: 'ha-config-integrations-dashboard' }), 'Press Add integration');
  const field = target('input', { within: ADD_INTEGRATION });
  await waitFor(ctx, field, 'Wait for the list of integrations');
  await type(ctx, field, search, `Search for ${search}`);
  // Some integrations are listed under their brand ("LG" holds LG Infrared).
  await press(ctx, target('ha-integration-list-item', { text: brand ?? integration, within: ADD_INTEGRATION }), `Choose ${brand ?? integration}`);
  // A brand with several integrations lists them; choose the one by name.
  const exact = target('ha-integration-list-item', { text: integration, within: 'ha-domain-integrations' });
  if (await appears(ctx, exact, `Look for ${integration} among the brand's integrations`, 3_000)) await press(ctx, exact, `Choose ${integration}`);
}

/**
 * The flow's success screen: press Finish (or Close on an abort), so no
 * dialog is left over. Returns what the screen said.
 */
async function finishFlow(ctx: VerbContext, what: string, timeoutMs = 30_000): Promise<FlowStep> {
  const done = await flowStep(ctx, `Wait for ${what} to be set up`, '(s) => s.kind === "create-entry" || s.kind === "abort"', timeoutMs);
  await capture(ctx, `${what}: ${done.kind === 'create-entry' ? 'set up' : 'not set up'}`);
  // "Finish", or "Skip and finish" when HA offers to put the new devices in
  // areas (it redraws once the devices load), or "Close" on an abort.
  const button = target('ha-button[slot="primaryAction"]', { textIncludes: done.kind === 'abort' ? 'Close' : 'inish', within: FLOW });
  await waitFor(ctx, button, `Wait for the ${done.kind === 'abort' ? 'Close' : 'Finish'} button`);
  await press(ctx, button, `Close the ${what} setup`);
  return done;
}

/** Z-Wave: the address of this home's Z-Wave JS Server. */
async function setUpZwave(ctx: VerbContext): Promise<FlowStep> {
  await startIntegration(ctx, NETWORKS['Z-Wave'].search, NETWORKS['Z-Wave'].integration);
  await flowStep(ctx, 'Wait for the Z-Wave JS Server address', '(s) => s.inputs.includes("url")');
  await type(ctx, target('input[name="url"]', { within: FLOW }), `ws://zwave:${homePort(ctx)}`, "Enter this home's Z-Wave JS Server address");
  await flowAction(ctx, 'Submit');
  return finishFlow(ctx, 'Z-Wave');
}

/**
 * Zigbee: the coordinator is a network radio, so its "serial port" is typed in
 * (Enter manually). HA then probes it for the radio type (about 45 s for the
 * emulator) and forms a new network.
 */
async function setUpZigbee(ctx: VerbContext): Promise<FlowStep> {
  await startIntegration(ctx, NETWORKS.Zigbee.search, NETWORKS.Zigbee.integration);
  await flowStep(ctx, 'Wait for the radio question', '(s) => s.inputs.includes("ha-selector-serial_port")');
  // Inputs sit inside ha-input's own shadow tree, so they are found by tag
  // within the component, not by a descendant chain across shadow roots.
  const typed = target('input', { within: 'ha-selector-serial_port' });
  if (!(await appears(ctx, typed, 'Is the address field already showing?', 1_000))) {
    await press(ctx, target('ha-generic-picker', { within: 'ha-selector-serial_port' }), 'Open the list of radios');
    await press(ctx, target('ha-combo-box-item', { textIncludes: 'Enter manually' }), 'Choose Enter manually');
    await waitFor(ctx, typed, 'Wait for the address field');
  }
  await type(ctx, typed, `socket://zigbee:${homePort(ctx)}`, "Enter this home's Zigbee coordinator address");
  await flowAction(ctx, 'Submit');
  // Detecting the radio type is the slow part: HA tries each type in turn.
  const strategy = await flowStep(ctx, 'Wait for the network setup choice', '(s) => s.kind === "menu" || s.kind === "abort" || s.kind === "create-entry"', 120_000);
  if (strategy.kind === 'menu') {
    // "Recommended installation": form a new network on the coordinator.
    await press(ctx, target('ha-list-item', { textIncludes: '(recommended)', within: 'step-flow-menu' }), 'Choose "Set up automatically (recommended)"');
  }
  return finishFlow(ctx, 'Zigbee', 90_000);
}

async function setUpThread(ctx: VerbContext): Promise<FlowStep> {
  await startIntegration(ctx, NETWORKS.Thread.search, NETWORKS.Thread.integration);
  return finishFlow(ctx, 'Thread');
}

/** Set a network up unless this instance already has it: `ready` keeps what an earlier scenario set up. */
async function ensureNetwork(ctx: VerbContext, name: string): Promise<{ network: string; alreadySetUp: boolean; setUp: boolean; text: string }> {
  const wanted = network(name);
  if (await loaded(ctx, wanted.domain)) return { network: name, alreadySetUp: true, setUp: true, text: '' };
  const step = name === 'Zigbee' ? await setUpZigbee(ctx) : name === 'Z-Wave' ? await setUpZwave(ctx) : await setUpThread(ctx);
  const setUp = await loaded(ctx, wanted.domain, 30_000);
  return { network: name, alreadySetUp: false, setUp, text: step.text };
}

// --- Z-Wave devices -------------------------------------------------------------

/** REST-side: the state HA reports for one entity id (null when HA has no such entity). */
function entityState(entityId: string, wanted: string | null): string {
  return `(states) => {
    const s = states.find((x) => x.entity_id === ${JSON.stringify(entityId)});
    const state = s ? s.state : null;
    return { done: ${wanted === null ? 'state !== null' : `state === ${JSON.stringify(wanted)}`}, state };
  }`;
}

/** Page-side: the device id of the device with this name, from the frontend's own registry. */
async function deviceId(ctx: VerbContext, name: string, timeoutMs = 15_000): Promise<string | null> {
  const seen = await until<{ id: string | null }>(
    ctx,
    `() => {
      const hass = document.querySelector('home-assistant')?.hass;
      const found = hass ? Object.values(hass.devices).filter((d) => (d.name_by_user || d.name) === ${JSON.stringify(name)}) : [];
      return { done: found.length === 1, id: found.length === 1 ? found[0].id : null, count: found.length };
    }`,
    `Find the device ${name}`,
    timeoutMs,
  );
  return seen.data?.id ?? null;
}

async function openDevicePage(ctx: VerbContext, name: string): Promise<string> {
  await goto(ctx, '/config/devices/dashboard', 'Open Settings > Devices');
  const id = await deviceId(ctx, name);
  if (!id) throw new Error(`No single device named "${name}" in Home Assistant`);
  await goto(ctx, `/config/devices/device/${id}`, `Open ${name}`);
  await waitFor(ctx, target('ha-card', { within: DEVICE_CARD }), `Wait for ${name}'s page`);
  return id;
}

/** One of the actions in the device card's menu (⋮): Re-interview, Remove, Manage access... */
async function deviceAction(ctx: VerbContext, label: string): Promise<void> {
  await press(ctx, target('ha-dropdown ha-icon-button[slot="trigger"]', { within: DEVICE_CARD }), 'Open the device menu');
  const item = target('ha-dropdown-item', { text: label, within: DEVICE_CARD });
  await waitFor(ctx, item, `Wait for "${label}" in the device menu`);
  await press(ctx, item, `Choose "${label}"`);
}

/**
 * Bring this home's Z-Wave network back to its first day (every device in
 * place, lock codes cleared) and wait until Home Assistant has caught up.
 * Resetting restarts the network's Z-Wave JS Server; HA reconnects by itself.
 */
async function freshZwaveHome(ctx: VerbContext): Promise<{ reset: boolean; setUp: boolean }> {
  const reset = await mockHardware(ctx, `zwave/${homePort(ctx)}/reset`, "Reset this home's Z-Wave network to its first day");
  await capture(ctx, 'The Z-Wave network is back to its first day');
  await goto(ctx, '/config/integrations/dashboard', 'Back to Home Assistant');
  const ensured = await ensureNetwork(ctx, 'Z-Wave');
  // After the reset, HA reconnects and finds every device again; the Hall
  // sensor's reading is the last thing a fresh interview reports.
  const back = await observe(ctx, '/api/states', entityState('sensor.hall_sensor_air_temperature', '21.5'), 'Wait for Home Assistant to see the Z-Wave devices again', 90_000);
  return { reset: reset.ok, setUp: ensured.setUp && back.satisfied };
}

// --- Verbs ------------------------------------------------------------------------

export const verbs = {
  async setUpNetworks(ctx: VerbContext, body?: { first?: string; second?: string; third?: string }) {
    const { first, second, third } = need('setUpNetworks', body, 'first', 'second', 'third');
    const results = [];
    for (const name of [first, second, third]) results.push(await ensureNetwork(ctx, name));
    return { networks: results.map((r) => r.network), allSetUp: results.every((r) => r.setUp), results };
  },

  async setUpNetwork(ctx: VerbContext, body?: { network?: string }) {
    const { network: name } = need('setUpNetwork', body, 'network');
    return ensureNetwork(ctx, name);
  },

  async openConnectivity(ctx: VerbContext) {
    await goto(ctx, '/config/connectivity', 'Open Settings > Connectivity');
    await waitFor(ctx, target('ha-list-item-button', { within: 'ha-config-connectivity' }), 'Wait for the networks');
    return { opened: true };
  },

  // The entries Connectivity lists, by their headline (each row also carries
  // a one-line description, e.g. "Zigbee" + "Low-power mesh network").
  async networkEntries(ctx: VerbContext, body?: { first?: string; second?: string; third?: string }) {
    const { first, second, third } = need('networkEntries', body, 'first', 'second', 'third');
    const wanted = [first, second, third];
    const seen = await until<{ entries: string[] }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-connectivity')[0];
        const rows = page ? ha.deepAll('ha-list-item-button', page).filter(ha.visible) : [];
        const entries = rows.map((row) => { const h = row.querySelector('[slot="headline"]'); return h ? ha.text(h) : ha.text(row).split('\\n')[0]; });
        return { done: ${JSON.stringify(wanted)}.every((w) => entries.includes(w)), entries };
      }`,
      'Read the networks Connectivity lists',
      10_000,
    );
    await capture(ctx, 'The networks in Connectivity');
    const entries = seen.data?.entries ?? [];
    return { entries, allListed: wanted.every((name) => entries.includes(name)) };
  },

  async openNetworkEntry(ctx: VerbContext, body?: { network?: string }) {
    const { network: name } = need('openNetworkEntry', body, 'network');
    await press(ctx, target('ha-list-item-button', { textIncludes: name, within: 'ha-config-connectivity' }), `Open ${name}`);
    const landed = await waitForPath(ctx, network(name).path.source.replace(/^\^/, ''), `Wait for ${name}'s settings`, 15_000);
    return { opened: landed };
  },

  async onNetworkSettings(ctx: VerbContext, body?: { network?: string }) {
    const { network: name } = need('onNetworkSettings', body, 'network');
    const wanted = network(name);
    const { path, title } = await read<{ path: string; title: string }>(
      ctx,
      `(ha) => { const header = ha.deepAll('hass-subpage, hass-tabs-subpage').filter(ha.visible).map((p) => p.header || '').find(Boolean) || ''; return { path: location.pathname, title: header }; }`,
      `Read the page ${name} opened`,
    );
    await capture(ctx, `${name}'s settings`);
    return { path, title, onIt: wanted.path.test(path) };
  },

  // --- Pairing (Zigbee) -----------------------------------------------------------

  // A new light waits in pairing mode on this home's mock Zigbee network: the
  // next time Home Assistant opens the network for new devices, it joins.
  async readyForNewDevices(ctx: VerbContext, body?: { network?: string }) {
    const { network: name } = need('readyForNewDevices', body, 'network');
    if (name !== 'Zigbee') throw new Error(`Only the mock Zigbee network has a device waiting to pair, not "${name}"`);
    const ensured = await ensureNetwork(ctx, name);
    const waiting = await mockHardware(ctx, `zigbee/${homePort(ctx)}/join`, 'Put a new light in pairing mode');
    await capture(ctx, 'A new light is in pairing mode');
    return { setUp: ensured.setUp, waiting: waiting.ok };
  },

  // Zigbee's own "Add device" page opens the network; the light that waits
  // joins, HA interviews it, and the person names it on its card.
  async pairDevice(ctx: VerbContext, body?: { network?: string; device?: string }) {
    const { network: name, device } = need('pairDevice', body, 'network', 'device');
    if (name !== 'Zigbee') throw new Error(`pairDevice knows Zigbee's Add device page, not "${name}"`);
    await goto(ctx, '/config/zha/dashboard', 'Open Zigbee');
    await press(ctx, target('ha-button', { text: 'Add device', within: 'zha-config-dashboard' }), 'Press Add device');
    const card = 'zha-device-pairing-status-card';
    const nameField = target('input', { within: 'zha-device-card' });
    await waitFor(ctx, nameField, 'Wait for the new device to join and finish its interview', 90_000);
    await type(ctx, nameField, device, `Name it "${device}"`);
    // The name is saved when the field loses focus, as when a person moves on.
    await press(ctx, target('h1', { within: card }), 'Move on from the name field');
    const named = await until<{ named: boolean }>(
      ctx,
      `() => {
        const hass = document.querySelector('home-assistant')?.hass;
        const named = !!hass && Object.values(hass.devices).some((d) => d.name_by_user === ${JSON.stringify(device)});
        return { done: named, named };
      }`,
      `Wait for "${device}" to be saved`,
      15_000,
    );
    await capture(ctx, `"${device}" has joined the Zigbee network`);
    return { device, paired: named.satisfied };
  },

  async deviceListed(ctx: VerbContext, body?: { device?: string; expect?: string }) {
    const { device } = need('deviceListed', body, 'device');
    const wantPresent = body?.expect !== 'absent';
    await goto(ctx, `/config/devices/dashboard?search=${encodeURIComponent(device)}`, `Search Devices for ${device}`);
    await waitFor(ctx, target('ha-data-table', { within: 'ha-config-devices-dashboard' }), 'Wait for the devices list', 20_000);
    const seen = await until<{ listed: boolean; rows: string[]; count: number | null }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-devices-dashboard')[0];
        const rows = page ? ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).map((r) => ha.text(r)) : [];
        const listed = rows.some((r) => r.split('\\n').map((s) => s.trim()).includes(${JSON.stringify(device)}));
        const input = ha.deepAll('input').find((i) => ha.visible(i) && /^Search \\d+ devices?$/.test(i.placeholder));
        const count = input ? Number(/\\d+/.exec(input.placeholder)[0]) : null;
        return { done: ${wantPresent ? 'listed' : '!listed && count !== null'}, listed, rows, count };
      }`,
      `Look for ${device} in the devices list`,
      wantPresent ? 30_000 : 15_000,
    );
    await capture(ctx, `The devices list, searched for ${device}`);
    const listed = seen.data?.listed === true;
    return { device, listed, absent: !listed && seen.data?.count !== null, rows: seen.data?.rows ?? [] };
  },

  // The device's page in the network's own device list: Zigbee's "Devices"
  // list is the devices dashboard filtered to the ZHA integration.
  async onNetworkPage(ctx: VerbContext, body?: { network?: string; device?: string }) {
    const { network: name, device } = need('onNetworkPage', body, 'network', 'device');
    const wanted = network(name);
    await goto(ctx, `/config/devices/dashboard?domain=${wanted.domain}`, `Open ${name}'s devices`);
    await waitFor(ctx, target('ha-data-table', { within: 'ha-config-devices-dashboard' }), `Wait for ${name}'s devices`, 20_000);
    const seen = await until<{ listed: boolean }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('ha-config-devices-dashboard')[0];
        const rows = page ? ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).map((r) => ha.text(r)) : [];
        const listed = rows.some((r) => r.split('\\n').map((s) => s.trim()).includes(${JSON.stringify(device)}));
        return { done: listed, listed };
      }`,
      `Look for ${device} among ${name}'s devices`,
      15_000,
    );
    await capture(ctx, `${name}'s devices`);
    return { device, listed: seen.data?.listed === true };
  },

  // --- Z-Wave: health and map -----------------------------------------------------

  async zwaveHome(ctx: VerbContext) {
    return freshZwaveHome(ctx);
  },

  async openMap(ctx: VerbContext, body?: { network?: string }) {
    const { network: name } = need('openMap', body, 'network');
    if (name !== 'Z-Wave') throw new Error(`openMap knows the Z-Wave map, not "${name}"`);
    await goto(ctx, '/config/zwave_js/dashboard', 'Open Z-Wave');
    await press(ctx, target('ha-button', { text: 'Show map', within: 'zwave_js-config-dashboard' }), 'Press Show map');
    await waitFor(ctx, target('ha-network-graph', { within: 'zwave_js-network-visualization' }), 'Wait for the map', 20_000);
    return { opened: true };
  },

  // The map as drawn: every device a node, every route a link from the
  // controller through its repeaters. Read from the chart's own data, which
  // is what the canvas paints.
  async mapLinks(ctx: VerbContext) {
    const seen = await until<{ nodes: { name: string; category: number }[]; links: { from: string; to: string; rssi: number }[] }>(
      ctx,
      `(ha) => {
        const graph = ha.deepAll('ha-network-graph')[0];
        const data = graph && graph.data;
        const nodes = data ? data.nodes.map((n) => ({ id: n.id, name: n.name, category: n.category })) : [];
        const byId = Object.fromEntries(nodes.map((n) => [n.id, n.name]));
        const links = data ? data.links.map((l) => ({ from: byId[l.source] || l.source, to: byId[l.target] || l.target, rssi: l.value })) : [];
        return { done: nodes.length > 1 && links.length > 0, nodes: nodes.map(({ name, category }) => ({ name, category })), links };
      }`,
      'Read the map',
      30_000,
    );
    await capture(ctx, 'How the Z-Wave devices connect');
    const nodes = seen.data?.nodes ?? [];
    const links = seen.data?.links ?? [];
    // A device reached through another one: a link that does not start at the controller.
    const viaRepeater = links.filter((l) => !/^Node 1$|controller/i.test(l.from)).map((l) => `${l.from} -> ${l.to}`);
    return { devices: nodes.length, links: links.length, connected: links.length >= 2, viaRepeater, meshShown: viaRepeater.length > 0 };
  },

  // Weak: a link the map draws thinnest (HA's own threshold, -75 dBm and
  // below). Lost: a device the map files as a dead node.
  async weakOrLost(ctx: VerbContext) {
    const seen = await until<{ weak: string[]; lost: string[]; legend: boolean }>(
      ctx,
      `(ha) => {
        const graph = ha.deepAll('ha-network-graph')[0];
        const data = graph && graph.data;
        if (!data) return { done: false, weak: [], lost: [], legend: false };
        const byId = Object.fromEntries(data.nodes.map((n) => [n.id, n.name]));
        const deadCategory = data.categories.findIndex((c) => /dead/i.test(c.name));
        const lost = data.nodes.filter((n) => n.category === deadCategory).map((n) => n.name);
        const weak = data.links.filter((l) => typeof l.value === 'number' && l.value <= -75).map((l) => byId[l.target] || l.target);
        return { done: true, weak, lost, legend: deadCategory >= 0 };
      }`,
      'Read which devices have a weak or lost connection',
      10_000,
    );
    await capture(ctx, 'Weak and lost connections on the map');
    const weak = seen.data?.weak ?? [];
    const lost = seen.data?.lost ?? [];
    return { weak, lost, someWeak: weak.length > 0, someLost: lost.length > 0 };
  },

  // --- Z-Wave: a misbehaving device -----------------------------------------------

  // The home starts fresh, then the device is unplugged (mock page), and the
  // controller's ping finds it silent: Home Assistant marks it dead.
  async stoppedReporting(ctx: VerbContext, body?: { device?: string; network?: string }) {
    const { device, network: name } = need('stoppedReporting', body, 'device', 'network');
    if (name !== 'Z-Wave') throw new Error(`stoppedReporting knows the Z-Wave mock, not "${name}"`);
    const home = await freshZwaveHome(ctx);
    const unplugged = await mockHardware(ctx, `zwave/${homePort(ctx)}/quiet/${device}`, `Unplug the ${device}`);
    await capture(ctx, `The ${device} has gone quiet`);
    await goto(ctx, '/config/devices/dashboard', 'Back to Home Assistant');
    const slug = device.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const dead = await observe(ctx, '/api/states', entityState(`sensor.${slug}_node_status`, 'dead'), `Wait for Home Assistant to see the ${device} as dead`, 30_000);
    return { device, freshHome: home.reset && home.setUp, unplugged: unplugged.ok, dead: dead.satisfied };
  },

  async reinterview(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('reinterview', body, 'device');
    await openDevicePage(ctx, device);
    await deviceAction(ctx, 'Re-interview');
    const dialog = 'dialog-zwave_js-reinterview-node';
    await press(ctx, target('ha-button', { text: 'Start re-interview', within: dialog }), 'Press Start re-interview');
    const done = await until<{ complete: boolean; failed: boolean }>(
      ctx,
      `(ha) => {
        const d = ha.deepAll('${dialog}')[0];
        const text = d ? (d.shadowRoot ? d.shadowRoot.textContent : '') : '';
        const said = text.includes('Device interview complete');
        // The progress ring reaching 100% is the interview finishing too: on
        // a loaded host the dialog sometimes stays on "being interviewed"
        // after the last stage (device alive again).
        const ring = d && d.shadowRoot ? d.shadowRoot.querySelector('ha-circular-progress, ha-progress-ring, .progress') : null;
        const full = /\\b100\\s*%/.test(text) || (!!ring && Number(ring.value) >= 1);
        const failed = text.includes('interview failed');
        return { done: said || full || failed, complete: (said || full) && !failed, said, failed, text: text.replace(/\\s+/g, ' ').trim().slice(0, 300) };
      }`,
      'Wait for the interview to finish',
      // A mock device answers at once; the time is the driver's interview
      // queue on a host other scenarios are loading too.
      180_000,
    );
    await capture(ctx, 'The re-interview finished');
    await press(ctx, target('ha-button', { textIncludes: 'Close', within: dialog }), 'Close the dialog').catch(() => undefined);
    return { device, complete: done.data?.complete === true, failed: done.data?.failed === true, said: (done.data as { text?: string } | null)?.text ?? '' };
  },

  // Reports again: the device is alive and its reading is back.
  async reportsAgain(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('reportsAgain', body, 'device');
    const slug = device.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const alive = await observe(ctx, '/api/states', entityState(`sensor.${slug}_node_status`, 'alive'), `Is the ${device} alive?`, 30_000);
    const reading = await observe<{ state: string | null }>(
      ctx,
      '/api/states',
      `(states) => {
        const s = states.find((x) => x.entity_id.startsWith('sensor.${slug}_') && x.attributes && x.attributes.device_class === 'temperature');
        const state = s ? s.state : null;
        return { done: state !== null && !Number.isNaN(Number(state)), state };
      }`,
      `Read the ${device}'s temperature`,
      30_000,
    );
    return { device, alive: alive.satisfied, reading: reading.data?.state ?? null, reports: alive.satisfied && reading.satisfied };
  },

  // Configure > the device's own settings: change the reporting interval to
  // a new value each run; HA saves a parameter as soon as it is changed.
  async reconfigure(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('reconfigure', body, 'device');
    await openDevicePage(ctx, device);
    await press(ctx, target('ha-button', { text: 'Configure', within: DEVICE_CARD }), 'Press Configure');
    // The page draws one row per parameter; mark the reporting interval's
    // field so it is the one typed into (marking changes nothing a person sees).
    await waitFor(ctx, target('ha-settings-row', { within: 'zwave_js-node-config' }), `Wait for the ${device}'s settings`, 20_000);
    const marked = await until<{ marked: boolean }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('zwave_js-node-config')[0];
        const row = page ? ha.deepAll('ha-settings-row', page).find((r) => ha.text(r).includes('Temperature reporting interval')) : undefined;
        const input = row ? ha.deepAll('input', row).find(ha.visible) : undefined;
        if (input) input.setAttribute('data-attest-field', 'reporting-interval');
        return { done: !!input, marked: !!input };
      }`,
      'Find the reporting interval setting',
      10_000,
    );
    if (!marked.satisfied) throw new Error(`The ${device} shows no "Temperature reporting interval" setting`);
    const field = target('input[data-attest-field="reporting-interval"]', { within: 'zwave_js-node-config' });
    const seconds = String(60 * randomInt(2, 50));
    await type(ctx, field, seconds, `Report the temperature every ${seconds} s`);
    await press(ctx, target('span.heading', { within: 'zwave_js-node-config' }), 'Move on from the field');
    const saved = await until<{ status: string }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('zwave_js-node-config')[0];
        const result = page ? ha.deepAll('.result', page).filter(ha.visible).map(ha.text).join(' ') : '';
        return { done: /updated|accepted|queued/i.test(result), status: result };
      }`,
      'Wait for the device to take the new setting',
      20_000,
    );
    await capture(ctx, `The ${device} took the new setting`);
    return { device, value: seconds, saved: saved.satisfied, status: saved.data?.status ?? '' };
  },

  // Remove > "Remove a working device" > Start exclusion. HA then waits for
  // the device's own button; the mock-hardware page holds it down first.
  async removeDevice(ctx: VerbContext, body?: { device?: string; network?: string }) {
    const { device, network: name } = need('removeDevice', body, 'device', 'network');
    if (name !== 'Z-Wave') throw new Error(`removeDevice knows Z-Wave's exclusion, not "${name}"`);
    const held = await mockHardware(ctx, `zwave/${homePort(ctx)}/leave/${device}`, `Hold the ${device}'s button so it leaves the network`);
    await openDevicePage(ctx, device);
    await deviceAction(ctx, 'Remove');
    const dialog = 'dialog-zwave_js-remove-node';
    await press(ctx, target('ha-list-item', { textIncludes: 'Remove a working device', within: dialog }), 'Choose Remove a working device');
    // HA 2026.11 starts listening for the device as soon as this is chosen;
    // an intermediate "Start exclusion" step is pressed only if one shows.
    const start = target('ha-button', { text: 'Start exclusion', within: dialog });
    if (await appears(ctx, start, 'Is there a Start exclusion step?', 2_000)) await press(ctx, start, 'Press Start exclusion');
    const done = await until<{ removed: boolean; failed: boolean }>(
      ctx,
      `(ha) => {
        const d = ha.deepAll('${dialog}')[0];
        const text = d ? (d.shadowRoot ? d.shadowRoot.textContent : '') : '';
        const removed = /has been removed from your Z-Wave network/.test(text);
        const failed = /error occurred|timed out/i.test(text);
        return { done: removed || failed, removed, failed };
      }`,
      `Wait for the ${device} to leave`,
      60_000,
    );
    await capture(ctx, `The ${device} left the network`);
    return { device, held: held.ok, removed: done.data?.removed === true };
  },

  // --- Infrared ----------------------------------------------------------------------

  // ESPHome > its address; skipped when this instance already has the blaster.
  async irBlaster(ctx: VerbContext) {
    const present = await observe(ctx, '/api/states', friendlyNamed(IR_TRANSMITTER), 'Is the IR blaster set up?', 1_000);
    if (!present.satisfied) {
      await startIntegration(ctx, 'ESPHome', 'ESPHome');
      const host = target('input[name="host"]', { within: FLOW });
      await waitFor(ctx, host, "Wait for the ESPHome device's address");
      await type(ctx, host, 'ir-blaster', 'Enter the host "ir-blaster"');
      await type(ctx, target('input[type="number"]', { within: FLOW }), String(homePort(ctx)), "Enter this home's blaster port");
      await flowAction(ctx, 'Submit');
      await finishFlow(ctx, 'IR Blaster');
    }
    const transmitter = await observe(ctx, '/api/states', friendlyNamed(IR_TRANSMITTER), 'Wait for the IR transmitter', 20_000);
    const receiver = await observe(ctx, '/api/states', friendlyNamed(IR_RECEIVER), 'Wait for the IR receiver', 5_000);
    return { alreadySetUp: present.satisfied, transmitter: transmitter.satisfied, receiver: receiver.satisfied };
  },

  // LG Infrared > TV > the blaster's transmitter and receiver, then the
  // device renamed. The TV starts switched off at the set.
  async infraredTv(ctx: VerbContext, body?: { tv?: string }) {
    const { tv } = need('infraredTv', body, 'tv');
    const off = await mockHardware(ctx, `ir/${homePort(ctx)}/tv-off`, 'Switch the TV off at the set');
    let named = await onDevicePage(ctx, tv);
    if (!named) {
      if (!(await onDevicePage(ctx, 'LG TV'))) {
        await startIntegration(ctx, 'LG Infrared', 'LG Infrared', 'LG');
        await press(ctx, target('ha-list-item', { text: 'TV', within: 'step-flow-menu' }), 'Choose TV');
        await pickEntityInFlow(ctx, 0, IR_TRANSMITTER);
        await pickEntityInFlow(ctx, 1, IR_RECEIVER);
        await flowAction(ctx, 'Submit');
        await finishFlow(ctx, 'the LG TV');
        if (!(await onDevicePage(ctx, 'LG TV'))) throw new Error('LG Infrared added no "LG TV" device');
      }
      const dialog = 'dialog-device-registry-detail';
      await press(ctx, target('ha-icon-button#edit-settings-button', { within: 'ha-config-device-page' }), 'Open the device settings');
      const nameField = await fieldLabeled(ctx, dialog, 'Name');
      await type(ctx, target('input', { within: nameField }), tv, `Name it "${tv}"`);
      await press(ctx, target('ha-button', { text: 'Update', within: dialog }), 'Press Update');
      named = (await deviceId(ctx, tv, 15_000)) !== null;
    }
    await capture(ctx, `The infrared TV "${tv}"`);
    return { tv, named, offAtTheSet: off.ok };
  },

  async pressRemote(ctx: VerbContext, body?: { command?: string; tv?: string }) {
    const { command, tv } = need('pressRemote', body, 'command', 'tv');
    const pressed = await mockHardware(ctx, `ir/${homePort(ctx)}/press?button=${encodeURIComponent(command)}`, `Press "${command}" on the ${tv}'s remote, pointed at the receiver`);
    await capture(ctx, `"${command}" pressed on the remote`);
    return { command, heard: pressed.ok };
  },

  // The TV's page lists the command, and shows it as the command its remote
  // last sent (the receiver's "Received command").
  async tvCommandListed(ctx: VerbContext, body?: { command?: string; tv?: string }) {
    const { command, tv } = need('tvCommandListed', body, 'command', 'tv');
    const opened = await onDevicePage(ctx, tv);
    const row = opened ? await commandRow(ctx, command) : null;
    const received = await observe<{ heard: string | null }>(
      ctx,
      '/api/states',
      `(states) => {
        const s = states.find((x) => x.entity_id.startsWith('event.') && x.attributes && x.attributes.friendly_name === ${JSON.stringify(`${tv} Received command`)});
        const heard = s ? s.attributes.event_type : null;
        return { done: heard === ${JSON.stringify(command.toLowerCase().replace(/ /g, '_'))}, heard };
      }`,
      `Did the ${tv} hear "${command}" from its remote?`,
      15_000,
    );
    await capture(ctx, `The commands of the ${tv}`);
    return { tv, command, listed: row !== null, receivedFromRemote: received.satisfied, heard: received.data?.heard ?? null };
  },

  async sendTvCommand(ctx: VerbContext, body?: { command?: string; tv?: string }) {
    const { command, tv } = need('sendTvCommand', body, 'command', 'tv');
    if (!(await onDevicePage(ctx, tv))) throw new Error(`No device named "${tv}"`);
    const row = await commandRow(ctx, command);
    if (!row) throw new Error(`The ${tv} lists no "${command}" command`);
    await press(ctx, target('ha-button', { text: 'Press', within: row }), `Press "${command}"`);
    return { tv, command, sent: true };
  },

  // The TV itself (the mock's state, from the codes the transmitter sent it).
  async tvIsOn(ctx: VerbContext, body?: { tv?: string }) {
    const { tv } = need('tvIsOn', body, 'tv');
    let reply = await mockHardware(ctx, `ir/${homePort(ctx)}/tv`, `Look at the ${tv}`);
    for (let attempt = 1; reply.body?.on !== true && attempt < 5; attempt += 1) {
      reply = await mockHardware(ctx, `ir/${homePort(ctx)}/tv`, `Look at the ${tv} again`);
    }
    await capture(ctx, `The ${tv}`);
    return { tv, on: reply.body?.on === true, received: reply.body?.received ?? [] };
  },

  async openInfraredPanel(ctx: VerbContext) {
    await goto(ctx, '/config/infrared', 'Open Settings > Connectivity > Infrared');
    await press(ctx, target('ha-list-item-button', { textIncludes: 'device', within: 'infrared-config-dashboard' }), 'Open the infrared devices');
    await waitFor(ctx, target('ha-data-table', { within: 'infrared-devices-page' }), 'Wait for the infrared devices', 15_000);
    return { opened: true };
  },

  // The panel's row for the blaster: its name, and a type that says it
  // transmits (HA's own labels: "Infrared emitter", "Infrared receiver").
  async transmitterListed(ctx: VerbContext, body?: { tv?: string }) {
    const { tv } = need('transmitterListed', body, 'tv');
    const seen = await until<{ rows: string[]; blaster: string | null }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('infrared-devices-page')[0];
        const rows = page ? ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).map((r) => ha.text(r).replace(/\\s+/g, ' ').trim()) : [];
        const blaster = rows.find((r) => r.startsWith('IR Blaster')) || null;
        return { done: !!blaster, rows, blaster };
      }`,
      'Read the infrared devices',
      15_000,
    );
    await capture(ctx, `The transmitter that serves the ${tv}`);
    const row = seen.data?.blaster ?? '';
    return { tv, listed: row !== '', row, saysTransmitter: /emitter|transmitter/i.test(row) };
  },

  // --- Z-Wave: a smart lock's users and codes ---------------------------------------

  async smartLock(ctx: VerbContext, body?: { lock?: string }) {
    const { lock } = need('smartLock', body, 'lock');
    const home = await freshZwaveHome(ctx);
    const slug = lock.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const present = await observe(ctx, '/api/states', entityState(`lock.${slug}`, null), `Find the lock ${lock}`, 10_000);
    return { lock, freshHome: home.reset && home.setUp, present: present.satisfied };
  },

  async addLockUser(ctx: VerbContext, body?: { lock?: string; user?: string }) {
    const { lock, user } = need('addLockUser', body, 'lock', 'user');
    // A PIN code nobody needs to know: made up per run and masked in every output.
    const pin = String(randomInt(100_000, 1_000_000));
    ctx.exportPrivate('lockPin', pin);
    await openLockUsers(ctx, lock);
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: LOCK_DIALOG }), 'Press Add user');
    const editor = 'dialog-zwave_js-credential-user-edit';
    const nameField = target('input:not([type="password"])', { within: editor });
    await waitFor(ctx, nameField, 'Wait for the new user form');
    await type(ctx, nameField, user, `Name the user "${user}"`);
    await type(ctx, target('input[type="password"]', { within: editor }), pin, 'Type a PIN code');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: editor }), 'Save the user');
    const listed = await lockUsers(ctx, (users) => `${users}.some((u) => u.name === ${JSON.stringify(user)})`);
    return { lock, user, added: listed.users.some((u) => u.name === user) };
  },

  async lockUserListed(ctx: VerbContext, body?: { lock?: string; user?: string; expect?: string }) {
    const { lock, user } = need('lockUserListed', body, 'lock', 'user');
    const wantPresent = body?.expect !== 'absent';
    const open = await read<{ open: boolean }>(ctx, `(ha) => ({ open: ha.deepAll('${LOCK_DIALOG}').some(ha.visible) })`, 'Is the access dialog open?');
    if (!open.open) await openLockUsers(ctx, lock);
    const seen = await lockUsers(ctx, (users) => (wantPresent ? `${users}.some((u) => u.name === ${JSON.stringify(user)})` : `!${users}.some((u) => u.name === ${JSON.stringify(user)})`));
    await capture(ctx, `The users of ${lock}`);
    const row = seen.users.find((u) => u.name === user);
    // "Gone" only from a dialog that finished loading: a list that never drew
    // must not pass for an empty one.
    return { lock, user, listed: !!row, gone: seen.loaded && !row, pinListed: !!row && /PIN|credential/i.test(row.detail), users: seen.users.map((u) => u.name) };
  },

  async removeLockUser(ctx: VerbContext, body?: { lock?: string; user?: string }) {
    const { lock, user } = need('removeLockUser', body, 'lock', 'user');
    const open = await read<{ open: boolean }>(ctx, `(ha) => ({ open: ha.deepAll('${LOCK_DIALOG}').some(ha.visible) })`, 'Is the access dialog open?');
    if (!open.open) await openLockUsers(ctx, lock);
    // The lock was reset to no users at the start, so this user's row is the
    // only one with a delete button.
    await press(ctx, target('ha-list-item-button ha-icon-button[slot="end"]', { within: LOCK_DIALOG }), `Delete ${user}`);
    const confirm = target('ha-button', { text: 'Delete', within: 'dialog-box' });
    await waitFor(ctx, confirm, 'Wait for "Delete user?"');
    await press(ctx, confirm, 'Confirm deleting the user');
    const gone = await lockUsers(ctx, (users) => `!${users}.some((u) => u.name === ${JSON.stringify(user)})`);
    return { lock, user, removed: !gone.users.some((u) => u.name === user) };
  },
};

// --- Infrared: an ESPHome IR blaster and the LG TV in front of it ------------------
//
// The blaster is a mock ESPHome device (ha/sidecars/ir_blaster.py) Home
// Assistant adds with its own ESPHome integration at ir-blaster:<port>. The TV
// is an LG set Home Assistant drives through it (LG Infrared). Home Assistant
// 2026.11 learns no arbitrary codes: it knows the LG remote's commands, and
// the receiver tells it which one the original remote just sent.

const IR_TRANSMITTER = 'IR Blaster IR Transmitter';
const IR_RECEIVER = 'IR Blaster IR Receiver';

function friendlyNamed(name: string): string {
  return `(states) => { const found = states.some((s) => s.attributes && s.attributes.friendly_name === ${JSON.stringify(name)}); return { done: found, found }; }`;
}

/** Mark the `index`-th visible element matching `css` inside `host` (marking changes nothing a person sees). */
async function markNth(ctx: VerbContext, host: string, css: string, index: number, what: string): Promise<string> {
  const mark = `attest-${randomInt(1_000_000)}`;
  const seen = await until<{ count: number }>(
    ctx,
    `(ha) => {
      // Dialog hosts draw no box of their own, so the host is not checked for visibility.
      const owner = ha.deepAll(${JSON.stringify(host)})[0];
      const found = owner ? ha.deepAll(${JSON.stringify(css)}, owner).filter(ha.visible) : [];
      if (found[${index}]) found[${index}].setAttribute('data-attest-mark', ${JSON.stringify(mark)});
      return { done: found.length > ${index}, count: found.length };
    }`,
    `Find ${what}`,
    10_000,
  );
  if (!seen.satisfied) throw new Error(`No ${what} (found ${seen.data?.count ?? 0})`);
  return `[data-attest-mark="${mark}"]`;
}

/** Mark the text field labeled `label` in `host` and return a selector for it. */
async function fieldLabeled(ctx: VerbContext, host: string, label: string): Promise<string> {
  const mark = `attest-${randomInt(1_000_000)}`;
  const seen = await until<{ found: boolean }>(
    ctx,
    `(ha) => {
      const owner = ha.deepAll(${JSON.stringify(host)})[0];
      const field = owner ? ha.deepAll('ha-input, ha-textfield', owner).find((f) => ha.visible(f) && f.label === ${JSON.stringify(label)}) : undefined;
      if (field) field.setAttribute('data-attest-mark', ${JSON.stringify(mark)});
      return { done: !!field, found: !!field };
    }`,
    `Find the ${label} field`,
    10_000,
  );
  if (!seen.satisfied) throw new Error(`No "${label}" field`);
  return `[data-attest-mark="${mark}"]`;
}

/** Pick an entity in the setup form's `index`-th entity picker. */
async function pickEntityInFlow(ctx: VerbContext, index: number, name: string): Promise<void> {
  // The selector element stays put while its picker redraws after a choice,
  // so the mark goes on the selector and the press aims inside it.
  const selector = await markNth(ctx, FLOW, 'ha-selector-entity', index, `entity picker ${index + 1}`);
  await press(ctx, target('ha-combo-box-item', { within: selector }), `Open the picker for ${name}`);
  const search = target('input', { within: 'ha-picker-combo-box' });
  await waitFor(ctx, search, 'Wait for the picker search');
  await type(ctx, search, name, `Search for ${name}`);
  await press(ctx, target('ha-list-item-option', { textIncludes: name.replace(/^IR Blaster /, '') }), `Choose ${name}`);
}

/** The one device with this name, its page opened. */
async function onDevicePage(ctx: VerbContext, name: string): Promise<boolean> {
  await goto(ctx, '/config/devices/dashboard', 'Open Settings > Devices');
  const id = await deviceId(ctx, name, 5_000);
  if (!id) return false;
  await goto(ctx, `/config/devices/device/${id}`, `Open ${name}`);
  await waitFor(ctx, target('ha-card', { within: DEVICE_CARD }), `Wait for ${name}'s page`);
  return true;
}

/** A button entity row on the open device page, by its name. */
async function commandRow(ctx: VerbContext, command: string): Promise<string | null> {
  const mark = `attest-${randomInt(1_000_000)}`;
  const seen = await until<{ found: boolean }>(
    ctx,
    `(ha) => {
      // A command row reads "<name> Press" (its words are in shadow trees); the
      // exact start keeps "Power" from matching "Power on".
      const words = (el) => {
        const parts = [];
        const walk = (node) => { for (const child of node.childNodes) { if (child.nodeType === 3) parts.push(child.textContent); else if (child.nodeName !== 'STYLE') { if (child.shadowRoot) walk(child.shadowRoot); walk(child); } } };
        walk(el.shadowRoot || el);
        return parts.join(' ').replace(/\\s+/g, ' ').trim();
      };
      const rows = ha.deepAll('hui-button-entity-row').filter((r) => ha.visible(r) && words(r).startsWith(${JSON.stringify(`${command} Press`)}));
      if (rows[0]) rows[0].setAttribute('data-attest-mark', ${JSON.stringify(mark)});
      return { done: rows.length > 0, found: rows.length > 0 };
    }`,
    `Find the "${command}" command`,
    10_000,
  );
  return seen.satisfied ? `[data-attest-mark="${mark}"]` : null;
}

// The lock's "Manage access" dialog (device page ⋮ > Manage access).
const LOCK_DIALOG = 'dialog-zwave_js-credential-manage';

async function openLockUsers(ctx: VerbContext, lock: string): Promise<void> {
  await openDevicePage(ctx, lock);
  await deviceAction(ctx, 'Manage access');
  await lockUsers(ctx, () => 'true');
}

interface LockUser extends JsonObject {
  name: string;
  detail: string;
}

/** Page-side: the users the access dialog lists, once it has loaded and `condition(users)` holds. */
async function lockUsers(ctx: VerbContext, condition: (users: string) => string): Promise<{ users: LockUser[]; loaded: boolean }> {
  const seen = await until<{ users: LockUser[]; loaded: boolean }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${LOCK_DIALOG}')[0];
      const root = dialog && dialog.shadowRoot;
      const loading = !root || !!root.querySelector('ha-spinner');
      const users = root ? [...root.querySelectorAll('ha-list-item-button')].map((row) => ({
        name: ha.text(row.querySelector('[slot="headline"]') || row).trim(),
        detail: ha.text(row.querySelector('[slot="supporting-text"]') || row).trim(),
      })) : [];
      const empty = !!root && !!root.querySelector('p.empty');
      const loaded = !loading && (users.length > 0 || empty);
      return { done: loaded && (${condition('users')}), users, loaded };
    }`,
    'Read the users of the lock',
    20_000,
  );
  return { users: seen.data?.users ?? [], loaded: seen.data?.loaded === true };
}

export const verbsMeta = {
  setUpNetworks: { title: 'Set up three networks' },
  setUpNetwork: { title: 'Set up a network' },
  openConnectivity: { title: 'Open Connectivity' },
  networkEntries: { title: 'Read the networks Connectivity lists' },
  openNetworkEntry: { title: "Open a network's entry" },
  onNetworkSettings: { title: "Check the network's settings opened" },
  readyForNewDevices: { title: 'Put a new device in pairing mode' },
  pairDevice: { title: 'Add a new device to the network' },
  deviceListed: { title: 'Look for a device in the devices list' },
  onNetworkPage: { title: "Look for a device among the network's devices" },
  zwaveHome: { title: 'Start from a fresh Z-Wave home' },
  openMap: { title: 'Open the network map' },
  mapLinks: { title: 'Read how the devices connect' },
  weakOrLost: { title: 'Read weak and lost connections' },
  stoppedReporting: { title: 'Have a device stop reporting' },
  reinterview: { title: 'Re-interview a device' },
  reportsAgain: { title: 'Check the device reports again' },
  reconfigure: { title: "Change a device's configuration" },
  removeDevice: { title: 'Remove a device from the network' },
  irBlaster: { title: 'Set up the infrared transmitter and receiver' },
  infraredTv: { title: 'Set up the infrared TV' },
  pressRemote: { title: "Press a button on the TV's remote" },
  tvCommandListed: { title: "Read the TV's commands" },
  sendTvCommand: { title: 'Send a command to the TV' },
  tvIsOn: { title: 'Look at the TV' },
  openInfraredPanel: { title: 'Open the infrared devices' },
  transmitterListed: { title: 'Read the infrared transmitter' },
  smartLock: { title: 'Start from a fresh smart lock' },
  addLockUser: { title: 'Add a user with a PIN code to the lock' },
  lockUserListed: { title: "Read the lock's users" },
  removeLockUser: { title: 'Remove a user from the lock' },
};

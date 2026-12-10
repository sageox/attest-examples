// Mock Z-Wave networks for the Home Assistant BDD suite.
//
// One complete Z-Wave home per `ready` Home Assistant instance: a zwave-js
// mock controller with mock devices (zwave-js's own test tooling), driven by a
// real zwave-js driver behind a real Z-Wave JS Server. Home Assistant's
// Z-Wave integration connects to that server exactly as it would to Z-Wave JS
// UI or the add-on, and nothing in Home Assistant is changed.
//
// Why one network per instance: scenarios remove devices and change lock
// codes. On a shared network a scenario on one instance would remove the
// device another scenario is looking at. Each instance's network is named by
// the instance's own host port (ZWAVE_NETWORKS, from scripts/ha.sh), and the
// server for it listens on that same port number inside this container, so a
// scenario reaches its own home's network at ws://zwave:<its port>.
//
// The control API (CONTROL_PORT, reached through mock-control) stands in for
// what a person does with the hardware itself: reset a home to its initial
// devices, unplug a device, hold a device's button so it joins or leaves.

import { randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import { createServer } from 'node:http';

import { ZwavejsServer } from '@zwave-js/server';
import { CommandClasses, TransmitStatus } from '@zwave-js/core';
import {
  RemoveNodeFromNetworkRequest,
  RemoveNodeFromNetworkRequestStatusReport,
  RemoveNodeStatus,
  RemoveNodeType,
  SendDataBridgeRequest,
  SendDataBridgeRequestTransmitReport,
  SendDataRequest,
  SendDataRequestTransmitReport,
} from '@zwave-js/serial/serialapi';
import { Driver } from 'zwave-js';
import { MockServer } from 'zwave-js/Testing';

const CONTROL_PORT = Number(process.env.CONTROL_PORT ?? 8080);
const NETWORK_PORTS = (process.env.ZWAVE_NETWORKS ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)
  .map(Number);
// Each network's mock serial port listens on loopback only, offset from the
// server port so the two never collide (server 8382 -> serial 18382).
const SERIAL_OFFSET = 10_000;

const log = (message, fields = {}) =>
  console.log(`zwave-mock: ${message}${Object.entries(fields).map(([key, value]) => ` ${key}=${value}`).join('')}`);

// --- The devices in every home -------------------------------------------
//
// Node 1 is the controller. Device classes and command classes are what the
// real product categories report; names come from Node Naming and Location,
// which is how Home Assistant names a Z-Wave device it has never seen.

const GENERIC = { entryControl: 0x40, multilevelSensor: 0x21, binarySwitch: 0x10 };

// Routes as the controller's transmit reports describe them, which is what
// Home Assistant's network map draws: RSSI in dBm per hop, repeaters by node
// id. -40 is a strong link, -88 a weak one (HA draws it thinnest).
const CAST = [
  {
    id: 2,
    name: 'Front door lock',
    generic: GENERIC.entryControl,
    specific: 0x03, // secure keypad door lock
    commandClasses: [
      { ccId: CommandClasses['Door Lock'], version: 4 },
      { ccId: CommandClasses['User Credential'], version: 1 },
    ],
    route: { ackRSSI: -62, repeaterNodeIds: [] },
  },
  {
    id: 3,
    name: 'Hall sensor',
    generic: GENERIC.multilevelSensor,
    specific: 0x01, // routing multilevel sensor
    commandClasses: [
      {
        ccId: CommandClasses['Multilevel Sensor'],
        version: 5,
        // Air temperature (type 1), Celsius (scale 0), a steady 21.5 °C.
        sensors: { 1: { supportedScales: [0] } },
        getValue: () => 21.5,
      },
      {
        ccId: CommandClasses.Configuration,
        version: 4,
        parameters: [
          {
            '#': 1,
            name: 'Temperature reporting interval',
            info: 'Seconds between temperature reports',
            valueSize: 2,
            minValue: 30,
            maxValue: 3600,
            defaultValue: 300,
          },
        ],
      },
    ],
    route: { ackRSSI: -45, repeaterNodeIds: [] },
  },
  {
    id: 4,
    name: 'Kitchen plug',
    generic: GENERIC.binarySwitch,
    specific: 0x01,
    commandClasses: [{ ccId: CommandClasses['Binary Switch'], version: 2 }],
    route: { ackRSSI: -40, repeaterNodeIds: [] },
  },
  {
    // Reached only through the Kitchen plug, and only just: a weak link.
    id: 5,
    name: 'Porch switch',
    generic: GENERIC.binarySwitch,
    specific: 0x01,
    commandClasses: [{ ccId: CommandClasses['Binary Switch'], version: 2 }],
    route: { ackRSSI: -88, ackRepeaterRSSI: [-71], repeaterNodeIds: [4] },
  },
  {
    // Out of range: answers its interview when the home starts, then is
    // never heard from again, so the controller marks it dead.
    id: 6,
    name: 'Garden light',
    generic: GENERIC.binarySwitch,
    specific: 0x01,
    commandClasses: [{ ccId: CommandClasses['Binary Switch'], version: 2 }],
    route: { ackRSSI: -95, repeaterNodeIds: [] },
    lostAfterStart: true,
  },
];

// A device waiting in its box: what joins when a person adds a new device.
const NEW_DEVICE = {
  name: 'New switch',
  generic: GENERIC.binarySwitch,
  specific: 0x01,
  commandClasses: [{ ccId: CommandClasses['Binary Switch'], version: 2 }],
  route: { ackRSSI: -50, repeaterNodeIds: [] },
};

function nodeOptions(device, id = device.id) {
  return {
    id,
    capabilities: {
      isListening: true,
      isRouting: true,
      genericDeviceClass: device.generic,
      specificDeviceClass: device.specific,
      // A manufacturer the device database does not know, so Home Assistant
      // shows the name the device reports instead of a catalog product.
      manufacturerId: 0xfff0,
      productType: 0x0001,
      productId: id,
      commandClasses: [
        CommandClasses.Version,
        CommandClasses['Manufacturer Specific'],
        { ccId: CommandClasses['Node Naming and Location'], name: device.name, location: '' },
        ...device.commandClasses,
      ],
    },
  };
}

// --- Behaviors layered over zwave-js's defaults ----------------------------

/** A device that does not answer: no ACKs, no replies. A node-info request (a re-interview) brings it back. */
function makeQuiet(node, quiet) {
  node.autoAckControllerFrames = !quiet;
  node.state.set('attest.quiet', quiet);
}

const quietBehavior = {
  handleCC(_controller, self, cc) {
    if (self.state.get('attest.quiet') !== true) return undefined;
    if (cc?.constructor?.name === 'ZWaveProtocolCCRequestNodeInformationFrame') {
      makeQuiet(self, false);
      return undefined; // let the default behavior answer with the node info
    }
    return { action: 'stop' };
  },
};

// SOF, ACK, NAK, CAN: the Z-Wave serial API's frame starts (INS12350).
const SERIAL = { SOF: 0x01, ACK: 0x06, NAK: 0x15, CAN: 0x18 };

/**
 * The mock controller is fed one serial frame per chunk. TCP splits and
 * coalesces writes (an ACK and the next frame can arrive together), so the
 * byte stream from the mock server's socket is re-framed first.
 */
function serialFraming(port) {
  let buffer = new Uint8Array(0);
  const deliver = (controller, data) =>
    controller.serialOnData(data).catch((error) => log('serial frame rejected', { network: port, error: String(error).split('\n')[0] }));
  return {
    async onHostData(controller, data) {
      const joined = new Uint8Array(buffer.length + data.length);
      joined.set(buffer);
      joined.set(data, buffer.length);
      buffer = joined;
      while (buffer.length > 0) {
        const head = buffer[0];
        if (head === SERIAL.ACK || head === SERIAL.NAK || head === SERIAL.CAN) {
          void deliver(controller, head);
          buffer = buffer.subarray(1);
        } else if (head !== SERIAL.SOF) {
          buffer = buffer.subarray(1); // noise before a frame; a real controller ignores it too
        } else {
          if (buffer.length < 2) break;
          const total = buffer[1] + 2; // SOF, length, then `length` bytes (type, function, payload, checksum)
          if (buffer.length < total) break;
          void deliver(controller, buffer.slice(0, total));
          buffer = buffer.subarray(total);
        }
      }
      return true;
    },
  };
}

function homeFor(port) {
  // A stable home id per network, so Home Assistant sees the same controller
  // after a reset and keeps its config entry.
  return (0xc0de0000 | (port & 0xffff)) >>> 0;
}

/** Everything one Home Assistant instance's Z-Wave home consists of. */
class Home {
  constructor(port) {
    this.port = port;
    this.serialPort = port + SERIAL_OFFSET;
    this.armedForExclusion = null;
    this.routes = new Map();
    this.nextNewDeviceId = 10;
  }

  async start() {
    this.mock = new MockServer({
      interface: '127.0.0.1',
      port: this.serialPort,
      config: {
        controller: {
          homeId: homeFor(this.port),
          ownNodeId: 1,
          behaviors: [serialFraming(this.port), this.recordSends(), this.handleExclusion()],
        },
        nodes: CAST.map((device) => ({ ...nodeOptions(device), behaviors: [quietBehavior] })),
      },
    });
    await this.mock.start();
    for (const device of CAST) this.routes.set(device.id, device.route);
    this.reportRoutes();

    this.driver = new Driver(`tcp://127.0.0.1:${this.serialPort}`, {
      // Throwaway keys for a network that exists only in this container.
      securityKeys: {
        S0_Legacy: randomBytes(16),
        S2_Unauthenticated: randomBytes(16),
        S2_Authenticated: randomBytes(16),
        S2_AccessControl: randomBytes(16),
      },
      storage: { cacheDir: `/tmp/zwave-cache/${this.port}` },
      logConfig: { enabled: true, level: 'warn', logToFile: false },
      emitValueUpdateAfterSetValue: true,
    });
    this.driver.on('error', (error) => log('driver error', { network: this.port, error: String(error) }));
    const ready = new Promise((resolve) => this.driver.once('all nodes ready', resolve));
    const serving = new Promise((resolve) => {
      this.driver.once('driver ready', async () => {
        this.server = new ZwavejsServer(this.driver, { port: this.port, enableDNSServiceDiscovery: false });
        await this.server.start(true);
        resolve();
      });
    });
    await this.driver.start();
    await serving;
    await Promise.race([ready, new Promise((resolve) => setTimeout(resolve, 60_000))]);
    await this.loseOutOfRangeDevices();
    log('network ready', { network: this.port, nodes: this.driver.controller.nodes.size });
  }

  async stop() {
    await this.server?.destroy().catch(() => undefined);
    await this.driver?.destroy().catch(() => undefined);
    await this.mock?.stop().catch(() => undefined);
  }

  mockNode(name) {
    for (const node of this.mock.mockController.nodes.values()) {
      if (node.state.get('attest.name') === name || this.nameOf(node.id) === name) return node;
    }
    return undefined;
  }

  nameOf(nodeId) {
    return this.driver?.controller.nodes.get(nodeId)?.name;
  }

  /** Devices that drop off once the home has started; the controller notices when it next talks to them. */
  async loseOutOfRangeDevices() {
    for (const device of CAST.filter((entry) => entry.lostAfterStart)) {
      const mockNode = this.mock.mockController.nodes.get(device.id);
      if (mockNode) makeQuiet(mockNode, true);
      await this.driver.controller.nodes.get(device.id)?.ping().catch(() => false);
    }
  }

  /**
   * A device drops off for a moment, the way a real one does on a glitch or
   * a power blip: it misses the controller's ping, so the controller marks it
   * dead and Home Assistant shows it as not reporting. It answers again from
   * then on, but nothing tells Home Assistant until something talks to it,
   * which is what a re-interview does (zwave-js pings a dead node first).
   */
  async quiet(name) {
    const mockNode = this.mockNode(name);
    if (!mockNode) return { ok: false, reason: `no device named "${name}" on this network` };
    makeQuiet(mockNode, true);
    const answered = await this.driver.controller.nodes.get(mockNode.id)?.ping().catch(() => false);
    makeQuiet(mockNode, false);
    const status = this.driver.controller.nodes.get(mockNode.id)?.status;
    // zwave-js NodeStatus: 3 is Dead.
    return { ok: answered !== true && status === 3, device: name, nodeId: mockNode.id, status };
  }

  /** Hold a device's button: the next exclusion Home Assistant starts takes this device out. */
  armExclusion(name) {
    const mockNode = this.mockNode(name);
    if (!mockNode) return { ok: false, reason: `no device named "${name}" on this network` };
    this.armedForExclusion = mockNode.id;
    return { ok: true, device: name, nodeId: mockNode.id };
  }

  /** Put a new device in pairing mode: the next inclusion Home Assistant starts finds it. */
  armInclusion(name) {
    const id = this.nextNewDeviceId++;
    const device = { ...NEW_DEVICE, name: name || NEW_DEVICE.name };
    this.routes.set(id, device.route);
    this.mock.mockController.nodePendingInclusion = {
      ...nodeOptions(device, id),
      setup: (mockNode) => mockNode.defineBehavior(quietBehavior),
    };
    return { ok: true, device: device.name, nodeId: id };
  }

  /** Remember which node each transmission went to, so its transmit report can describe that node's route. */
  recordSends() {
    const home = this;
    return {
      async onHostMessage(_controller, message) {
        // zwave-js sends through SendDataBridge when the controller offers it,
        // as the mock controller does; both carry the same transmit report.
        if ((message instanceof SendDataRequest || message instanceof SendDataBridgeRequest) && message.callbackId) {
          home.pendingSends ??= new Map();
          home.pendingSends.set(message.callbackId, message.getNodeId());
        }
        return false; // the default behavior still sends it
      },
    };
  }

  /** Add the route to every successful transmit report, the way a 700/800-series controller reports it. */
  reportRoutes() {
    const controller = this.mock.mockController;
    const send = controller.sendMessageToHost.bind(controller);
    controller.sendMessageToHost = async (message, fromNode) => {
      const report = message instanceof SendDataRequestTransmitReport || message instanceof SendDataBridgeRequestTransmitReport;
      if (report && message.transmitStatus === TransmitStatus.OK) {
        const nodeId = this.pendingSends?.get(message.callbackId);
        this.pendingSends?.delete(message.callbackId);
        const route = nodeId === undefined ? undefined : this.routes.get(nodeId);
        if (route) {
          message.txReport = {
            txTicks: 3,
            ackRSSI: route.ackRSSI,
            ackRepeaterRSSI: route.ackRepeaterRSSI ?? [],
            ackChannelNo: 0,
            txChannelNo: 0,
            routeSchemeState: 0,
            repeaterNodeIds: route.repeaterNodeIds,
            beam1000ms: false,
            beam250ms: false,
            routeSpeed: 3, // 100 kbit/s
            routingAttempts: 1,
          };
        }
      }
      return send(message, fromNode);
    };
  }

  /**
   * Exclusion: zwave-js's default mock accepts "remove a device" but never
   * finds one. With a device armed (its button held), report it found and
   * removed, as a real controller does.
   */
  handleExclusion() {
    const home = this;
    return {
      async onHostMessage(controller, message) {
        if (!(message instanceof RemoveNodeFromNetworkRequest)) return false;
        const callback = message.callbackId !== 0;
        const report = (status, nodeId) =>
          controller.sendMessageToHost(
            new RemoveNodeFromNetworkRequestStatusReport({ callbackId: message.callbackId, status, ...(nodeId ? { nodeId } : {}) }),
          );
        if (message.removeNodeType === RemoveNodeType.Stop) {
          if (callback) await report(RemoveNodeStatus.Failed);
          return true;
        }
        if (callback) await report(RemoveNodeStatus.Ready);
        const nodeId = home.armedForExclusion;
        const mockNode = nodeId === null ? undefined : controller.nodes.get(nodeId);
        if (!mockNode || !callback) return true; // nobody pressed a button; Home Assistant times out
        home.armedForExclusion = null;
        setTimeout(async () => {
          await report(RemoveNodeStatus.NodeFound);
          await report(RemoveNodeStatus.RemovingSlave, nodeId);
          controller.removeNode(mockNode);
          await report(RemoveNodeStatus.Done, nodeId);
          log('device excluded', { network: home.port, node: nodeId });
        }, 200);
        return true;
      },
    };
  }
}

// --- Control API ------------------------------------------------------------

const homes = new Map();

async function startHome(port) {
  const home = new Home(port);
  homes.set(port, home);
  await home.start();
  return home;
}

/** Back to the devices every home starts with: lock codes cleared, removed devices returned. */
async function resetHome(port) {
  await homes.get(port)?.stop();
  homes.delete(port);
  // The driver's cache would otherwise remember devices as they were (a
  // removed one, a changed setting); a first day starts without it.
  rmSync(`/tmp/zwave-cache/${port}`, { recursive: true, force: true });
  const home = await startHome(port);
  return { ok: true, network: port, nodes: home.driver.controller.nodes.size };
}

async function control(method, path) {
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  if (method === 'GET' && parts.length === 1 && parts[0] === 'healthz') {
    const ready = NETWORK_PORTS.every((port) => homes.get(port)?.server);
    return { status: ready ? 200 : 503, body: { ok: ready, networks: NETWORK_PORTS } };
  }
  const [network, action, name] = parts;
  const port = Number(network);
  const home = homes.get(port);
  if (!home) return { status: 404, body: { ok: false, reason: `no Z-Wave network for port ${network}` } };
  if (method === 'POST' && action === 'reset') return { status: 200, body: await resetHome(port) };
  if (method === 'POST' && action === 'quiet' && name) return { status: 200, body: await home.quiet(name) };
  if (method === 'POST' && action === 'leave' && name) return { status: 200, body: home.armExclusion(name) };
  if (method === 'POST' && action === 'join') return { status: 200, body: home.armInclusion(name) };
  if (method === 'GET' && action === 'devices') {
    const devices = [...home.driver.controller.nodes.values()].map((node) => ({ id: node.id, name: node.name ?? null, status: node.status, route: node.statistics?.lwr ?? null }));
    return { status: 200, body: { ok: true, devices } };
  }
  return { status: 404, body: { ok: false, reason: `unknown request ${method} ${path}` } };
}

createServer(async (request, response) => {
  let result;
  try {
    result = await control(request.method ?? 'GET', new URL(request.url ?? '/', 'http://zwave').pathname);
  } catch (error) {
    result = { status: 500, body: { ok: false, reason: String(error) } };
  }
  if (request.url !== '/healthz') log('control', { method: request.method, path: request.url, status: result.status });
  response.writeHead(result.status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(result.body));
}).listen(CONTROL_PORT, () => log('control API listening', { port: CONTROL_PORT }));

if (NETWORK_PORTS.length === 0) log('no networks requested (ZWAVE_NETWORKS is empty)');
for (const port of NETWORK_PORTS) {
  startHome(port).catch((error) => log('network failed to start', { network: port, error: String(error?.stack ?? error) }));
}

const shutdown = async () => {
  await Promise.all([...homes.values()].map((home) => home.stop()));
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

import type { VerbContext } from '@sageox/attest';

import { capture, press, target, until, waitFor, waitForPath } from './home.js';
import { need, openPage, remembered } from './settings-home.js';

// What Home Assistant hears on the network: Settings > System > Network lists
// a browser per discovery method (DHCP, SSDP, Zeroconf), each a table of what
// it found. A match with an integration shows up separately, as a "Discovered"
// card on Settings > Devices & services, named after the device and the
// integration.
//
// The devices are containers beside Home Assistant in its Docker project: one
// announcing itself over mDNS, one renewing a DHCP lease (ha/compose.yaml).

const METHODS: Readonly<Record<string, { browser: string; path: string; panel: string }>> = {
  Zeroconf: { browser: 'Zeroconf browser', path: '/config/zeroconf', panel: 'zeroconf-config-panel' },
  DHCP: { browser: 'DHCP browser', path: '/config/dhcp', panel: 'dhcp-config-panel' },
  SSDP: { browser: 'SSDP browser', path: '/config/ssdp', panel: 'ssdp-config-panel' },
};

/** How a device's name appears in a browser: "Garden hub", or as a hostname "shed-sensor". */
function nameForms(device: string): string[] {
  return [device.toLowerCase(), device.toLowerCase().replace(/\s+/g, '-')];
}

/** The open browser's rows, as the cells it shows. */
const ROWS = `(ha) => {
  const rows = ha.deepAll('.mdc-data-table__row').filter((r) => ha.visible(r) && !r.classList.contains('empty-row'));
  return rows.map((r) => [...r.querySelectorAll('[role=rowheader], [role=cell]')].map((c) => c.textContent.trim()));
}`;

async function rowsFor(ctx: VerbContext, device: string): Promise<string[][]> {
  const forms = JSON.stringify(nameForms(device));
  // The browsers fill in as discoveries stream in; the device shows within
  // seconds of the page subscribing.
  const seen = await until<{ rows: string[][] }>(
    ctx,
    `(ha) => { const rows = (${ROWS})(ha).filter((r) => r.some((c) => ${forms}.some((f) => c.toLowerCase().startsWith(f)))); return { done: rows.length > 0, rows }; }`,
    `Look for "${device}"`,
    20_000,
  );
  return seen.data?.rows ?? [];
}

/** The "Discovered" cards on Settings > Devices & services that mention the device. */
async function discoveredCards(ctx: VerbContext, device: string, expectOne: boolean): Promise<string[]> {
  await openPage(ctx, '/config/integrations/dashboard', 'Open Settings > Devices & services');
  const forms = JSON.stringify(nameForms(device));
  const seen = await until<{ cards: string[] }>(
    ctx,
    `(ha) => {
      const dashboard = ha.deepAll('ha-config-integrations-dashboard')[0];
      const cards = dashboard ? ha.deepAll('ha-config-flow-card', dashboard).filter(ha.visible) : [];
      // A card draws its text in nested shadow roots; read every one of them.
      const text = (el) => [el, ...ha.deepAll('*', el)].filter((e) => e.shadowRoot).map((e) => e.shadowRoot.textContent).join(' ').replace(/\\s+/g, ' ').trim();
      const drawn = !!dashboard && ha.deepAll('ha-integration-card', dashboard).some(ha.visible);
      const mentions = cards.map(text).filter((t) => ${forms}.some((f) => t.toLowerCase().includes(f)));
      return { done: drawn && (${expectOne} ? mentions.length > 0 : true), cards: mentions };
    }`,
    `Look for a discovered "${device}"`,
    expectOne ? 20_000 : 10_000,
  );
  await capture(ctx, 'Discovered devices');
  return seen.data?.cards ?? [];
}

export const verbs = {
  // Settings > System > Network, then the method's browser.
  async openBrowser(ctx: VerbContext, body?: { method?: string; device?: string }) {
    const { method } = need('openBrowser', body, 'method');
    const found = METHODS[method];
    if (!found) throw new Error(`Unknown discovery method "${method}"; known: ${Object.keys(METHODS).join(', ')}`);
    await openPage(ctx, '/config/network', 'Open Settings > System > Network');
    const link = target('ha-list-item-button', { textIncludes: found.browser, within: 'ha-config-section-network' });
    await waitFor(ctx, link, `Wait for the ${found.browser}`);
    await press(ctx, link, `Open the ${found.browser}`);
    const arrived = await waitForPath(ctx, `${found.path}$`, `Wait for the ${found.browser}`, 10_000);
    await waitFor(ctx, target('ha-data-table', { within: found.panel }), `Wait for what ${method} found`);
    ctx.state.set('discoveryMethod', method);
    if (body?.device) ctx.state.set('discoveryDevice', body.device);
    return { method, arrived };
  },

  async deviceFound(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('deviceFound', body, 'device');
    const rows = await rowsFor(ctx, device);
    await capture(ctx, `What ${remembered(ctx, 'discoveryMethod', 'discovery method')} found`);
    return { device, found: rows.length > 0, rows };
  },

  // The Discovered card for the device names the integration it matched.
  async matchedIntegration(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('matchedIntegration', body, 'device');
    const cards = await discoveredCards(ctx, device, true);
    // A card reads "<device> (<kind>) <integration>": what follows the device's name is the integration.
    const integration = cards.length ? cards[0].replace(new RegExp(`^.*?${device}(\\s*\\([^)]*\\))?\\s*`, 'i'), '').trim() : '';
    return { device, matched: cards.length > 0 && integration.length > 0, integration, cards };
  },

  // Found by the browser, and no Discovered card offers to set it up.
  async foundButUnmatched(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('foundButUnmatched', body, 'device');
    const rows = await rowsFor(ctx, device);
    await capture(ctx, `What ${remembered(ctx, 'discoveryMethod', 'discovery method')} found`);
    const cards = await discoveredCards(ctx, device, false);
    return { device, found: rows.length > 0, unmatched: cards.length === 0, rows, cards };
  },

  // What the browser shows of the device: every column filled (for DHCP its
  // hostname, MAC address and IP address), which is what identifies the
  // device to an integration.
  async whatItAnnounced(ctx: VerbContext, body?: { device?: string }) {
    const { device } = need('whatItAnnounced', body, 'device');
    const method = remembered(ctx, 'discoveryMethod', 'discovery method');
    await openPage(ctx, METHODS[method].path, `Open the ${METHODS[method].browser}`);
    const rows = await rowsFor(ctx, device);
    await capture(ctx, `What "${device}" announced`);
    const row = rows[0] ?? [];
    return { device, shown: row.length >= 3 && row.every((cell) => cell.length > 0), row };
  },
};

export const verbsMeta = {
  openBrowser: { title: 'Open what a discovery method found' },
  deviceFound: { title: 'Look for the device among what was found' },
  matchedIntegration: { title: 'Read which integration the device matched' },
  foundButUnmatched: { title: 'Check the device was found but not matched' },
  whatItAnnounced: { title: 'Read what the device announced' },
};

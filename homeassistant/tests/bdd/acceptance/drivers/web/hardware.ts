import type { VerbContext } from '@sageox/attest';

import { capture, goto, press, target, type, until, waitFor } from './home.js';

// Settings > System > Hardware on Home Assistant OS: the Overview tab (the
// board, live processor and memory use) and the System hardware tab (every
// device the Supervisor sees). Only the `supervised` slot has a board and a
// Supervisor; the containers show neither.
//
// The machine is scripts/haos.sh's QEMU VM: HA OS reports its board as
// generic-aarch64, and the USB stick plugged into it is a QEMU USB storage
// device with the serial below (set in scripts/haos.sh).

const OVERVIEW = 'ha-config-hardware-overview';
const ALL = 'ha-config-hardware-all';
const USB_STICK_SERIAL = 'ATTEST-USB-STICK';

interface Board {
  [key: string]: string | boolean | null;
  name: string | null;
  id: string | null;
}

interface Load {
  [key: string]: string | boolean | null;
  processor: string | null;
  memory: string | null;
}

export const verbs = {
  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await goto(ctx, '/config/hardware', 'Open Settings > System > Hardware');
    await waitFor(ctx, target('.board-info .primary-text', { within: OVERVIEW }), 'Wait for the board', 20_000);
    return { opened: true };
  },

  // The board card: its name and Home Assistant's id for it.
  async board(ctx: VerbContext): Promise<Board> {
    const watch = await until<Board>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('${OVERVIEW}')[0];
        const first = (css) => { const el = page ? ha.deepAll(css, page).find(ha.visible) : null; return el ? ha.text(el) : null; };
        const name = first('.board-info .primary-text');
        return { done: !!name, name, id: first('.board-info .secondary-text') };
      }`,
      'Read the board',
      10_000,
    );
    await capture(ctx, 'The board');
    return { name: watch.data?.name ?? null, id: watch.data?.id ?? null };
  },

  // The Processor and Memory cards' live values. HA draws "-" until the first
  // reading streams in (about a second), then e.g. "3%" and "1.1 GB / 4 GB".
  async load(ctx: VerbContext): Promise<Load & { live: boolean }> {
    const watch = await until<Load>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('${OVERVIEW}')[0];
        const cards = page ? ha.deepAll('ha-card', page).filter(ha.visible) : [];
        const value = (title) => {
          const card = cards.find((c) => ha.deepAll('.header .title', c).some((t) => ha.text(t) === title));
          const el = card ? ha.deepAll('.header .value', card)[0] : null;
          return el ? ha.text(el) : null;
        };
        const processor = value('Processor');
        const memory = value('Memory');
        const live = /^\\d+(\\.\\d+)?\\s?%$/.test(processor || '') && /GB\\s*\\/\\s*[\\d.]+\\s*GB/.test(memory || '');
        return { done: live, processor, memory };
      }`,
      'Wait for processor and memory readings',
      20_000,
    );
    await capture(ctx, 'Processor and memory');
    return { processor: watch.data?.processor ?? null, memory: watch.data?.memory ?? null, live: watch.satisfied };
  },

  // The stick scripts/haos.sh plugs in before HA OS boots. Nothing to do
  // but remember what to look for.
  async usbStickPluggedIn(ctx: VerbContext): Promise<{ serial: string }> {
    ctx.state.set('usbStick', USB_STICK_SERIAL);
    return { serial: USB_STICK_SERIAL };
  },

  async showAll(ctx: VerbContext): Promise<{ shown: boolean }> {
    const tab = target('a[href="/config/hardware/all"]', { within: 'hass-tabs-subpage' });
    await waitFor(ctx, tab, 'Wait for the System hardware tab');
    await press(ctx, tab, 'Choose System hardware');
    await waitFor(ctx, target('ha-data-table', { within: ALL }), 'Wait for the hardware list', 20_000);
    return { shown: true };
  },

  // Search the list the way a person scans it: type "usb", then look for a
  // row naming the stick (its by-id path carries the serial).
  async usbStickListed(ctx: VerbContext): Promise<{ listed: boolean; rows: string[] }> {
    const serial = String(ctx.state.get('usbStick') ?? USB_STICK_SERIAL);
    // The table draws two search boxes and hides one for the screen size.
    const search = target('input', { within: 'div[slot="header"] ha-input-search' });
    await waitFor(ctx, search, 'Wait for the search box');
    await type(ctx, search, 'usb', 'Search for "usb"');
    const watch = await until<{ rows: string[] }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('${ALL}')[0];
        const rows = page ? ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).map(ha.text) : [];
        return { done: rows.some((r) => r.includes(${JSON.stringify(serial)})), rows: rows.slice(0, 12) };
      }`,
      `Look for the USB stick (${serial})`,
      15_000,
    );
    await capture(ctx, 'The USB stick in the hardware list');
    return { listed: watch.satisfied, rows: watch.data?.rows ?? [] };
  },
};

export const verbsMeta = {
  open: { title: 'Open Hardware' },
  board: { title: 'Read the board' },
  load: { title: 'Read processor and memory use' },
  usbStickPluggedIn: { title: 'A USB stick is plugged in' },
  showAll: { title: 'Show all hardware' },
  usbStickListed: { title: 'Look for the USB stick' },
};

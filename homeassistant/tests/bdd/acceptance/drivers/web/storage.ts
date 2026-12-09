import type { VerbContext } from '@sageox/attest';

import { capture, goto, press, target, type, until, waitFor } from './home.js';
import { runTag } from './login.js';

// Settings > System > Storage on Home Assistant OS: the disk chart (how full
// the data disk is, and by what), Move data disk, and Additional storage
// (network shares and local disks the Supervisor mounts). Only the
// `supervised` slot has any of it.
//
// The network storage is scripts/haos.sh's NAS sidecar, a Samba server with
// guest shares. The VM's UI has no port field, so QEMU relays the VM's
// 10.0.2.100:445 to it; that address is what a person types as the server.
// The bigger disk is the blank 64 GiB NVMe drive scripts/haos.sh attaches.

const STORAGE = 'ha-config-section-storage';
const CHART = 'storage-breakdown-chart';
const MOUNT_DIALOG = 'dialog-mount-view';
const MOVE_DIALOG = 'dialog-move-datadisk';

export const NAS_SERVER = '10.0.2.100';
/** The NAS sidecar's shares (ha/haos/nas/smb.conf). */
export const NAS_SHARES = {
  // Roomy: backups and media.
  roomy: 'familynas',
  // A 100 MiB disk the NAS keeps 90 percent full.
  nearlyFull: 'nearlyfull',
} as const;
const NEARLY_FULL_PERCENT = 90;
const BIGGER_DISK_SERIAL = 'ATTEST-NVME-64G';

export type MountUsage = 'backup' | 'media' | 'share';

// Home Assistant names a mount's folder after it and allows only letters,
// digits and underscores (Supervisor RE_MOUNT_NAME); a person types
// "Family_NAS" for "Family NAS". The run tag keeps concurrent scenarios'
// mounts apart on the one VM.
function mountName(spoken: string): string {
  return `${spoken.trim().replace(/\W+/g, '_')}_${runTag()}`;
}

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must add it`);
  return value;
}

// Bidi isolates (U+2068/U+2069) wrap every number HA formats; strip them so
// "6 GB of 30.8 GB used" reads as typed.
const CLEAN = `(s) => (s || '').replace(/[\\u2068\\u2069]/g, '').replace(/\\s+/g, ' ').trim()`;

async function openStorage(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/config/storage', 'Open Settings > System > Storage');
  await waitFor(ctx, target('span.description', { within: CHART }), 'Wait for the disk chart', 30_000);
}

/** Add storage > a Samba share on the NAS, as a person fills the dialog. Returns the mount's name. */
export async function addNetworkStorage(ctx: VerbContext, spoken: string, share: string, usage: MountUsage): Promise<{ name: string; listed: boolean }> {
  const name = mountName(spoken);
  await openStorage(ctx);
  await press(ctx, target('ha-button', { text: 'Add storage', within: STORAGE }), 'Press Add storage');
  // `within` matches inside one shadow root, so it names the field itself;
  // only the open Add storage dialog draws these.
  const nameField = target('input', { within: 'wa-input[name="name"]' });
  await waitFor(ctx, nameField, 'Wait for the Add storage dialog');
  await type(ctx, nameField, name, `Name it "${name}"`);
  await press(ctx, target(`ha-radio-option[value="${usage}"]`, { within: MOUNT_DIALOG }), `Use it for ${usage}`);
  await press(ctx, target('ha-radio-option[value="cifs"]', { within: MOUNT_DIALOG }), 'Choose Samba/Windows (CIFS)');
  const server = target('input', { within: 'wa-input[name="server"]' });
  await waitFor(ctx, server, 'Wait for the server field');
  await type(ctx, server, NAS_SERVER, `Server ${NAS_SERVER}`);
  await type(ctx, target('input', { within: 'wa-input[name="share"]' }), share, `Remote share "${share}"`);
  await press(ctx, target('ha-progress-button', { text: 'Connect', within: MOUNT_DIALOG }), 'Press Connect');
  // The Supervisor mounts the share before the dialog closes; a refused
  // mount keeps the dialog open with its error instead.
  const listed = await mountRow(ctx, name, 'listed', 60_000);
  await capture(ctx, `"${name}" added`);
  return { name, listed: listed.found };
}

interface MountRow {
  [key: string]: string | number | boolean | null;
  found: boolean;
  address: string | null;
  usage: string | null;
  percent: number | null;
  warned: boolean;
}

/** The mount's row in Additional storage; `need: 'usage'` also waits for its usage bar. */
async function mountRow(ctx: VerbContext, name: string, need: 'listed' | 'usage', timeoutMs: number): Promise<MountRow> {
  const watch = await until<MountRow>(
    ctx,
    `(ha) => {
      const clean = ${CLEAN};
      const page = ha.deepAll('${STORAGE}')[0];
      const dialogOpen = ha.deepAll('${MOUNT_DIALOG}').some((d) => ha.deepAll('ha-dialog', d).some(ha.visible));
      const items = page ? ha.deepAll('ha-list-item', page).filter(ha.visible) : [];
      const item = items.find((i) => (clean(ha.text(i)) + ' ').startsWith(${JSON.stringify(name)} + ' '));
      const bar = item ? ha.deepAll('.mount-usage ha-bar', item)[0] : null;
      const usageText = item ? ha.deepAll('.mount-usage span', item).map((s) => clean(ha.text(s))).join(' ') : '';
      const address = item ? ha.deepAll('.mount-address', item).map((s) => clean(ha.text(s))).join(' ') : '';
      const percent = bar && typeof bar.value === 'number' ? Math.round(bar.value * 10) / 10 : null;
      const found = !!item && !dialogOpen;
      return {
        done: ${need === 'usage' ? 'found && percent !== null' : 'found'},
        found,
        address: address || null,
        usage: usageText || null,
        percent,
        warned: !!bar && (bar.classList.contains('target-warning') || bar.classList.contains('target-critical')),
      };
    }`,
    `Look for "${name}" in Additional storage`,
    timeoutMs,
  );
  return watch.data ?? { found: false, address: null, usage: null, percent: null, warned: false };
}

interface DiskChart {
  [key: string]: string | number | string[] | null;
  used: string | null;
  totalGb: number | null;
  parts: string[];
}

async function diskChart(ctx: VerbContext): Promise<DiskChart> {
  const watch = await until<DiskChart>(
    ctx,
    `(ha) => {
      const clean = ${CLEAN};
      const chart = ha.deepAll('${CHART}')[0];
      const used = chart ? ha.deepAll('span.description', chart).map((s) => clean(ha.text(s)))[0] || null : null;
      const parts = chart ? ha.deepAll('ul.legend span.label', chart).filter(ha.visible).map((s) => clean(ha.text(s))) : [];
      const total = used ? /of ([\\d.]+) (GB|TB)/.exec(used) : null;
      const totalGb = total ? Number(total[1]) * (total[2] === 'TB' ? 1000 : 1) : null;
      return { done: !!used && /used/.test(used) && parts.length > 1, used, totalGb, parts };
    }`,
    'Read the disk chart',
    20_000,
  );
  return watch.data ?? { used: null, totalGb: null, parts: [] };
}

export const verbs = {
  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openStorage(ctx);
    return { opened: true };
  },

  // "Storage: 6 GB of 30.8 GB used", and the legend naming what uses it
  // (System, Home Assistant, ... and Free space).
  async diskUsage(ctx: VerbContext): Promise<{ usedShown: boolean; byWhat: boolean; used: string | null; parts: string[] }> {
    const chart = await diskChart(ctx);
    await capture(ctx, 'How the disk is used');
    const users = chart.parts.filter((p) => !p.startsWith('Free space'));
    return {
      usedShown: !!chart.used && /^[\d.]+ \w+ of [\d.]+ \w+ used$/.test(chart.used),
      byWhat: users.length > 0 && chart.parts.some((p) => p.startsWith('Free space')),
      used: chart.used,
      parts: chart.parts,
    };
  },

  // Given: the share the NAS keeps 90 percent full, added for media.
  async haveNearlyFullNetworkStorage(ctx: VerbContext, body?: { name?: string; percent?: string }): Promise<{ added: boolean; name: string }> {
    const spoken = body?.name;
    if (!spoken) throw new Error('haveNearlyFullNetworkStorage needs the storage name');
    if (Number(body?.percent) !== NEARLY_FULL_PERCENT) {
      throw new Error(`The NAS sidecar keeps its share ${NEARLY_FULL_PERCENT} percent full, not ${String(body?.percent)} (ha/haos/nas/start.sh)`);
    }
    const { name, listed } = await addNetworkStorage(ctx, spoken, NAS_SHARES.nearlyFull, 'media');
    ctx.state.set(`nas:${spoken}`, name);
    return { added: listed, name };
  },

  // How full the share is: its row's bar and "{used} of {total} used".
  async networkStorageUsage(ctx: VerbContext, body?: { name?: string }): Promise<MountRow & { name: string; roundedPercent: number | null; usageShown: boolean }> {
    const spoken = body?.name ?? '';
    const name = remembered(ctx, `nas:${spoken}`, `network storage "${spoken}"`);
    const row = await mountRow(ctx, name, 'usage', 30_000);
    await capture(ctx, `How full "${name}" is`);
    return {
      ...row,
      name,
      roundedPercent: row.percent === null ? null : Math.round(row.percent),
      usageShown: /^[\d.]+ \w+ of [\d.]+ \w+ used$/.test(row.usage ?? ''),
    };
  },

  // Given: the NAS is up (scripts/haos.sh); remember which share this name means.
  async shareAvailable(ctx: VerbContext, body?: { name?: string }): Promise<{ share: string }> {
    const spoken = body?.name;
    if (!spoken) throw new Error('shareAvailable needs the share name');
    ctx.state.set(`share:${spoken}`, NAS_SHARES.roomy);
    return { share: NAS_SHARES.roomy };
  },

  async addShare(ctx: VerbContext, body?: { name?: string }): Promise<{ added: boolean; name: string }> {
    const spoken = body?.name ?? '';
    const share = ctx.state.get(`share:${spoken}`);
    const { name, listed } = await addNetworkStorage(ctx, spoken, typeof share === 'string' ? share : NAS_SHARES.roomy, 'share');
    ctx.state.set(`nas:${spoken}`, name);
    return { added: listed, name };
  },

  async networkStorageListed(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean; name: string; address: string | null }> {
    const spoken = body?.name ?? '';
    const name = remembered(ctx, `nas:${spoken}`, `network storage "${spoken}"`);
    await openStorage(ctx);
    const row = await mountRow(ctx, name, 'listed', 20_000);
    await capture(ctx, `"${name}" in Additional storage`);
    return { listed: row.found, name, address: row.address };
  },

  // Given: Move data disk offers the blank NVMe disk. It is offered once per
  // VM: after a move it holds the data (scripts/haos.sh reset brings it back).
  async biggerDiskAvailable(ctx: VerbContext): Promise<{ available: boolean; totalGb: number | null }> {
    await openStorage(ctx);
    const before = await diskChart(ctx);
    ctx.state.set('dataDiskTotalGb', String(before.totalGb ?? 0));
    await press(ctx, target('ha-button', { text: 'Move data disk', within: STORAGE }), 'Press Move data disk');
    const offered = await until<{ disks: string[] }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${MOVE_DIALOG}')[0];
        const disks = dialog && Array.isArray(dialog._disks) ? dialog._disks.map((d) => d.serial + ' ' + d.size) : null;
        return { done: disks !== null, disks: disks || [] };
      }`,
      'Wait for the disks Home Assistant offers',
      20_000,
    );
    await capture(ctx, 'Disks offered for the data');
    const available = (offered.data?.disks ?? []).some((d) => d.startsWith(BIGGER_DISK_SERIAL));
    await press(ctx, target('ha-button', { text: 'Cancel', within: MOVE_DIALOG }), 'Cancel for now');
    return { available, totalGb: before.totalGb };
  },

  // Move data disk > the NVMe disk > Move. HA OS copies the data and reboots
  // the whole machine; done once the frontend is back on a running HA.
  async moveDataToBiggerDisk(ctx: VerbContext): Promise<{ moved: boolean; wentAway: boolean; cameBack: boolean }> {
    await openStorage(ctx);
    await press(ctx, target('ha-button', { text: 'Move data disk', within: STORAGE }), 'Press Move data disk');
    const select = target('ha-picker-field', { within: MOVE_DIALOG });
    await waitFor(ctx, select, 'Wait for the disk choice', 20_000);
    await press(ctx, select, 'Open the disk choice');
    await press(ctx, target('ha-dropdown-item', { textIncludes: BIGGER_DISK_SERIAL, within: MOVE_DIALOG }), 'Choose the bigger (NVMe) disk');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Move', within: MOVE_DIALOG }), 'Press Move');
    // Copying a few GB and rebooting takes minutes; 15 covers a loaded host.
    const gone = await until(
      ctx,
      `() => { const root = document.querySelector('home-assistant'); return { done: !!(root && root.hass && root.hass.connected === false) }; }`,
      'Wait for Home Assistant OS to restart onto the new disk',
      15 * 60_000,
    );
    await capture(ctx, 'Moving the data');
    const back = await until(
      ctx,
      `(ha) => {
        const root = document.querySelector('home-assistant');
        const hass = root ? root.hass : undefined;
        const running = !!(hass && hass.connected && hass.config && hass.config.state === 'RUNNING');
        return { done: running && ha.deepAll('home-assistant-main').some(ha.visible) };
      }`,
      'Wait for Home Assistant to come back',
      15 * 60_000,
    );
    await capture(ctx, 'Home Assistant is back');
    return { moved: gone.satisfied && back.satisfied, wentAway: gone.satisfied, cameBack: back.satisfied };
  },

  // The disk chart's total grew to the bigger disk's size.
  async dataOnBiggerDisk(ctx: VerbContext): Promise<{ bigger: boolean; beforeGb: number; afterGb: number | null }> {
    const beforeGb = Number(remembered(ctx, 'dataDiskTotalGb', 'data disk size'));
    await openStorage(ctx);
    const after = await diskChart(ctx);
    await capture(ctx, 'The disk chart after the move');
    return { bigger: after.totalGb !== null && after.totalGb > beforeGb + 10, beforeGb, afterGb: after.totalGb };
  },
};

export const verbsMeta = {
  open: { title: 'Open Storage' },
  diskUsage: { title: 'Read how the disk is used' },
  haveNearlyFullNetworkStorage: { title: 'Have nearly full network storage' },
  networkStorageUsage: { title: 'Read how full the network storage is' },
  shareAvailable: { title: 'A network share is available' },
  addShare: { title: 'Add the network storage' },
  networkStorageListed: { title: 'Look for the network storage' },
  biggerDiskAvailable: { title: 'A bigger disk is available' },
  moveDataToBiggerDisk: { title: 'Move the data to the bigger disk' },
  dataOnBiggerDisk: { title: 'Check the data is on the bigger disk' },
};

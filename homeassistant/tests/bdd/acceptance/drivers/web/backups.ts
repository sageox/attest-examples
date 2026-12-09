import type { JsonValue, VerbContext } from '@sageox/attest';

import { attachDownload, capture, goto, observe, press, read, target, type, until, waitFor, waitForPath } from './home.js';
import { DOWNLOAD_NAME, downloadStarted, downloadedFiles, watchDownloads } from './logs.js';
import { appears, runTag } from './login.js';
import { performAction } from './settings.js';
import { NAS_SHARES, addNetworkStorage } from './storage.js';
import { removeDownloader, setUpDownloader } from './tools.js';

// Settings > System > Backups: the overview (Backup now, the encryption
// key), the list, one backup's page (download, contents, delete), and the
// settings (schedule, retention) and the This system location (encryption).
//
// Home Assistant asks an owner to set backups up (its Recommended setup:
// daily, keep 3, encrypted) before the first "Backup now"; a scenario that
// meets that screen completes it, the way the owner would.

const OVERVIEW = 'ha-config-backup-overview';
const BACKUPS = 'ha-config-backup-backups';
const DETAILS = 'ha-config-backup-details';
const SETTINGS = 'ha-config-backup-settings';
const ONBOARDING = 'ha-dialog-backup-onboarding';
const CONFIRM = 'dialog-box';
const LOCAL_AGENT = 'backup.local';
// What the browser saves the emergency kit as, while and after it downloads
// (frontend data/backup.ts geneateEmergencyKitFileName).
const EMERGENCY_KIT_NAME = /^(\.org\.chromium\.Chromium\.\w+|home_assistant_backup_emergency_kit.*\.txt)$/;

interface Backup {
  [key: string]: JsonValue;
  backup_id: string;
  name: string;
}

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must make it`);
  return value;
}

/** The backups Home Assistant lists right now, as the list page holds them. */
async function listedBackups(ctx: VerbContext, expectation: string, label: string, timeoutMs: number): Promise<{ satisfied: boolean; backups: Backup[] }> {
  const watch = await until<{ backups: Backup[] }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('${BACKUPS}')[0];
      const all = page && Array.isArray(page.backups) ? page.backups : null;
      const backups = (all || []).map((b) => ({ backup_id: String(b.backup_id), name: String(b.name) }));
      const names = backups.map((b) => b.name);
      // Drawn rows are what the person sees; the list is the same data.
      const rows = page ? ha.deepAll('.mdc-data-table__row', page).filter(ha.visible).map(ha.text) : [];
      return { done: all !== null && (${expectation}), backups, rows: rows.slice(0, 20) };
    }`,
    label,
    timeoutMs,
  );
  return { satisfied: watch.satisfied, backups: watch.data?.backups ?? [] };
}

/** Complete Home Assistant's backup setup if it asks for it; true when it did. */
async function setUpIfAsked(ctx: VerbContext): Promise<boolean> {
  await goto(ctx, '/config/backup/overview', 'Open Settings > System > Backups');
  await waitFor(ctx, target('ha-button[slot="fab"]', { within: OVERVIEW }), 'Wait for Backups', 20_000);
  const setup = target('ha-button', { text: 'Set up backups', within: 'ha-backup-overview-onboarding' });
  if (!(await appears(ctx, setup, 'Does Home Assistant ask to set up backups?', 3_000))) return false;
  // Another scenario on the shared instance may finish the setup between
  // seeing the card and pressing it; then there is nothing left to set up.
  try {
    await press(ctx, setup, 'Press Set up backups');
  } catch (error) {
    if (!(await appears(ctx, setup, 'Is setup still asked for?', 1_000))) return false;
    throw error;
  }
  const next = target('ha-button[slot="primaryAction"]', { text: 'Next', within: ONBOARDING });
  // The welcome step is skipped when started from this button; the key step remains.
  if (await appears(ctx, next, 'Wait for the setup', 10_000)) await press(ctx, next, 'Next (the encryption key)');
  const recommended = target('span[slot="headline"]', { text: 'Recommended', within: ONBOARDING });
  if (!(await appears(ctx, recommended, 'Wait for the setup choices', 5_000))) {
    await press(ctx, next, 'Next');
  }
  await press(ctx, recommended, 'Choose Recommended');
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${ONBOARDING}').some((d) => ha.deepAll('*', d).some((e) => e.tagName === 'WA-DIALOG' && e.open)) })`, 'Wait for the setup to save', 15_000);
  await capture(ctx, 'Backups set up');
  return true;
}

/** "Backup now" > Manual backup, named; returns the name it gave. */
async function manualBackup(ctx: VerbContext, base: string, attempt = 1, named: string | null = null): Promise<{ name: string; listed: boolean }> {
  const name = named ?? `${base} ${runTag()}`;
  await setUpIfAsked(ctx);
  await goto(ctx, '/config/backup/overview', 'Open Settings > System > Backups');
  const now = target('ha-button[slot="fab"]', { within: OVERVIEW });
  await waitFor(ctx, now, 'Wait for Backup now', 20_000);
  // One backup at a time: the button waits while another is being made.
  await until(ctx, `(ha) => ({ done: ha.deepAll('${OVERVIEW}').flatMap((o) => ha.deepAll('ha-button[slot="fab"]', o)).some((b) => !ha.disabled(b)) })`, 'Wait for Backup now to be free', 120_000);
  await press(ctx, now, 'Press Backup now');
  await press(ctx, target('span[slot="headline"]', { text: 'Manual backup', within: 'ha-dialog-new-backup' }), 'Choose Manual backup');
  const next = target('ha-button[slot="primaryAction"]', { text: 'Next', within: 'ha-dialog-generate-backup' });
  await waitFor(ctx, next, 'Wait for what to back up');
  await press(ctx, next, 'Next (the default data: settings and history)');
  const nameField = target('input', { within: 'ha-input[name="name"]' });
  await waitFor(ctx, nameField, 'Wait for the backup name');
  await type(ctx, nameField, name, `Name it "${name}"`);
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create backup', within: 'ha-dialog-generate-backup' }), 'Press Create backup');
  // Home Assistant makes one backup at a time: if another scenario's backup
  // started first, it says the backup could not be created.
  const answer = await until<{ refused: boolean }>(
    ctx,
    `(ha) => {
      const refused = ha.deepAll('${CONFIRM}').some((d) => ha.visible(d) || (d.shadowRoot && /could not|failed/i.test(d.shadowRoot.textContent || '') && ha.deepAll('ha-button', d).some(ha.visible)));
      const busy = ha.deepAll('${OVERVIEW}').flatMap((o) => ha.deepAll('ha-button[slot="fab"]', o)).some((b) => ha.disabled(b));
      return { done: refused || busy, refused };
    }`,
    'Wait for Home Assistant to start the backup',
    10_000,
  );
  if (answer.data?.refused) {
    await capture(ctx, 'Another backup was running');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: CONFIRM }), 'Close the message');
    return attempt < 3 ? manualBackup(ctx, base, attempt + 1, name) : { name, listed: false };
  }
  await goto(ctx, '/config/backup/backups', 'Open the backup list');
  const listed = await listedBackups(ctx, `names.includes(${JSON.stringify(name)})`, `Wait for "${name}" in the list`, 120_000);
  await capture(ctx, 'The backup list');
  return { name, listed: listed.satisfied };
}

async function openBackup(ctx: VerbContext, name: string): Promise<boolean> {
  await goto(ctx, '/config/backup/backups', 'Open the backup list');
  const listed = await listedBackups(ctx, `names.includes(${JSON.stringify(name)})`, `Wait for "${name}"`, 20_000);
  const id = listed.backups.find((b) => b.name === name)?.backup_id;
  if (!id) return false;
  // A row opens the backup's own page.
  await press(ctx, target('.mdc-data-table__row', { textIncludes: name, within: BACKUPS }), `Open "${name}"`);
  return waitForPath(ctx, `/config/backup/details/${id}$`, `Wait for "${name}"`, 15_000);
}

async function detailsMenu(ctx: VerbContext, item: string, label: string): Promise<void> {
  await press(ctx, target('ha-dropdown[slot="toolbar-icon"] > ha-icon-button[slot="trigger"]', { within: DETAILS }), 'Open the backup menu');
  await press(ctx, target(`ha-dropdown-item[value="${item}"]`, { within: DETAILS }), label);
}

/**
 * Pick an option of the first ha-select drawn directly by `host` (not by a
 * component nested in it), by the label the option shows.
 */
async function choose(ctx: VerbContext, host: string, label: string, what: string): Promise<void> {
  const mark = `select-${runTag()}`;
  const { found } = await read<{ found: boolean }>(
    ctx,
    `(ha) => {
      const owner = ha.deepAll(${JSON.stringify(host)}).find(ha.visible);
      const select = owner && owner.shadowRoot ? owner.shadowRoot.querySelector('ha-select') : null;
      if (select) select.setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      return { found: !!select };
    }`,
    `Find ${what}`,
  );
  if (!found) throw new Error(`No ${what} choice`);
  await press(ctx, target('ha-picker-field', { within: `[data-bdd-mark="${mark}"]` }), `Open ${what}`);
  await press(ctx, target('ha-dropdown-item', { text: label, within: `[data-bdd-mark="${mark}"]` }), `Choose ${label}`);
}

// --- A backup over the upload limit -----------------------------------------
//
// core#180502 broke uploading a backup over 16 MiB. A container's backup holds
// /config, a few MB, so the scenario grows it the way an owner keeps a big file
// there: Home Assistant's Downloader integration saves a firmware image from
// the suite's download site (ha/sidecars/mock_control.py /files/: random
// bytes, so the backup's compression cannot shrink them) into
// /config/downloads. Nothing large is committed, and only this scenario pays
// for it: it empties the file and removes the Downloader again before it ends.
// The Downloader is set up and removed with tools.ts's helpers, the way the
// other scenarios that use it do (download folder /config).

const DOWNLOAD_SITE = 'http://mock-control:8080/files';
const UPLOAD = 'ha-dialog-upload-backup';
const FIRMWARE_FOLDER = 'downloads';
// One name, not one per run: the scenario runs alone (@restart), and a run
// that stopped before emptying it is overwritten by the next.
const FIRMWARE_FILE = 'zigbee-stick-firmware.bin';
const MIB = 1024 * 1024;

/** Tools > Actions: the Downloader saves `mib` MiB from the download site as the firmware file, over any earlier copy. */
async function downloadFirmwareFile(ctx: VerbContext, mib: number): Promise<{ performed: boolean; error: string }> {
  const yaml = [
    'action: downloader.download_file',
    'data:',
    `  url: ${DOWNLOAD_SITE}/${FIRMWARE_FILE}?mib=${mib}`,
    `  subdir: ${FIRMWARE_FOLDER}`,
    `  filename: ${FIRMWARE_FILE}`,
    '  overwrite: true',
  ].join('\n');
  return performAction(ctx, yaml, `Download ${mib} MiB as ${FIRMWARE_FOLDER}/${FIRMWARE_FILE}`);
}

export const verbs = {
  async makeBackupNow(ctx: VerbContext): Promise<{ made: boolean; name: string }> {
    const { name, listed } = await manualBackup(ctx, 'Backup now');
    ctx.state.set('backup', name);
    return { made: listed, name };
  },

  async haveBackupNamed(ctx: VerbContext, body?: { name?: string }): Promise<{ made: boolean; name: string }> {
    const base = body?.name;
    if (!base) throw new Error('haveBackupNamed needs the backup name');
    const { name, listed } = await manualBackup(ctx, base);
    ctx.state.set(`backup:${base}`, name);
    ctx.state.set('backup', name);
    return { made: listed, name };
  },

  // Reads the list page afresh unless `inPlace` (after a reload).
  async listed(ctx: VerbContext, body?: { name?: string; expect?: string; inPlace?: string }): Promise<{ listed: boolean; name: string }> {
    const name = body?.name ? remembered(ctx, `backup:${body.name}`, `backup "${body.name}"`) : remembered(ctx, 'backup', 'backup');
    const want = body?.expect !== 'absent';
    if (body?.inPlace !== 'yes') await goto(ctx, '/config/backup/backups', 'Open the backup list');
    const has = `names.includes(${JSON.stringify(name)})`;
    const watch = await listedBackups(ctx, want ? has : `!${has}`, `Look for "${name}"`, 15_000);
    await capture(ctx, 'The backup list');
    return { listed: watch.backups.some((b) => b.name === name), name };
  },

  async download(ctx: VerbContext): Promise<{ started: boolean }> {
    const name = remembered(ctx, 'backup', 'backup');
    if (!(await openBackup(ctx, name))) throw new Error(`Could not open "${name}"`);
    // The page fetches the backup before it can offer it for download.
    await waitFor(ctx, target('ha-backup-details-summary', { within: DETAILS }), 'Wait for the backup to load', 20_000);
    const before = await watchDownloads(ctx);
    await detailsMenu(ctx, 'download', 'Choose Download');
    const started = (await downloadStarted(ctx, before, 'Wait for the download to start')) !== null;
    return { started };
  },

  // From the backup's own page, where the download was started: its menu >
  // Delete, confirmed. Home Assistant then shows the list without loading a
  // new page, which matters here: a page load cancels a download the browser
  // is still receiving (Chromium holds an HTTP download for an "insecure
  // download" answer while it arrives), and a large backup takes a moment.
  async deleteKeepingDownload(ctx: VerbContext): Promise<{ deleted: boolean; gone: boolean }> {
    const name = remembered(ctx, 'backup', 'backup');
    await detailsMenu(ctx, 'delete', 'Choose Delete');
    const confirm = target('ha-button[slot="primaryAction"]', { text: 'Delete', within: CONFIRM });
    await waitFor(ctx, confirm, 'Wait for "Delete backup"');
    await press(ctx, confirm, 'Confirm Delete');
    const deleted = await waitForPath(ctx, '/config/backup(/overview|/backups)?$', 'Wait to leave the deleted backup', 15_000);
    // Home Assistant lands on the overview; its "Show all backups" opens the
    // list in place, as a person would go on to it.
    const showAll = target('ha-button', { text: 'Show all backups', within: OVERVIEW });
    if (await appears(ctx, showAll, 'Is this the backup overview?', 5_000)) await press(ctx, showAll, 'Press Show all backups');
    const gone = await listedBackups(ctx, `!names.includes(${JSON.stringify(name)})`, `Wait for "${name}" to leave the list`, 15_000);
    await capture(ctx, 'The backup list without it');
    return { deleted, gone: gone.satisfied };
  },

  // On the backup list as the delete left it (no page load, see above): its
  // menu > Upload backup, the file the browser downloaded (waited for until
  // it stops growing), Upload backup. core#180502 made this fail for files
  // over 16 MiB with a request body size error, shown in the dialog.
  async uploadLargeDownload(ctx: VerbContext, body?: { mib?: string }): Promise<{ uploaded: boolean; bytes: number | null; larger: boolean; error: string | null }> {
    const mib = Number(body?.mib);
    if (!Number.isFinite(mib)) throw new Error(`uploadLargeDownload needs a size in MiB, not "${String(body?.mib)}"`);
    const name = remembered(ctx, 'backup', 'backup');
    const menu = target('div[slot="toolbar-icon"] ha-icon-button[slot="trigger"]', { within: BACKUPS });
    await waitFor(ctx, menu, 'Wait for the backup list', 20_000);
    await press(ctx, menu, 'Open the backup list menu');
    await press(ctx, target('ha-dropdown-item[value="upload_backup"]', { within: BACKUPS }), 'Choose Upload backup');
    const pick = target('ha-button', { text: 'Select backup file', within: UPLOAD });
    await waitFor(ctx, pick, 'Wait for the upload dialog');
    // Named as a person's browser saves it: HA refuses anything not *.tar.
    const file = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.tar`;
    const { bytes } = await attachDownload(ctx, pick, file, 'Choose the downloaded backup file');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Upload backup', within: UPLOAD }), 'Press Upload backup');
    // Done when the dialog closes; an error stays in it as an alert. Tens of
    // MB from the session browser take longer than the usual few.
    const answer = await until<{ closed: boolean; error: string | null }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${UPLOAD}')[0];
        const open = !!dialog && ha.deepAll('ha-button[slot="primaryAction"]', dialog).some(ha.visible);
        const alert = dialog ? ha.deepAll('ha-alert', dialog).find(ha.visible) : null;
        const error = alert ? ha.text(alert) || (alert.shadowRoot ? alert.shadowRoot.textContent.trim() : '') : null;
        return { done: !open || !!error, closed: !open, error };
      }`,
      'Wait for the upload to finish',
      180_000,
    );
    await capture(ctx, 'After the upload');
    return { uploaded: answer.data?.closed === true && !answer.data?.error, bytes, larger: bytes !== null && bytes > mib * MIB, error: answer.data?.error ?? null };
  },

  // A firmware image of `mib` MiB, downloaded by Home Assistant into its
  // configuration folder (the Downloader set up first, unless it is).
  async downloadFirmware(ctx: VerbContext, body?: { mib?: string }): Promise<{ downloader: boolean; performed: boolean; error: string }> {
    const mib = Number(body?.mib);
    if (!Number.isInteger(mib) || mib < 1) throw new Error(`downloadFirmware needs a whole number of MiB, not "${String(body?.mib)}"`);
    const downloader = await setUpDownloader(ctx);
    const done = await downloadFirmwareFile(ctx, mib);
    return { downloader: downloader.ready, ...done };
  },

  // The same file downloaded again as an empty one (nothing in Home
  // Assistant deletes a file), then the Downloader removed: later backups on
  // this instance stay small, and the integrations are as the fixture starts.
  async emptyFirmware(ctx: VerbContext): Promise<{ performed: boolean; error: string; downloaderRemoved: boolean }> {
    const done = await downloadFirmwareFile(ctx, 0);
    return { ...done, downloaderRemoved: await removeDownloader(ctx) };
  },

  async downloadedFile(ctx: VerbContext): Promise<{ downloaded: boolean; size: string | null; notEmpty: boolean }> {
    const { files } = await downloadedFiles(ctx, DOWNLOAD_NAME);
    const file = files[0];
    // Chromium writes sizes as "3.2 MB", "512 B"; anything but zero bytes has content.
    const notEmpty = !!file && !!file.size && !/^0(\.0+)?\s*B$/.test(file.size);
    return { downloaded: !!file, size: file?.size ?? null, notEmpty };
  },

  // What the backup holds, as its own page lists it.
  async contents(ctx: VerbContext): Promise<{ shown: boolean; items: string[]; settings: boolean; history: boolean }> {
    const name = remembered(ctx, 'backup', 'backup');
    if (!(await openBackup(ctx, name))) throw new Error(`Could not open "${name}"`);
    const watch = await until<{ items: string[] }>(
      ctx,
      `(ha) => {
        const picker = ha.deepAll('ha-backup-data-picker').find(ha.visible);
        // Each item's label is drawn inside its own component; its label property is the text shown.
        const items = picker ? ha.deepAll('ha-backup-formfield-label', picker).filter(ha.visible).map((l) => String(l.label || '')).filter(Boolean) : [];
        return { done: items.length > 0, items: [...new Set(items)].slice(0, 20) };
      }`,
      'Read what the backup contains',
      15_000,
    );
    await capture(ctx, 'What the backup contains');
    const items = watch.data?.items ?? [];
    // "Settings and history" when the database is in it.
    return { shown: watch.satisfied, items, settings: items.some((i) => /Settings/i.test(i)), history: items.some((i) => /history/i.test(i)) };
  },

  async delete(ctx: VerbContext, body?: { name?: string }): Promise<{ deleted: boolean }> {
    const base = body?.name;
    if (!base) throw new Error('delete needs the backup name');
    const name = remembered(ctx, `backup:${base}`, `backup "${base}"`);
    if (!(await openBackup(ctx, name))) throw new Error(`Could not open "${name}"`);
    await detailsMenu(ctx, 'delete', 'Choose Delete');
    const confirm = target('ha-button[slot="primaryAction"]', { text: 'Delete', within: CONFIRM });
    await waitFor(ctx, confirm, 'Wait for "Delete backup"');
    await press(ctx, confirm, 'Confirm Delete');
    // After a delete Home Assistant leaves the backup's page for Backups.
    const back = await waitForPath(ctx, '/config/backup(/overview|/backups)?$', 'Wait to leave the deleted backup', 15_000);
    return { deleted: back };
  },

  // The backup's page > Restore, with what it offers (settings and
  // history), confirmed. Home Assistant then stops, puts the backup in place
  // and starts again; the step watches it go and come back. Only for a
  // backup this scenario made: a restore replaces every account and setting
  // with the backup's. Tag the scenario @restart.
  async restore(ctx: VerbContext): Promise<{ started: boolean; wentAway: boolean; cameBack: boolean }> {
    const name = remembered(ctx, 'backup', 'backup');
    if (!(await openBackup(ctx, name))) throw new Error(`Could not open "${name}"`);
    await waitFor(ctx, target('ha-backup-details-summary', { within: DETAILS }), 'Wait for the backup to load', 20_000);
    // Nothing is picked to restore at first: tick Home Assistant (its settings
    // and history together).
    await press(ctx, target('ha-checkbox#homeassistant', { within: 'ha-backup-details-restore' }), 'Choose to restore Home Assistant (settings and history)');
    await press(ctx, target('ha-button', { text: 'Restore', within: 'ha-backup-details-restore' }), 'Press Restore');
    const dialog = 'ha-dialog-restore-backup';
    const confirm = target('ha-button[slot="primaryAction"]', { text: 'Restore', within: dialog });
    await waitFor(ctx, confirm, 'Wait for "Restore backup"', 15_000);
    await press(ctx, confirm, 'Confirm Restore');
    const started = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('${dialog}').some((d) => /Restoring backup|Restarting Home Assistant/.test(d.shadowRoot ? d.shadowRoot.textContent || '' : '')) || !(document.querySelector('home-assistant') || {}).hass?.connected })`,
      'Wait for the restore to start',
      30_000,
    );
    await capture(ctx, 'Restoring');
    // Restoring a small backup and starting again takes well under a minute;
    // 240 s leaves room for a host running other instances.
    const gone = await until(ctx, `() => { const r = document.querySelector('home-assistant'); return { done: !!(r && r.hass && r.hass.connected === false) }; }`, 'Wait for Home Assistant to stop', 60_000);
    const back = await until(ctx, USABLE, 'Wait for Home Assistant to start again', 240_000);
    await capture(ctx, 'Home Assistant after the restore');
    const result = { started: started.satisfied, wentAway: gone.satisfied, cameBack: back.satisfied };
    ctx.state.set('restore', JSON.stringify(result));
    return result;
  },

  // Before restoring: the automation this scenario saved is gone, from the
  // automation list and from Home Assistant's own record (REST, read-only).
  // An empty list shows HA's "Start automating" page instead of a table.
  async automationGone(ctx: VerbContext): Promise<{ listed: boolean; inHomeAssistant: boolean; name: string }> {
    const name = remembered(ctx, 'automationName', 'automation');
    await goto(ctx, '/config/automation/dashboard', 'Open Automations');
    const page = await until<{ listed: boolean }>(
      ctx,
      `(ha) => {
        const picker = ha.deepAll('ha-automation-picker')[0];
        const rows = picker ? ha.deepAll('.mdc-data-table__row[role="row"]', picker).filter(ha.visible).map(ha.text) : [];
        const empty = !!picker && /Start automating/.test(picker.shadowRoot ? picker.shadowRoot.textContent || '' : '');
        return { done: empty || rows.length > 0, listed: rows.some((r) => r.includes(${JSON.stringify(name)})) };
      }`,
      'Read the automation list',
      15_000,
    );
    await capture(ctx, 'The automation list');
    const record = await observe<{ found: boolean }>(
      ctx,
      '/api/states',
      `(states) => ({ done: !states.some((s) => s.entity_id.startsWith('automation.') && s.attributes.friendly_name === ${JSON.stringify(name)}), found: states.some((s) => s.entity_id.startsWith('automation.') && s.attributes.friendly_name === ${JSON.stringify(name)}) })`,
      'Read the automations Home Assistant has',
    );
    return { listed: page.data?.listed === true, inHomeAssistant: record.data?.found !== false, name };
  },

  // --- Home Assistant OS: network storage as a backup location ---

  // Given: the NAS share added through Storage > Add storage, for backups.
  async haveNetworkLocation(ctx: VerbContext): Promise<{ added: boolean; name: string }> {
    const { name, listed } = await addNetworkStorage(ctx, 'Family NAS', NAS_SHARES.roomy, 'backup');
    ctx.state.set('backupMount', name);
    return { added: listed, name };
  },

  // Backups > Settings > Locations: turn the network storage on.
  async chooseNetworkLocation(ctx: VerbContext): Promise<{ chosen: boolean; name: string }> {
    const name = remembered(ctx, 'backupMount', 'network storage location');
    await setUpIfAsked(ctx);
    await goto(ctx, '/config/backup/settings', 'Open the backup settings');
    const agents = 'ha-backup-config-agents';
    // A mount's location id is "hassio.<mount name>".
    const toggle = target(`ha-switch[id$=".${name}"]`, { within: agents });
    await waitFor(ctx, toggle, `Wait for "${name}" among the locations`, 30_000);
    const isOn = `(ha) => ({ done: ha.deepAll('${agents}').flatMap((a) => ha.deepAll('ha-switch', a)).some((t) => String(t.id).endsWith(${JSON.stringify(`.${name}`)}) && t.checked) })`;
    const already = await until(ctx, isOn, `Is "${name}" on already?`, 1_000);
    if (!already.satisfied) await press(ctx, toggle, `Turn on "${name}"`);
    const on = await until(ctx, isOn, `Wait for "${name}" to be on`, 10_000);
    await capture(ctx, 'Backup locations');
    return { chosen: on.satisfied, name };
  },

  // The backup's page lists the location, without "Backup failed".
  async storedAt(ctx: VerbContext, body?: { where?: string }): Promise<{ stored: boolean; location: string; locations: string[] }> {
    const name = remembered(ctx, 'backup', 'backup');
    const location = body?.where === 'network' ? remembered(ctx, 'backupMount', 'network storage location') : 'This system';
    if (!(await openBackup(ctx, name))) throw new Error(`Could not open "${name}"`);
    const watch = await until<{ locations: string[]; stored: boolean }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('${DETAILS}')[0];
        const rows = page ? ha.deepAll('ha-list-item-base', page).filter(ha.visible) : [];
        const read = rows.map((r) => ({
          name: ha.deepAll('[slot="headline"]', r).map(ha.text).join(' '),
          failed: ha.deepAll('[slot="supporting-text"]', r).some((t) => /Backup failed/.test(ha.text(t))),
        }));
        const stored = read.some((l) => l.name === ${JSON.stringify(location)} && !l.failed);
        return { done: stored, stored, locations: read.map((l) => l.name + (l.failed ? ' (failed)' : '')) };
      }`,
      `Look for "${location}" among the backup's locations`,
      30_000,
    );
    await capture(ctx, "The backup's locations");
    return { stored: watch.satisfied, location, locations: watch.data?.locations ?? [] };
  },

  // A backup made since an earlier step began (an update's backup first).
  async newBackupSince(ctx: VerbContext): Promise<{ found: boolean; name: string | null }> {
    const since = Number(remembered(ctx, 'backupsAfter', 'start of the update'));
    await goto(ctx, '/config/backup/backups', 'Open the backup list');
    const watch = await until<{ name: string | null }>(
      ctx,
      `(ha) => {
        const page = ha.deepAll('${BACKUPS}')[0];
        const all = page && Array.isArray(page.backups) ? page.backups : [];
        // A minute of slack for the VM's clock against this browser's.
        const fresh = all.filter((b) => Date.parse(b.date) >= ${since} - 60000);
        return { done: fresh.length > 0, name: fresh.length ? String(fresh[0].name) : null };
      }`,
      'Look for a new backup',
      60_000,
    );
    await capture(ctx, 'The backup list');
    return { found: watch.satisfied, name: watch.data?.name ?? null };
  },

  // --- Automatic backups ---

  async scheduleDailyKeepThree(ctx: VerbContext): Promise<{ set: boolean }> {
    await setUpIfAsked(ctx);
    await goto(ctx, '/config/backup/settings', 'Open the backup settings');
    const schedule = 'ha-backup-config-schedule';
    await waitFor(ctx, target('ha-picker-field', { within: schedule }), 'Wait for the schedule', 20_000);
    await choose(ctx, schedule, 'Daily', 'how often');
    await waitFor(ctx, target('ha-backup-config-retention', { within: schedule }), 'Wait for retention');
    await choose(ctx, 'ha-backup-config-retention', '3 backups', 'how many to keep');
    const saved = await until(ctx, `(ha) => ({ done: ${SCHEDULE_SHOWN}(ha).daily && ${SCHEDULE_SHOWN}(ha).keepThree })`, 'Wait for the schedule to apply', 10_000);
    return { set: saved.satisfied };
  },

  // This system's backups encrypted, and the key saved as the emergency kit.
  async encryptAndSaveKey(ctx: VerbContext): Promise<{ encrypted: boolean; kitDownloaded: boolean; kitSize: string | null }> {
    await goto(ctx, `/config/backup/location/${LOCAL_AGENT}`, 'Open the This system backup location');
    const on = target('ha-button', { text: 'Turn on', within: 'ha-config-backup-location' });
    const off = target('ha-button', { text: 'Turn off', within: 'ha-config-backup-location' });
    await until(ctx, `(ha) => ({ done: ha.deepAll('ha-config-backup-location').flatMap((l) => ha.deepAll('ha-button', l)).some((b) => ha.visible(b) && /^Turn (on|off)$/.test(ha.text(b))) })`, 'Wait for the encryption setting', 20_000);
    if (await appears(ctx, on, 'Is encryption off?', 1_000)) await press(ctx, on, 'Turn on encryption');
    const encrypted = await appears(ctx, off, 'Wait for encryption to be on', 10_000);
    await goto(ctx, '/config/backup/overview', 'Open Backups');
    const kit = target('ha-button', { text: 'Download', within: 'ha-backup-config-encryption-key' });
    await waitFor(ctx, kit, 'Wait for the encryption key', 20_000);
    const before = await watchDownloads(ctx);
    await press(ctx, kit, 'Download the emergency kit');
    const started = (await downloadStarted(ctx, before, 'Wait for the emergency kit download')) !== null;
    // The kit is a .txt, which DOWNLOAD_NAME (logs and backup archives) does
    // not match once Chromium renames it from its temporary name.
    const { files } = started ? await downloadedFiles(ctx, EMERGENCY_KIT_NAME) : { files: [] };
    const file = files[0];
    return { encrypted, kitDownloaded: !!file, kitSize: file?.size ?? null };
  },

  async scheduleShown(ctx: VerbContext, body?: { inPlace?: string }): Promise<{ daily: boolean; keepThree: boolean; schedule: string; retention: string }> {
    if (body?.inPlace !== 'yes') await goto(ctx, '/config/backup/settings', 'Open the backup settings');
    const watch = await until<{ daily: boolean; keepThree: boolean; schedule: string; retention: string }>(
      ctx,
      `(ha) => { const s = ${SCHEDULE_SHOWN}(ha); return { ...s, done: s.loaded }; }`,
      'Read the schedule',
      15_000,
    );
    await capture(ctx, 'The automatic backup schedule');
    return { daily: watch.data?.daily === true, keepThree: watch.data?.keepThree === true, schedule: watch.data?.schedule ?? '', retention: watch.data?.retention ?? '' };
  },
};

// The frontend is usable again: connected to a running Home Assistant that
// knows who is signed in, with the app drawn.
const USABLE = `(ha) => {
  const root = document.querySelector('home-assistant');
  const hass = root ? root.hass : undefined;
  const ok = !!(hass && hass.connected && hass.config && hass.config.state === 'RUNNING' && hass.user) && ha.deepAll('home-assistant-main').some(ha.visible);
  return { done: ok };
}`;

// What the settings page's schedule shows: how often, and how many it keeps.
// A picker field draws its value in its own shadow root.
const SCHEDULE_SHOWN = `((ha) => {
  const shown = (f) => ((f.shadowRoot ? f.shadowRoot.textContent : f.textContent) || '').replace(/\\s+/g, ' ').trim();
  const schedule = ha.deepAll('ha-backup-config-schedule').find(ha.visible);
  const fields = schedule ? ha.deepAll('ha-picker-field', schedule).filter(ha.visible).map(shown) : [];
  const retention = schedule ? ha.deepAll('ha-backup-config-retention', schedule).flatMap((r) => ha.deepAll('ha-picker-field', r)).filter(ha.visible).map(shown).join(' ') : '';
  return { loaded: fields.length > 0, schedule: fields.join(' | '), retention, daily: fields.some((f) => /Daily/.test(f)), keepThree: /3 backups/.test(retention) };
})`;

export const verbsMeta = {
  downloadFirmware: { title: 'Download a large firmware file into the configuration folder' },
  emptyFirmware: { title: 'Empty the downloaded firmware file and remove the Downloader' },
  deleteKeepingDownload: { title: 'Delete the backup from Home Assistant, keeping the downloaded file' },
  uploadLargeDownload: { title: 'Upload the large backup file the browser downloaded' },
  haveNetworkLocation: { title: 'Have a network storage location for backups' },
  chooseNetworkLocation: { title: 'Choose the network storage for backups' },
  storedAt: { title: 'Check where the backup is stored' },
  newBackupSince: { title: 'Look for a new backup' },
  automationGone: { title: 'Check the automation is gone' },
  restore: { title: 'Restore the backup' },
  makeBackupNow: { title: 'Make a backup now' },
  haveBackupNamed: { title: 'Make a named backup' },
  listed: { title: 'Look for the backup in the list' },
  download: { title: 'Download the backup' },
  downloadedFile: { title: 'Check the downloaded file' },
  contents: { title: 'Read what the backup contains' },
  delete: { title: 'Delete the backup' },
  scheduleDailyKeepThree: { title: 'Schedule daily backups, keeping 3' },
  encryptAndSaveKey: { title: 'Encrypt backups and save the key' },
  scheduleShown: { title: 'Read the automatic backup schedule' },
};

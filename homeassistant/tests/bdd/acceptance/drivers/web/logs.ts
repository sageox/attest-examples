import type { VerbContext, WebAction } from '@sageox/attest';

import { capture, goto, press, read, target, type, until, waitFor } from './home.js';
import { appears, runTag } from './login.js';
import { performActionYaml } from './tools.js';

// Settings > System > Logs: the condensed list of what Home Assistant logged,
// one entry's full detail, the full log file to download, and Clear.

const LOGS = 'ha-config-logs';
const CARD = 'system-log-card';
const DETAIL = 'dialog-system-log-detail';

// Where the session browser's downloads land. Its HOME has no Downloads
// folder, so Chromium writes to /tmp; and because Home Assistant is served
// over plain HTTP, it holds each download under its in-progress name
// (.org.chromium.Chromium.XXXXXX) waiting for the "insecure download" answer
// a headless browser cannot give. Those bytes are the file Home Assistant
// served, so they are what is checked. Chromium draws a file:// folder as a
// table of name and size.
const DOWNLOAD_DIRS = ['/tmp/'];
export const DOWNLOAD_NAME = /^(\.org\.chromium\.Chromium\.\w+|.+\.(log|tar))$/;

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must log it`);
  return value;
}

/** The message this scenario logged for `text`: unique per run, and long on purpose. */
function loggedFor(ctx: VerbContext, text: string): { first: string; full: string } {
  return JSON.parse(remembered(ctx, `logged:${text}`, `error mentioning "${text}"`)) as { first: string; full: string };
}

async function openLogs(ctx: VerbContext): Promise<boolean> {
  await goto(ctx, '/config/logs', 'Open Settings > System > Logs');
  return appears(ctx, target(CARD, { within: LOGS }), 'Wait for the logs', 20_000);
}

/** Entries the condensed list shows now (first lines only, as drawn). */
function listedProjection(expectation: string): string {
  return `(ha) => {
    const card = ha.deepAll('${CARD}')[0];
    const entries = card ? ha.deepAll('ha-list-item', card).filter(ha.visible).map((item) => ha.text(item)) : [];
    const loaded = !!card && !ha.deepAll('ha-spinner', card).some(ha.visible);
    return { entries: entries.slice(0, 50), loaded, done: loaded && (${expectation}) };
  }`;
}

/**
 * Watch for the page starting a download. Home Assistant starts one by
 * dispatching a click on a temporary <a download> it builds
 * (src/util/file_download.ts), after a websocket round trip to sign the URL;
 * leaving the page before that click would mean no download at all. A
 * capture-phase listener only records the click; it never stops or replays
 * it. Returns how many downloads the page had started before.
 */
export async function watchDownloads(ctx: VerbContext): Promise<number> {
  const { count } = await read<{ count: number }>(
    ctx,
    `() => {
      if (!window.__bddDownloads) {
        window.__bddDownloads = [];
        window.addEventListener('click', (event) => {
          const link = event.target;
          if (link instanceof HTMLAnchorElement && link.hasAttribute('download')) window.__bddDownloads.push(link.getAttribute('download') || '');
        }, true);
      }
      return { count: window.__bddDownloads.length };
    }`,
    'Watch for a download to start',
  );
  return count;
}

/** Wait until the page has started a download after `before`; returns its file name. */
export async function downloadStarted(ctx: VerbContext, before: number, label: string): Promise<string | null> {
  const started = await until<{ name: string | null }>(
    ctx,
    `() => { const d = window.__bddDownloads || []; return { done: d.length > ${before}, name: d.length > ${before} ? d[d.length - 1] : null }; }`,
    label,
    15_000,
  );
  return started.data?.name ?? null;
}

/** Navigate the session browser itself (a file:// folder or file), outside Home Assistant. */
async function gotoLocal(ctx: VerbContext, url: string, label: string): Promise<boolean> {
  const action: WebAction = { executor: 'web', kind: 'goto', payload: { path: url, timeoutMs: 15_000, label } };
  const outcome = await ctx.dispatch(action);
  return outcome.status === 'completed';
}

// A file:// folder listing is a static page, so a download still being
// written shows its size only on a fresh load. Each attempt reloads it; the
// download HA started keeps running meanwhile. 20 loads cover a few MB.
const LISTING_ATTEMPTS = 20;

/**
 * The files matching `pattern` in the browser's download folder, once one of
 * them has content (a download in flight lists as 0 B until its bytes land).
 */
export async function downloadedFiles(ctx: VerbContext, pattern: RegExp): Promise<{ dir: string | null; files: { name: string; size: string }[] }> {
  for (const dir of DOWNLOAD_DIRS) {
    let last: { name: string; size: string }[] | null = null;
    for (let attempt = 1; attempt <= LISTING_ATTEMPTS; attempt += 1) {
      if (!(await gotoLocal(ctx, `file://${dir}`, attempt === 1 ? `Open ${dir}` : `Look at ${dir} again`))) break;
      const listing = await read<{ files: { name: string; size: string }[]; listed: boolean }>(
        ctx,
        `() => {
          const rows = [...document.querySelectorAll('#tbody tr')];
          const files = rows.map((row) => {
            const link = row.querySelector('a.icon.file');
            const size = row.querySelector('td.detailsColumn');
            return link ? { name: link.textContent.trim(), size: size ? size.textContent.trim() : '' } : null;
          }).filter(Boolean);
          return { files, listed: !!document.querySelector('#tbody') };
        }`,
        `Read ${dir}`,
      );
      if (!listing.listed) break;
      last = listing.files.filter((f) => pattern.test(f.name));
      if (last.some((f) => f.size !== '' && !/^0(\.0+)?\s*B$/.test(f.size))) break;
    }
    if (last !== null) {
      await capture(ctx, `The browser's download folder (${dir})`);
      return { dir, files: last };
    }
  }
  return { dir: null, files: [] };
}

export const verbs = {
  // system_log.write from Tools > Actions: what an integration does when it
  // logs an error. The first line names the problem; the rest is the kind of
  // detail the condensed list cuts off.
  async logError(ctx: VerbContext, body?: { text?: string }): Promise<{ logged: boolean; error: string | null }> {
    const text = body?.text;
    if (!text) throw new Error('logError needs the text the error mentions');
    const tag = runTag();
    const first = `${text} (${tag})`;
    const detail = 'the sensor stopped answering after three retries; last seen at the back door, battery 4 percent, signal -91 dBm, next retry in 300 seconds, check the mesh repeater near the garage';
    const full = `${first}: ${detail}`;
    const outcome = await performActionYaml(
      ctx,
      ['action: system_log.write', 'data:', `  message: "${full}"`, '  level: error', '  logger: bdd.porch', ''].join('\n'),
      `Log the error "${first}"`,
    );
    ctx.state.set(`logged:${text}`, JSON.stringify({ first, full }));
    ctx.state.set('loggedLatest', text);
    return { logged: outcome.ran, error: outcome.error };
  },

  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    return { opened: await openLogs(ctx) };
  },

  async search(ctx: VerbContext, body?: { text?: string }): Promise<{ searched: boolean }> {
    const text = body?.text;
    if (!text) throw new Error('search needs the text');
    // The toolbar's search; the integration filter pane has a search of its own.
    const box = target('input', { within: 'ha-input-search[appearance="outlined"]' });
    await waitFor(ctx, box, 'Wait for Search logs');
    await type(ctx, box, text, `Search for "${text}"`);
    return { searched: true };
  },

  async openEntry(ctx: VerbContext): Promise<{ opened: boolean }> {
    const { first } = loggedFor(ctx, remembered(ctx, 'loggedLatest', 'logged error'));
    const entry = target('ha-list-item', { textIncludes: first, within: CARD });
    await waitFor(ctx, entry, 'Wait for the entry this scenario logged', 15_000);
    await press(ctx, entry, 'Open the entry');
    const opened = await appears(ctx, target('.contents', { within: DETAIL }), 'Wait for the entry details', 10_000);
    return { opened };
  },

  // The condensed list shows the entry (when `expect` is absent: shows it no
  // more, waited for, after a fresh load of the page).
  async entryListed(ctx: VerbContext, body?: { text?: string; expect?: string }) {
    const text = body?.text;
    if (!text) throw new Error('entryListed needs the text');
    const { first } = loggedFor(ctx, text);
    const wantListed = body?.expect !== 'absent';
    if (!wantListed) await openLogs(ctx);
    const has = `entries.some((e) => e.includes(${JSON.stringify(first)}))`;
    const watch = await until<{ entries: string[]; loaded: boolean }>(ctx, listedProjection(wantListed ? has : `!${has}`), `Look for "${first}" in the logs`, 15_000);
    await capture(ctx, 'The logs');
    return { loaded: watch.data?.loaded === true, listed: (watch.data?.entries ?? []).some((e) => e.includes(first)) };
  },

  // The detail dialog shows the whole message, not the one cut-off line.
  async fullEntry(ctx: VerbContext): Promise<{ complete: boolean; cutOffInList: boolean }> {
    const { first, full } = loggedFor(ctx, remembered(ctx, 'loggedLatest', 'logged error'));
    const shown = await read<{ detail: string; listLine: string; listClipped: boolean }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${DETAIL}')[0];
        const contents = dialog ? ha.deepAll('.contents', dialog).filter(ha.visible).map(ha.text).join('\\n') : '';
        const card = ha.deepAll('${CARD}')[0];
        const item = card ? ha.deepAll('ha-list-item', card).find((i) => ha.text(i).includes(${JSON.stringify(first)})) : null;
        // A list line is cut off when its text is wider than the box drawing it.
        const line = item ? ha.deepAll('*', item).find((el) => el.childElementCount === 0 && (el.textContent || '').includes(${JSON.stringify(first)})) : null;
        return { detail: contents, listLine: item ? ha.text(item) : '', listClipped: !!line && line.scrollWidth > line.clientWidth };
      }`,
      'Read the entry in full',
    );
    await capture(ctx, 'The entry in full');
    return { complete: shown.detail.includes(full), cutOffInList: shown.listClipped || !shown.listLine.includes(full) };
  },

  async downloadFullLog(ctx: VerbContext): Promise<{ started: boolean; name: string | null }> {
    await openLogs(ctx);
    const before = await watchDownloads(ctx);
    await press(ctx, target('button[aria-label="Download logs"]', { within: CARD }), 'Press Download logs');
    const name = await downloadStarted(ctx, before, 'Wait for the download to start');
    return { started: name !== null, name };
  },

  async logFileMentions(ctx: VerbContext, body?: { text?: string }): Promise<{ downloaded: boolean; dir: string | null; mentions: boolean }> {
    const text = body?.text;
    if (!text) throw new Error('logFileMentions needs the text');
    const { first } = loggedFor(ctx, text);
    const { dir, files } = await downloadedFiles(ctx, DOWNLOAD_NAME);
    if (!dir || files.length === 0) return { downloaded: false, dir, mentions: false };
    // A session downloads little; the log this scenario asked for is the one
    // that holds the error it logged.
    for (const file of files) {
      await gotoLocal(ctx, `file://${dir}${encodeURIComponent(file.name)}`, `Open the download ${file.name}`);
      const { mentions, isLog } = await read<{ mentions: boolean; isLog: boolean }>(
        ctx,
        `() => { const text = document.body ? document.body.innerText : ''; return { mentions: text.includes(${JSON.stringify(first)}), isLog: /homeassistant|INFO|ERROR/.test(text.slice(0, 2000)) }; }`,
        `Look for "${first}" in the file`,
      );
      if (mentions) {
        await capture(ctx, 'The downloaded log');
        return { downloaded: true, dir, mentions: true };
      }
      if (isLog) await capture(ctx, 'A downloaded log without the error');
    }
    return { downloaded: true, dir, mentions: false };
  },

  async clear(ctx: VerbContext): Promise<{ cleared: boolean }> {
    await openLogs(ctx);
    const clear = target('ha-call-service-button', { text: 'Clear', within: CARD });
    await waitFor(ctx, clear, 'Wait for Clear');
    await press(ctx, clear, 'Press Clear');
    const empty = await until(ctx, listedProjection('true'), 'Wait for the list to refresh', 5_000);
    return { cleared: empty.satisfied };
  },
};

export const verbsMeta = {
  logError: { title: 'Log an error (Tools > Actions)' },
  open: { title: 'Open the logs' },
  search: { title: 'Search the logs' },
  openEntry: { title: 'Open a log entry' },
  entryListed: { title: 'Look for an entry in the logs' },
  fullEntry: { title: 'Read the entry in full' },
  downloadFullLog: { title: 'Download the full log' },
  logFileMentions: { title: 'Read the downloaded log file' },
  clear: { title: 'Clear the logs' },
};

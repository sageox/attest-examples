import type { VerbContext } from '@sageox/attest';

import { addDashboard, openDashboard, setDashboardYaml } from './dashboards.js';
import { attachDownload, capture, goto, observe, press, target, until, waitFor } from './home.js';

// Proof that the suite's fixture gives scenarios what a fresh container
// lacks: the past `scripts/ha.sh up` seeds into `ready` (energy, history, a
// tracked person; see scripts/ha-fixture.mjs `seed`), and uploading a file the
// browser itself downloaded. features/common/fixture.feature drives these.

/** The one entity whose friendly name is `name`, as HA reports it over REST. */
async function entityNamed(ctx: VerbContext, name: string): Promise<string> {
  const seen = await observe<{ ids: string[] }>(
    ctx,
    '/api/states',
    `(states) => { const ids = states.filter((s) => s.attributes && s.attributes.friendly_name === ${JSON.stringify(name)}).map((s) => s.entity_id); return { done: ids.length === 1, ids }; }`,
    `Find "${name}" in Home Assistant`,
  );
  const ids = seen.data?.ids ?? [];
  if (ids.length !== 1) throw new Error(`Expected one entity named "${name}", found ${ids.length}`);
  return ids[0];
}

/** Midnight that began yesterday and today, in the home's own time zone, as instants. */
async function yesterdayIn(ctx: VerbContext): Promise<{ start: string; end: string }> {
  const config = await observe<{ timeZone: string }>(ctx, '/api/config', '(c) => ({ done: true, timeZone: c.time_zone })', "Read the home's time zone");
  const timeZone = config.data?.timeZone ?? 'UTC';
  const now = new Date();
  // Wall-clock time in that zone now; midnight is that much earlier.
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  const sinceMidnight = ((Number(parts.hour) * 60 + Number(parts.minute)) * 60 + Number(parts.second)) * 1000 + now.getMilliseconds();
  const end = now.getTime() - sinceMidnight;
  return { start: new Date(end - 24 * 3_600_000).toISOString(), end: new Date(end).toISOString() };
}

// The upload dialog of Settings > System > Backups (frontend
// src/panels/config/backup/dialogs/dialog-upload-backup.ts).
const BACKUPS = 'ha-config-backup-backups';
const UPLOAD = 'ha-dialog-upload-backup';

function fileNameFor(name: string): string {
  return `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.tar`;
}

export const verbs = {
  // Backups > ⋮ > Upload backup, the downloaded file, Upload backup. The file
  // is the one the browser downloaded earlier in this scenario, given the
  // backup's name as its file name (HA uploads only *.tar files).
  async uploadDownloadedBackup(ctx: VerbContext): Promise<{ uploaded: boolean; bytes: number | null; error: string | null }> {
    const name = ctx.state.get('backup');
    if (typeof name !== 'string') throw new Error('No backup recorded yet: an earlier step must make and download one');
    await goto(ctx, '/config/backup/backups', 'Open the backup list');
    const menu = target('div[slot="toolbar-icon"] ha-icon-button[slot="trigger"]', { within: BACKUPS });
    await waitFor(ctx, menu, 'Wait for the backup list', 20_000);
    await press(ctx, menu, 'Open the backup list menu');
    await press(ctx, target('ha-dropdown-item[value="upload_backup"]', { within: BACKUPS }), 'Choose Upload backup');
    const pick = target('ha-button', { text: 'Select backup file', within: UPLOAD });
    await waitFor(ctx, pick, 'Wait for the upload dialog');
    const { bytes } = await attachDownload(ctx, pick, fileNameFor(name), 'Choose the downloaded backup file');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Upload backup', within: UPLOAD }), 'Press Upload backup');
    // Done when the dialog closes; an error stays in it as an alert.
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
      60_000,
    );
    await capture(ctx, 'After the upload');
    return { uploaded: answer.data?.closed === true && !answer.data?.error, bytes, error: answer.data?.error ?? null };
  },

  // A dashboard with one statistic card: the meter's change over yesterday
  // (calendar day, offset -1), which is what HA's own long-term statistics
  // say it used. Made the way a power user does, in the raw configuration.
  async yesterdayCard(ctx: VerbContext, body?: { title?: string; meter?: string }): Promise<{ made: boolean; meter: string }> {
    const title = body?.title;
    const meter = body?.meter;
    if (!title || !meter) throw new Error('yesterdayCard needs the dashboard title and the meter name');
    const entity = await entityNamed(ctx, meter);
    await addDashboard(ctx, title, 'New dashboard from scratch');
    const yaml = [
      'views:',
      '  - title: Yesterday',
      '    cards:',
      '      - type: statistic',
      `        entity: ${entity}`,
      `        name: ${JSON.stringify(`${meter} yesterday`)}`,
      '        stat_type: change',
      '        period:',
      '          calendar:',
      '            period: day',
      '            offset: -1',
      '',
    ].join('\n');
    await setDashboardYaml(ctx, title, yaml);
    ctx.state.set('yesterdayCard', title);
    return { made: true, meter };
  },

  // The number the statistic card shows, once it has loaded one.
  async yesterdayShown(ctx: VerbContext, body?: { amount?: string; unit?: string }) {
    const title = ctx.state.get('yesterdayCard');
    if (typeof title !== 'string') throw new Error('No statistic card was made in this scenario');
    await openDashboard(ctx, title);
    const seen = await until<{ value: string; unit: string }>(
      ctx,
      `(ha) => {
        const card = ha.deepAll('hui-statistic-card').find(ha.visible);
        const value = card ? ha.deepAll('.value', card).map(ha.text)[0] || '' : '';
        const unit = card ? ha.deepAll('.measurement', card).map(ha.text)[0] || '' : '';
        return { done: /\\d/.test(value), value, unit };
      }`,
      'Wait for the card to show a number',
      20_000,
    );
    await capture(ctx, 'Yesterday on the card');
    const value = seen.data?.value ?? '';
    const unit = seen.data?.unit ?? '';
    // Shown with the locale's separators ("12", "1,234.5"); compare as numbers.
    const number = Number(value.replace(/[^\d.-]/g, ''));
    return {
      value,
      unit,
      amountMatches: body?.amount !== undefined && Number.isFinite(number) && number === Number(body.amount),
      unitMatches: body?.unit !== undefined && unit === body.unit,
    };
  },

  // History, opened at yesterday for one sensor, as its address reads after
  // a person picks the sensor and "Yesterday" (entity_id, start_date, end_date).
  async openYesterdaysHistory(ctx: VerbContext, body?: { sensor?: string }): Promise<{ opened: boolean; sensor: string }> {
    const sensor = body?.sensor;
    if (!sensor) throw new Error('openYesterdaysHistory needs the sensor name');
    const entity = await entityNamed(ctx, sensor);
    const range = await yesterdayIn(ctx);
    const query = new URLSearchParams({ entity_id: entity, start_date: range.start, end_date: range.end });
    await goto(ctx, `/history?${query.toString()}`, `Open the history of "${sensor}" for yesterday`);
    await waitFor(ctx, target('ha-chart-base', { within: 'ha-panel-history' }), 'Wait for the chart', 20_000);
    ctx.state.set('historyRange', JSON.stringify(range));
    return { opened: true, sensor };
  },

  // What the chart plots inside yesterday: the points it drew, how far into
  // the day they reach, and the lowest and highest values.
  async historyShown(ctx: VerbContext) {
    const raw = ctx.state.get('historyRange');
    if (typeof raw !== 'string') throw new Error('No history was opened in this scenario');
    const range = JSON.parse(raw) as { start: string; end: string };
    const seen = await until<{ points: number; first: number | null; last: number | null; lowest: number | null; highest: number | null }>(
      ctx,
      `(ha) => {
        const start = Date.parse(${JSON.stringify(range.start)});
        const end = Date.parse(${JSON.stringify(range.end)});
        const chart = ha.deepAll('ha-chart-base', ha.deepAll('ha-panel-history')[0] || document).find(ha.visible);
        // The chart's own series (ha-chart-base .data): [time, value] pairs.
        const series = chart && Array.isArray(chart.data) ? chart.data : [];
        const pairs = series.flatMap((s) => (Array.isArray(s.data) ? s.data : []))
          .map((p) => (Array.isArray(p) ? p : p && Array.isArray(p.value) ? p.value : null))
          .filter((p) => p && p[1] !== null && p[1] !== undefined && Number.isFinite(Number(p[1])))
          .map((p) => [new Date(p[0]).getTime(), Number(p[1])])
          .filter((p) => p[0] >= start && p[0] <= end);
        const times = pairs.map((p) => p[0]);
        const values = pairs.map((p) => p[1]);
        return {
          done: pairs.length >= 20,
          points: pairs.length,
          first: times.length ? Math.min(...times) : null,
          last: times.length ? Math.max(...times) : null,
          lowest: values.length ? Math.min(...values) : null,
          highest: values.length ? Math.max(...values) : null,
        };
      }`,
      'Read what the chart plots for yesterday',
      20_000,
    );
    await capture(ctx, "Yesterday's history");
    const data = seen.data;
    const hoursCovered = data?.first != null && data?.last != null ? Math.round((data.last - data.first) / 3_600_000) : 0;
    const points = data?.points ?? 0;
    // Hourly statistics give 24 a day; 20 tolerates the chart trimming an
    // hour at either edge of the range.
    return { points, hoursCovered, plotted: points >= 20, acrossTheDay: hoursCovered >= 20, lowest: data?.lowest ?? null, highest: data?.highest ?? null };
  },

  // The person's marker on the open Map: ha-map draws each person as an
  // ha-entity-marker exporting the part `marker-<entity id with a dash>`
  // (frontend src/components/map/ha-map.ts), alone or in a zone's bubble.
  async personOnMap(ctx: VerbContext, body?: { person?: string }): Promise<{ person: string; drawn: boolean }> {
    const person = body?.person;
    if (!person) throw new Error('personOnMap needs the person name');
    const entity = await entityNamed(ctx, person);
    const part = `marker-${entity.replace('.', '-')}`;
    const seen = await until<{ drawn: boolean }>(
      ctx,
      `(ha) => {
        const map = ha.deepAll('ha-map').find(ha.visible);
        const markers = map ? ha.deepAll('ha-entity-marker', map) : [];
        const drawn = markers.some((m) => (m.getAttribute('exportparts') || '').split(',').some((p) => p.trim().endsWith(${JSON.stringify(part)})) && ha.visible(m));
        return { done: drawn, drawn };
      }`,
      `Look for "${person}" on the map`,
      20_000,
    );
    await capture(ctx, `"${person}" on the map`);
    return { person, drawn: seen.data?.drawn === true };
  },
};

export const verbsMeta = {
  uploadDownloadedBackup: { title: 'Upload the backup file the browser downloaded' },
  yesterdayCard: { title: "Make a dashboard showing a meter's use yesterday" },
  yesterdayShown: { title: "Read yesterday's use on the card" },
  openYesterdaysHistory: { title: "Open a sensor's history for yesterday" },
  historyShown: { title: 'Read what the history chart plots' },
  personOnMap: { title: 'Look for a person on the Map' },
};

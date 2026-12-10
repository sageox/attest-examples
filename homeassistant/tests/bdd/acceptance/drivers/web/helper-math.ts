import type { JsonValue, VerbContext } from '@sageox/attest';

import { goto, observe, press, read, target, type, until, waitFor } from './home.js';
import { markOne, MORE_INFO } from './more-info.js';
import { made, need, remember, unique } from './scripts.js';
import { pressFound, TEXT } from './settings.js';

// Helpers whose computed values people rely on: schedule, threshold, utility
// meter, history stats, light group, counter, workday, statistics, trend.
//
// How these scenarios are built:
// - The inputs are helpers the scenario owns (a number and an on/off switch
//   behind a template sensor), so a reading moves exactly when a step says so;
//   nothing waits on the clock except the one schedule handover.
// - Helpers are created through the same endpoints the Helpers screen posts to
//   (config flows, options flows, helper websocket commands), called from the
//   signed-in page. The screen flows for these twelve kinds are already
//   walked by helpers.ts; what is under test here is the math, so the setup
//   stays short and the assertions stay on the values a person reads.
// - Values are read from Home Assistant's REST states, never from the screen.
// Everything a scenario makes is listed in `g5:tidy` and removed by `tidy`.

const TIDY_KEY = 'g5:tidy';
const STATE_POLL_MS = 10_000;

/** Home Assistant's own slug for a name: what its entity ids are built from. */
export function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function toTidy(ctx: VerbContext, item: string): void {
  const all = (ctx.state.get(TIDY_KEY) ?? []) as string[];
  ctx.state.set(TIDY_KEY, [...all, item]);
}

// --- Calling Home Assistant from the signed-in page --------------------------
//
// A read projection cannot await, so the call starts in the page, parks its
// answer on `window.__g5`, and a second poll collects it.
const PRELUDE = `
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const api = (method, path, body) => hass.callApi(method, path, body);
const ws = (message) => hass.callWS(message);
const service = (domain, name, data) => hass.callService(domain, name, data);
// A config flow: one body per step. Returns the entry id, or the form errors.
const flow = async (handler, steps) => {
  let r = await api('POST', 'config/config_entries/flow', { handler, show_advanced_options: true });
  for (const step of steps) {
    if (r.type !== 'form' && r.type !== 'menu') break;
    r = await api('POST', 'config/config_entries/flow/' + r.flow_id, step);
    if (r.type === 'abort') return { entry: null, errors: { abort: r.reason } };
    if (r.errors && Object.keys(r.errors).length) {
      try { await api('DELETE', 'config/config_entries/flow/' + r.flow_id); } catch (e) { /* the flow may already be gone */ }
      return { entry: null, errors: r.errors };
    }
  }
  if (r.type !== 'create_entry') throw new Error('the flow for ' + handler + ' ended at ' + r.type + ' ' + (r.step_id || ''));
  return { entry: r.result.entry_id, errors: null };
};
`;

// Setup that stands in for the Helpers form: Given steps may create helpers and
// set their readings through it. It must never press, toggle or submit anything
// a person does in a When step; those go through the screens or a service call
// Developer tools offers.
async function inPage<T>(ctx: VerbContext, label: string, args: unknown, body: string, timeoutMs = 30_000): Promise<T> {
  const id = Math.random().toString(36).slice(2);
  await read(
    ctx,
    `() => {
      window.__g5 = window.__g5 || {};
      const hass = document.querySelector('home-assistant').hass;
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const args = ${JSON.stringify(args ?? {})};
      (async () => {
        ${PRELUDE}
        try {
          const value = await (async () => { ${body} })();
          window.__g5[${JSON.stringify(id)}] = { ok: true, value: value === undefined ? null : value };
        } catch (e) {
          window.__g5[${JSON.stringify(id)}] = { ok: false, error: String((e && (e.message || e.code)) || JSON.stringify(e)).slice(0, 300) };
        }
      })();
      return { started: true };
    }`,
    `${label}: ask Home Assistant`,
  );
  const answer = await until<{ r: { ok: boolean; value: JsonValue; error: string } | null }>(
    ctx,
    `() => { const r = (window.__g5 || {})[${JSON.stringify(id)}]; return { done: !!r, r: r || null }; }`,
    `${label}: wait for Home Assistant's answer`,
    timeoutMs,
  );
  const result = answer.data?.r;
  if (!answer.satisfied || !result) throw new Error(`${label}: Home Assistant never answered`);
  if (!result.ok) throw new Error(`${label}: ${result.error}`);
  return result.value as T;
}

/** Poll REST states until `check` (source over `by`, the states keyed by entity id) says done. */
async function seen<T extends Record<string, unknown>>(ctx: VerbContext, label: string, check: string, timeoutMs = STATE_POLL_MS) {
  const out = await observe<{ done: boolean } & Record<string, never>>(
    ctx,
    '/api/states',
    `(states) => { const by = Object.fromEntries(states.map((s) => [s.entity_id, s])); const num = (id) => { const s = by[id]; return s && s.state !== '' && !isNaN(Number(s.state)) ? Number(s.state) : null; }; ${check} }`,
    label,
    timeoutMs,
  );
  return { ok: out.satisfied, data: (out.data ?? {}) as unknown as T };
}

/** The entity id this run's helper has: what step files record by the name the feature uses. */
function idOf(ctx: VerbContext, kind: string, base: string): string {
  return made(ctx, kind, base).id as string;
}

// --- Readings you control ----------------------------------------------------

export const verbs = {
  // A sensor whose reading and availability the scenario sets: a number and an
  // on/off switch behind a template sensor (Create helper > Template).
  async haveReading(ctx: VerbContext, body?: { reading?: string; value?: string }) {
    const { reading, value } = need('haveReading', body, 'reading', 'value');
    const named = unique(reading as string);
    const stem = slug(named);
    const sensor = `sensor.${stem}`;
    await inPage(
      ctx,
      `Make the reading "${named}"`,
      { named, stem, value: Number(value) },
      `
      // No initial value: a number with one snaps back to it on every restart, while one without restores its last value.
      await ws({ type: 'input_number/create', name: args.named + ' dial', min: -1000, max: 1000, step: 1, mode: 'box' });
      await service('input_number', 'set_value', { entity_id: 'input_number.' + args.stem + '_dial', value: args.value });
      await ws({ type: 'input_boolean/create', name: args.named + ' online', initial: true });
      const template = "{{ states('input_number." + args.stem + "_dial') | float(0) if is_state('input_boolean." + args.stem + "_online', 'on') else 'unavailable' }}";
      const made = await flow('template', [{ next_step_id: 'sensor' }, { name: args.named, state: template }]);
      if (!made.entry) throw new Error('the template sensor was refused: ' + JSON.stringify(made.errors));
      return made.entry;
      `,
    ).then((entry) => {
      toTidy(ctx, `entry:${entry}`);
      toTidy(ctx, `input_number:${stem}_dial`);
      toTidy(ctx, `input_boolean:${stem}_online`);
    });
    remember(ctx, 'g5-reading', reading as string, { name: named, id: sensor, previous: stem });
    const shown = await seen(ctx, `Wait for "${named}" to read ${value}`, `return { done: num(${JSON.stringify(sensor)}) === ${Number(value)} };`);
    return { created: shown.ok };
  },

  // Set the reading's number and wait for the sensor and every flag built on it.
  async moveReading(ctx: VerbContext, body?: { reading?: string; value?: string }) {
    const { reading, value } = need('moveReading', body, 'reading', 'value');
    return moveTo(ctx, reading as string, Number(value));
  },

  // Walk the reading through several values, one after the other.
  async walkReading(ctx: VerbContext, body?: { reading?: string; values?: string }) {
    const { reading, values } = need('walkReading', body, 'reading', 'values');
    const steps = String(values).split(/[,\s]+(?:and\s+)?/).filter(Boolean).map(Number);
    if (steps.length === 0 || steps.some(Number.isNaN)) throw new Error(`walkReading could not read the values "${values}"`);
    let moved = true;
    for (const next of steps) moved = (await moveTo(ctx, reading as string, next)).moved && moved;
    return { moved, count: steps.length };
  },

  // The reading's sensor goes unavailable (the plug is unplugged) or comes back.
  async setReadingOnline(ctx: VerbContext, body?: { reading?: string; online?: string }) {
    const { reading, online } = need('setReadingOnline', body, 'reading', 'online');
    const entry = made(ctx, 'g5-reading', reading as string);
    const on = online === 'true';
    await inPage(ctx, `Switch "${entry.name}" ${on ? 'back on' : 'off'}`, { stem: entry.previous, on }, `await service('input_boolean', args.on ? 'turn_on' : 'turn_off', { entity_id: 'input_boolean.' + args.stem + '_online' });`);
    const shown = await seen(ctx, `Wait for "${entry.name}" to be ${on ? 'back' : 'unavailable'}`, `const s = by[${JSON.stringify(entry.id)}]; return { done: !!s && (${on} ? s.state !== 'unavailable' : s.state === 'unavailable') };`);
    return { moved: shown.ok };
  },

  // --- Schedule ---------------------------------------------------------------

  // A block cannot cross midnight, so keeping a schedule active across it takes
  // two touching blocks on consecutive days: today from a minute ago to 24:00,
  // tomorrow from 00:00 to 05:00, each with its own brightness. (The docs'
  // 22:00 start is a minute ago here, so the schedule is mid-block whatever
  // time of day this runs.) `previous` keeps tomorrow 05:00, when it should end.
  async makeNightSchedule(ctx: VerbContext, body?: { schedule?: string; evening?: string; morning?: string }) {
    const { schedule, evening, morning } = need('makeNightSchedule', body, 'schedule', 'evening', 'morning');
    const named = unique(schedule as string);
    const out = await inPage<{ id: string; ends: string }>(
      ctx,
      `Make the schedule "${named}"`,
      { named, evening: Number(evening), morning: Number(morning) },
      `
      const now = new Date();
      const secondOfDay = now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds();
      const start = Math.max(0, secondOfDay - 60);
      const clock = (n) => String(Math.floor(n / 3600)).padStart(2, '0') + ':' + String(Math.floor(n / 60) % 60).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
      const names = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const today = names[now.getUTCDay()];
      const tomorrow = names[(now.getUTCDay() + 1) % 7];
      const made = await ws({ type: 'schedule/create', name: args.named,
        [today]: [{ from: clock(start), to: '24:00:00', data: { brightness: args.evening } }],
        [tomorrow]: [{ from: '00:00:00', to: '05:00:00', data: { brightness: args.morning } }] });
      return { id: made.id, ends: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 5)).toISOString() };
      `,
    );
    toTidy(ctx, `schedule:${out.id}`);
    remember(ctx, 'g5-schedule', schedule as string, { name: named, id: `schedule.${out.id}`, previous: out.ends });
    return { created: true };
  },

  // The schedule is on, at the first block's brightness, with tomorrow's block
  // already stored. (next_event is not asserted: Home Assistant 2026.11.0 names
  // the touching midnight itself as the next event; the live proof of staying
  // on is the handover below.)
  async nightScheduleHolds(ctx: VerbContext, body?: { schedule?: string; evening?: string }) {
    const { schedule, evening } = need('nightScheduleHolds', body, 'schedule', 'evening');
    const entry = made(ctx, 'g5-schedule', schedule as string);
    const shown = await seen<{ state: string | null; nextEvent: string | null; brightness: number | null }>(
      ctx,
      `Read "${entry.id}"`,
      `
      const s = by[${JSON.stringify(entry.id)}];
      if (!s) return { done: false };
      const brightness = s.attributes.brightness === undefined ? null : Number(s.attributes.brightness);
      return { done: s.state === 'on' && brightness === ${Number(evening)}, state: s.state, nextEvent: s.attributes.next_event || null, brightness };
      `,
    );
    return { matches: shown.ok, ...shown.data };
  },

  // A schedule whose first block ends the very second the second one starts,
  // a few seconds from now: the same touching seam as midnight, but one that
  // can be watched. The short lead is only so the seam is still ahead when the
  // schedule exists.
  async makeHandoverSchedule(ctx: VerbContext, body?: { schedule?: string; first?: string; second?: string; seconds?: string }) {
    const { schedule, first, second, seconds } = need('makeHandoverSchedule', body, 'schedule', 'first', 'second', 'seconds');
    const named = unique(schedule as string);
    const out = await inPage<{ id: string; seam: string; end: string }>(
      ctx,
      `Make the schedule "${named}"`,
      { named, first: Number(first), second: Number(second), lead: Number(seconds) },
      `
      const now = new Date();
      const secondOfDay = now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds();
      const clock = (n) => String(Math.floor(n / 3600)).padStart(2, '0') + ':' + String(Math.floor(n / 60) % 60).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
      const seam = secondOfDay + args.lead;
      if (seam > 86400 - 130) throw new Error('too close to midnight UTC to put a seam ahead of now on the same day');
      const start = Math.max(0, secondOfDay - 120);
      const end = Math.min(86400, seam + 120);
      const dayName = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][now.getUTCDay()];
      const label = (n) => (n === 86400 ? '24:00:00' : clock(n));
      const blocks = [{ from: clock(start), to: clock(seam), data: { brightness: args.first } }, { from: clock(seam), to: label(end), data: { brightness: args.second } }];
      const made = await ws({ type: 'schedule/create', name: args.named, [dayName]: blocks });
      const at = (n) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, n)).toISOString();
      return { id: made.id, seam: at(seam), end: at(end) };
      `,
    );
    toTidy(ctx, `schedule:${out.id}`);
    remember(ctx, 'g5-schedule', schedule as string, { name: named, id: `schedule.${out.id}`, previous: out.end });
    return { created: true };
  },

  // The seam, watched: the schedule never drops to off and its brightness
  // switches from the first block's value to the second's.
  async handoverHeldOn(ctx: VerbContext, body?: { schedule?: string; first?: string; second?: string }) {
    const { schedule, first, second } = need('handoverHeldOn', body, 'schedule', 'first', 'second');
    const entry = made(ctx, 'g5-schedule', schedule as string);
    // A 20 s lead plus the polling and the browser round trips: 75 s is the
    // longest this ever needs on a loaded host.
    const out = await observe<{ sawOff: boolean; started: number | null; switched: boolean; brightness: number | null }>(
      ctx,
      '/api/states',
      `(() => {
        let sawOff = false; let started = null; let nextAtStart = null; let switched = false;
        return (states) => {
          const s = states.find((x) => x.entity_id === ${JSON.stringify(entry.id)});
          if (!s) return { done: false, sawOff, started, nextAtStart, switched, brightness: null };
          if (s.state !== 'on') sawOff = true;
          const brightness = s.attributes.brightness === undefined ? null : Number(s.attributes.brightness);
          if (started === null && brightness !== null) { started = brightness; nextAtStart = s.attributes.next_event || null; }
          if (started === ${Number(first)} && brightness === ${Number(second)}) switched = true;
          return { done: switched, sawOff, started, nextAtStart, switched, brightness };
        };
      })()`,
      `Watch "${entry.name}" across the handover`,
      75_000,
    );
    const data = out.data;
    return {
      switched: data?.switched === true,
      neverOff: data?.sawOff === false,
      startedWith: data?.started ?? null,
    };
  },

  // --- Threshold --------------------------------------------------------------

  async makeThresholdFlag(ctx: VerbContext, body?: { flag?: string; reading?: string; upper?: string; lower?: string; margin?: string }) {
    const { flag, reading } = need('makeThresholdFlag', body, 'flag', 'reading');
    const named = unique(flag as string);
    const source = made(ctx, 'g5-reading', reading as string);
    const form: Record<string, unknown> = { name: named, entity_id: source.id, hysteresis: Number(body?.margin ?? 0) };
    if (body?.upper !== undefined && body.upper !== '') form.upper = Number(body.upper);
    if (body?.lower !== undefined && body.lower !== '') form.lower = Number(body.lower);
    const out = await inPage<{ entry: string | null; errors: unknown }>(ctx, `Make the flag "${named}"`, { form }, `return await flow('threshold', [args.form]);`);
    if (!out.entry) throw new Error(`The threshold flag was refused: ${JSON.stringify(out.errors)}`);
    toTidy(ctx, `entry:${out.entry}`);
    remember(ctx, 'g5-flag', flag as string, { name: named, id: `binary_sensor.${slug(named)}`, previous: null });
    const dependents = (ctx.state.get(`g5:flags:${reading}`) ?? []) as string[];
    ctx.state.set(`g5:flags:${reading}`, [...dependents, `binary_sensor.${slug(named)}`]);
    const shown = await seen(ctx, `Wait for "${named}" to report`, `const s = by[${JSON.stringify(`binary_sensor.${slug(named)}`)}]; return { done: !!s && s.attributes.sensor_value !== undefined };`);
    return { created: shown.ok };
  },

  async flagIs(ctx: VerbContext, body?: { flag?: string; state?: string }) {
    const { flag, state } = need('flagIs', body, 'flag', 'state');
    const entity = idOf(ctx, 'g5-flag', flag as string);
    const shown = await seen<{ state: string | null; position: string | null }>(
      ctx,
      `Read "${entity}"`,
      `const s = by[${JSON.stringify(entity)}]; return { done: !!s && s.state === ${JSON.stringify(state)}, state: s ? s.state : null, position: s ? s.attributes.position || null : null };`,
    );
    return { matches: shown.ok, state: shown.data.state, position: shown.data.position };
  },

  // --- Utility meter ----------------------------------------------------------

  // A daily meter on the reading. `tariffs` is a comma list ("peak, offpeak");
  // `kind` is how the source behaves: "default", "net" or "always".
  async makeMeter(ctx: VerbContext, body?: { meter?: string; reading?: string; tariffs?: string; kind?: string }) {
    const { meter, reading } = need('makeMeter', body, 'meter', 'reading');
    const named = unique(meter as string);
    const source = made(ctx, 'g5-reading', reading as string);
    const tariffs = String(body?.tariffs ?? '').split(/[,\s]+(?:and\s+)?/).filter(Boolean);
    const kind = body?.kind ?? 'default';
    const form = {
      name: named,
      source: source.id,
      cycle: 'daily',
      offset: 0,
      tariffs,
      net_consumption: kind === 'net',
      // Periodically resetting is what a source that restarts from zero needs.
      periodically_resetting: kind !== 'net',
      always_available: kind === 'always',
    };
    const out = await inPage<{ entry: string | null; errors: unknown }>(ctx, `Make the meter "${named}"`, { form }, `return await flow('utility_meter', [args.form]);`);
    if (!out.entry) throw new Error(`The meter was refused: ${JSON.stringify(out.errors)}`);
    toTidy(ctx, `entry:${out.entry}`);
    remember(ctx, 'g5-meter', meter as string, { name: named, id: slug(named), previous: tariffs.join(',') });
    const expected = tariffs.length ? tariffs.map((t) => `sensor.${slug(named)}_${t}`) : [`sensor.${slug(named)}`];
    const shown = await seen(ctx, `Wait for "${named}" to exist`, `return { done: ${JSON.stringify(expected)}.every((id) => !!by[id]) };`);
    return { created: shown.ok };
  },

  async chooseTariff(ctx: VerbContext, body?: { meter?: string; tariff?: string }) {
    const { meter, tariff } = need('chooseTariff', body, 'meter', 'tariff');
    const entry = made(ctx, 'g5-meter', meter as string);
    await inPage(ctx, `Select the ${tariff} tariff`, { entity: `select.${entry.id}`, option: tariff }, `await service('select', 'select_option', { entity_id: args.entity, option: args.option });`);
    const shown = await seen(ctx, `Wait for the ${tariff} tariff to be selected`, `const s = by[${JSON.stringify(`select.${entry.id}`)}]; return { done: !!s && s.state === ${JSON.stringify(tariff)} };`);
    return { selected: shown.ok };
  },

  // What the meter reads: for a tariff meter, one reading per tariff.
  async meterReads(ctx: VerbContext, body?: { meter?: string; tariff?: string; value?: string }) {
    const { meter, value } = need('meterReads', body, 'meter', 'value');
    const entry = made(ctx, 'g5-meter', meter as string);
    const entity = body?.tariff ? `sensor.${entry.id}_${body.tariff}` : `sensor.${entry.id}`;
    const shown = await seen<{ value: number | null; state: string | null }>(
      ctx,
      `Read ${entity}`,
      `const s = by[${JSON.stringify(entity)}]; return { done: num(${JSON.stringify(entity)}) === ${Number(value)}, value: num(${JSON.stringify(entity)}), state: s ? s.state : null };`,
    );
    return { matches: shown.ok, value: shown.data.value, state: shown.data.state };
  },

  // Each tariff's reading added up against what the source rose by.
  async meterTotals(ctx: VerbContext, body?: { meter?: string; total?: string }) {
    const { meter, total } = need('meterTotals', body, 'meter', 'total');
    const entry = made(ctx, 'g5-meter', meter as string);
    const ids = String(entry.previous).split(',').map((t) => `sensor.${entry.id}_${t}`);
    const shown = await seen<{ sum: number | null }>(
      ctx,
      'Add up the tariffs',
      `const values = ${JSON.stringify(ids)}.map(num); const sum = values.every((v) => v !== null) ? values.reduce((a, b) => a + b, 0) : null; return { done: sum === ${Number(total)}, sum };`,
    );
    return { matches: shown.ok, sum: shown.data.sum };
  },

  async tariffChoices(ctx: VerbContext, body?: { meter?: string; tariffs?: string }) {
    const { meter, tariffs } = need('tariffChoices', body, 'meter', 'tariffs');
    const entry = made(ctx, 'g5-meter', meter as string);
    const want = String(tariffs).split(/[,\s]+(?:and\s+)?/).filter(Boolean);
    const shown = await seen<{ options: string[] }>(
      ctx,
      'Read the tariff choices',
      `const s = by[${JSON.stringify(`select.${entry.id}`)}]; const options = s ? s.attributes.options || [] : []; return { done: JSON.stringify(options) === ${JSON.stringify(JSON.stringify(want))}, options };`,
    );
    return { matches: shown.ok, options: shown.data.options ?? [] };
  },

  // --- History stats ----------------------------------------------------------

  // A lamp the scenario controls (an on/off switch), already on.
  async haveLamp(ctx: VerbContext, body?: { lamp?: string }) {
    const { lamp } = need('haveLamp', body, 'lamp');
    const named = unique(lamp as string);
    await inPage(ctx, `Make the lamp "${named}"`, { named }, `await ws({ type: 'input_boolean/create', name: args.named, initial: true });`);
    toTidy(ctx, `input_boolean:${slug(named)}`);
    remember(ctx, 'g5-lamp', lamp as string, { name: named, id: `input_boolean.${slug(named)}`, previous: null });
    const shown = await seen(ctx, `Wait for "${named}" to be on`, `const s = by[${JSON.stringify(`input_boolean.${slug(named)}`)}]; return { done: !!s && s.state === 'on' };`);
    return { created: shown.ok };
  },

  // The three readings of the last hour: how many times it was on, how long, and what share of the hour.
  async makeLampStats(ctx: VerbContext, body?: { lamp?: string }) {
    const { lamp } = need('makeLampStats', body, 'lamp');
    const entry = made(ctx, 'g5-lamp', lamp as string);
    const kinds = ['count', 'time', 'ratio'] as const;
    const names: Record<string, string> = {};
    for (const kind of kinds) {
      const named = `${entry.name} ${kind}`;
      names[kind] = named;
      const out = await inPage<{ entry: string | null; errors: unknown }>(
        ctx,
        `Make the ${kind} reading for "${entry.name}"`,
        { named, entity: entry.id, kind },
        `
        return await flow('history_stats', [
          { name: args.named, entity_id: args.entity, type: args.kind },
          { state: ['on'] },
          { start: '{{ now() - timedelta(hours=1) }}', end: '{{ now() }}' },
        ]);
        `,
      );
      if (!out.entry) throw new Error(`The ${kind} reading was refused: ${JSON.stringify(out.errors)}`);
      toTidy(ctx, `entry:${out.entry}`);
    }
    ctx.state.set(`g5:lamp-stats:${lamp}`, names);
    const shown = await seen(ctx, 'Wait for the three readings', `return { done: ${JSON.stringify(Object.values(names).map(slug))}.every((n) => !!by['sensor.' + n]) };`);
    return { created: shown.ok };
  },

  async flipLamp(ctx: VerbContext, body?: { lamp?: string; on?: string }) {
    const { lamp, on } = need('flipLamp', body, 'lamp', 'on');
    const entry = made(ctx, 'g5-lamp', lamp as string);
    const state = on === 'true' ? 'on' : 'off';
    await inPage(ctx, `Turn "${entry.name}" ${state}`, { entity: entry.id, turnOn: state === 'on' }, `await service('input_boolean', args.turnOn ? 'turn_on' : 'turn_off', { entity_id: args.entity });`);
    const shown = await seen(ctx, `Wait for "${entry.name}" to be ${state}`, `const s = by[${JSON.stringify(entry.id)}]; return { done: !!s && s.state === ${JSON.stringify(state)} };`);
    return { flipped: shown.ok };
  },

  async lampCount(ctx: VerbContext, body?: { lamp?: string; count?: string }) {
    const { lamp, count } = need('lampCount', body, 'lamp', 'count');
    const named = ((ctx.state.get(`g5:lamp-stats:${lamp}`) ?? {}) as Record<string, string>).count;
    if (!named) throw new Error('The lamp readings were not made yet');
    const entity = `sensor.${slug(named)}`;
    const shown = await seen<{ value: number | null }>(ctx, `Read ${entity}`, `return { done: num(${JSON.stringify(entity)}) === ${Number(count)}, value: num(${JSON.stringify(entity)}) };`);
    return { matches: shown.ok, value: shown.data.value };
  },

  // The time on is a few seconds (the lamp was made this scenario) and the
  // share of the hour is that time over one hour: the hour is the window.
  async lampTimeAndShare(ctx: VerbContext, body?: { lamp?: string }) {
    const { lamp } = need('lampTimeAndShare', body, 'lamp');
    const names = (ctx.state.get(`g5:lamp-stats:${lamp}`) ?? {}) as Record<string, string>;
    const time = `sensor.${slug(names.time ?? '')}`;
    const ratio = `sensor.${slug(names.ratio ?? '')}`;
    const shown = await seen<{ hours: number | null; share: number | null }>(
      ctx,
      'Read the time and the share of the hour',
      // The scenario runs for minutes at most, never a quarter hour; both
      // readings refresh a moment apart, so the match has a small tolerance.
      `const hours = num(${JSON.stringify(time)}); const share = num(${JSON.stringify(ratio)}); return { done: hours !== null && share !== null && hours > 0 && hours < 0.25 && Math.abs(hours * 100 - share) < 0.1, hours, share };`,
    );
    return { matches: shown.ok, hours: shown.data.hours, share: shown.data.share };
  },

  // While the lamp is off the time on stands still.
  async lampTimeStandsStill(ctx: VerbContext, body?: { lamp?: string }) {
    const { lamp } = need('lampTimeStandsStill', body, 'lamp');
    const names = (ctx.state.get(`g5:lamp-stats:${lamp}`) ?? {}) as Record<string, string>;
    const time = `sensor.${slug(names.time ?? '')}`;
    // Watches 4 s: long enough for several refreshes of the window's end (now),
    // short enough not to be a wait. Done once 4 s have passed with no change.
    const out = await observe<{ moved: boolean; first: number | null }>(
      ctx,
      '/api/states',
      `(() => {
        let first = null; let since = null; let moved = false;
        return (states) => {
          const s = states.find((x) => x.entity_id === ${JSON.stringify(time)});
          const v = s && !isNaN(Number(s.state)) ? Number(s.state) : null;
          if (v === null) return { done: false, moved, first };
          if (first === null) { first = v; since = Date.now(); }
          if (v !== first) moved = true;
          return { done: moved || Date.now() - since >= 4000, moved, first };
        };
      })()`,
      'Watch the time on while the lamp is off',
      20_000,
    );
    return { stood: out.satisfied && out.data?.moved === false, reading: out.data?.first ?? null };
  },

  async meterTariffIs(ctx: VerbContext, body?: { meter?: string; tariff?: string }) {
    const { meter, tariff } = need('meterTariffIs', body, 'meter', 'tariff');
    const entry = made(ctx, 'g5-meter', meter as string);
    const shown = await seen<{ state: string | null }>(ctx, 'Read the selected tariff', `const s = by[${JSON.stringify(`select.${entry.id}`)}]; return { done: !!s && s.state === ${JSON.stringify(tariff)}, state: s ? s.state : null };`);
    return { matches: shown.ok, state: shown.data.state };
  },

  async meterUnavailable(ctx: VerbContext, body?: { meter?: string }) {
    const { meter } = need('meterUnavailable', body, 'meter');
    const entry = made(ctx, 'g5-meter', meter as string);
    const shown = await seen<{ state: string | null }>(ctx, 'Read the meter', `const s = by[${JSON.stringify(`sensor.${entry.id}`)}]; return { done: !!s && s.state === 'unavailable', state: s ? s.state : null };`);
    return { matches: shown.ok, state: shown.data.state };
  },

  // --- Light group ------------------------------------------------------------

  // Three demo lights moved into a room of their own (their devices' area), all off.
  async haveLightsInRoom(ctx: VerbContext, body?: { room?: string }) {
    const { room } = need('haveLightsInRoom', body, 'room');
    const named = unique(room as string);
    const lights = ['light.bed_light', 'light.ceiling_lights', 'light.kitchen_lights'];
    const out = await inPage<{ area: string; devices: { id: string; area: string | null }[] }>(
      ctx,
      `Put three lights in "${named}"`,
      { named, lights },
      `
      const area = await ws({ type: 'config/area_registry/create', name: args.named });
      const devices = [];
      for (const entity of args.lights) {
        const reg = await ws({ type: 'config/entity_registry/get', entity_id: entity });
        const all = await ws({ type: 'config/device_registry/list' });
        const device = all.find((d) => d.id === reg.device_id);
        devices.push({ id: reg.device_id, area: device ? device.area_id : null, hidden: reg.hidden_by });
        await ws({ type: 'config/device_registry/update', device_id: reg.device_id, area_id: area.area_id });
      }
      await service('light', 'turn_off', { entity_id: args.lights });
      return { area: area.area_id, devices };
      `,
    );
    toTidy(ctx, `area:${out.area}`);
    for (const device of out.devices) toTidy(ctx, `device-area:${device.id}:${device.area ?? ''}`);
    for (const light of lights) toTidy(ctx, `unhide:${light}`);
    remember(ctx, 'g5-room', room as string, { name: named, id: out.area, previous: null });
    const shown = await seen(ctx, 'Wait for the lights to be off', `return { done: ${JSON.stringify(lights)}.every((id) => by[id] && by[id].state === 'off') };`);
    return { ready: shown.ok };
  },

  async makeLightGroup(ctx: VerbContext, body?: { group?: string; room?: string; hide?: string; all?: string }) {
    const { group, room } = need('makeLightGroup', body, 'group', 'room');
    const named = unique(group as string);
    const lights = ['light.bed_light', 'light.ceiling_lights', 'light.kitchen_lights'];
    const out = await inPage<{ entry: string | null; errors: unknown }>(
      ctx,
      `Make the group "${named}"`,
      { named, lights, hide: body?.hide === 'true', all: body?.all === 'true' },
      `return await flow('group', [{ next_step_id: 'light' }, { name: args.named, entities: args.lights, hide_members: args.hide, all: args.all }]);`,
    );
    if (!out.entry) throw new Error(`The group was refused: ${JSON.stringify(out.errors)}`);
    toTidy(ctx, `entry:${out.entry}`);
    remember(ctx, 'g5-group', group as string, { name: named, id: `light.${slug(named)}`, previous: out.entry });
    made(ctx, 'g5-room', room as string);
    const shown = await seen(ctx, `Wait for "${named}"`, `return { done: !!by[${JSON.stringify(`light.${slug(named)}`)}] };`);
    return { created: shown.ok };
  },

  async lightIs(ctx: VerbContext, body?: { light?: string; state?: string }) {
    const { light, state } = need('lightIs', body, 'light', 'state');
    const entity = lightEntity(String(light));
    const shown = await seen<{ state: string | null }>(ctx, `Read ${entity}`, `const s = by[${JSON.stringify(entity)}]; return { done: !!s && s.state === ${JSON.stringify(state)}, state: s ? s.state : null };`);
    return { matches: shown.ok, state: shown.data.state };
  },

  async groupIs(ctx: VerbContext, body?: { group?: string; state?: string }) {
    const { group, state } = need('groupIs', body, 'group', 'state');
    const entity = idOf(ctx, 'g5-group', group as string);
    const shown = await seen<{ state: string | null }>(ctx, `Read ${entity}`, `const s = by[${JSON.stringify(entity)}]; return { done: !!s && s.state === ${JSON.stringify(state)}, state: s ? s.state : null };`);
    return { matches: shown.ok, state: shown.data.state };
  },

  async turnLightsOn(ctx: VerbContext, body?: { lights?: string }) {
    const { lights } = need('turnLightsOn', body, 'lights');
    const entities = String(lights) === 'every light' ? ALL_LIGHTS : [lightEntity(String(lights))];
    await inPage(ctx, `Turn on ${lights}`, { entities }, `await service('light', 'turn_on', { entity_id: args.entities });`);
    const shown = await seen(ctx, 'Wait for the lights to be on', `return { done: ${JSON.stringify(entities)}.every((id) => by[id] && by[id].state === 'on') };`);
    return { on: shown.ok };
  },

  async turnLightsOff(ctx: VerbContext) {
    await inPage(ctx, 'Turn the lights off', { entities: ALL_LIGHTS }, `await service('light', 'turn_off', { entity_id: args.entities });`);
    const shown = await seen(ctx, 'Wait for the lights to be off', `return { done: ${JSON.stringify(ALL_LIGHTS)}.every((id) => by[id] && by[id].state === 'off') };`);
    return { off: shown.ok };
  },

  // The room's lights turned on as an area action does it: by room, not by name.
  async turnOnTheRoom(ctx: VerbContext, body?: { room?: string }) {
    const { room } = need('turnOnTheRoom', body, 'room');
    const area = made(ctx, 'g5-room', room as string).id;
    await inPage(ctx, `Turn on everything in "${room}"`, { area }, `await service('light', 'turn_on', { area_id: args.area });`);
    // Give the action time to take effect before a verification reads "still off".
    // Reading the state of a light the action did not touch cannot prove it
    // was skipped, so the proof is the room's own group list: nothing to poll for.
    return { asked: true };
  },

  // Whether the three lights are hidden from rooms in Home Assistant's entity list.
  async lightsHidden(ctx: VerbContext, body?: { hidden?: string }) {
    const { hidden } = need('lightsHidden', body, 'hidden');
    const out = await inPage<{ hiddenBy: (string | null)[] }>(
      ctx,
      'Read whether the lights are hidden',
      { lights: ALL_LIGHTS },
      `const out = []; for (const entity of args.lights) { const reg = await ws({ type: 'config/entity_registry/get', entity_id: entity }); out.push(reg.hidden_by); } return { hiddenBy: out };`,
    );
    const wantHidden = hidden === 'true';
    return { matches: out.hiddenBy.every((h) => (wantHidden ? h !== null : h === null)), hiddenBy: out.hiddenBy.map((h) => h ?? 'shown').join(',') };
  },

  // Settings > Group options > Hide members, then Submit.
  async setHideMembers(ctx: VerbContext, body?: { group?: string; hide?: string }) {
    const { group, hide } = need('setHideMembers', body, 'group', 'hide');
    const entry = made(ctx, 'g5-group', group as string);
    await openHelperOptions(ctx, entry.id as string, 'Group options');
    await setFlowSwitch(ctx, 'Hide members', hide === 'true');
    return { changed: await submitOptions(ctx) };
  },

  // --- Counter ----------------------------------------------------------------

  async makeCounter(ctx: VerbContext, body?: { counter?: string; initial?: string; step?: string; max?: string; restore?: string }) {
    const { counter, initial, step, max, restore } = need('makeCounter', body, 'counter', 'initial', 'step', 'max', 'restore');
    const named = unique(counter as string);
    const id = await inPage<string>(
      ctx,
      `Make the counter "${named}"`,
      { named, initial: Number(initial), step: Number(step), max: Number(max), restore: restore === 'remembers' },
      `const made = await ws({ type: 'counter/create', name: args.named, initial: args.initial, step: args.step, maximum: args.max, minimum: null, restore: args.restore }); return made.id;`,
    );
    toTidy(ctx, `counter:${id}`);
    remember(ctx, 'g5-counter', counter as string, { name: named, id: `counter.${id}`, previous: null });
    const shown = await seen(ctx, `Wait for "${named}"`, `return { done: num(${JSON.stringify(`counter.${id}`)}) === ${Number(initial)} };`);
    return { created: shown.ok };
  },

  async countCounter(ctx: VerbContext, body?: { counter?: string; times?: string }) {
    const { counter, times } = need('countCounter', body, 'counter', 'times');
    const entity = idOf(ctx, 'g5-counter', counter as string);
    await inPage(ctx, `Add ${times} to "${counter}"`, { entity, times: Number(times) }, `for (let i = 0; i < args.times; i += 1) { await service('counter', 'increment', { entity_id: args.entity }); }`);
    return { counted: true };
  },

  async resetCounter(ctx: VerbContext, body?: { counter?: string }) {
    const { counter } = need('resetCounter', body, 'counter');
    const entity = idOf(ctx, 'g5-counter', counter as string);
    await inPage(ctx, `Reset "${counter}"`, { entity }, `await service('counter', 'reset', { entity_id: args.entity });`);
    return { reset: true };
  },

  async counterIs(ctx: VerbContext, body?: { counter?: string; value?: string }) {
    const { counter, value } = need('counterIs', body, 'counter', 'value');
    const entity = idOf(ctx, 'g5-counter', counter as string);
    const shown = await seen<{ value: number | null }>(ctx, `Read ${entity}`, `return { done: num(${JSON.stringify(entity)}) === ${Number(value)}, value: num(${JSON.stringify(entity)}) };`);
    return { matches: shown.ok, value: shown.data.value };
  },

  // --- Workday ----------------------------------------------------------------

  // Every day a workday, holidays excluded, no country: the only holidays are the ones listed.
  async makeWorkdaySensor(ctx: VerbContext) {
    const out = await inPage<{ entry: string | null; errors: unknown; entity: string | null }>(
      ctx,
      'Add the Workday sensor',
      {},
      `
      // A Workday sensor without a country is one-of-a-kind; clear a leftover of an earlier run of this scenario.
      const entries = await api('GET', 'config/config_entries/entry?domain=workday');
      for (const e of entries) { await api('DELETE', 'config/config_entries/entry/' + e.entry_id); }
      const all = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
      const made = await flow('workday', [{}, { workdays: all, excludes: ['holiday'], days_offset: 0, add_holidays: [], remove_holidays: [] }]);
      return { ...made, entity: null };
      `,
    );
    if (!out.entry) throw new Error(`The Workday sensor was refused: ${JSON.stringify(out.errors)}`);
    toTidy(ctx, `entry:${out.entry}`);
    remember(ctx, 'g5-workday', 'sensor', { name: 'Workday Sensor', id: 'binary_sensor.workday_sensor', previous: out.entry });
    const shown = await seen(ctx, 'Wait for the Workday sensor', `return { done: !!by['binary_sensor.workday_sensor'] };`);
    return { created: shown.ok };
  },

  // Integrations > Workday > Configure: today's date added to, or removed from,
  // Add holidays, then Submit (the entry reloads, no restart).
  async setCompanyHoliday(ctx: VerbContext, body?: { listed?: string }) {
    const { listed } = need('setCompanyHoliday', body, 'listed');
    const { day } = await read<{ day: string }>(ctx, `() => ({ day: new Date().toLocaleDateString('en-CA', { timeZone: document.querySelector('home-assistant').hass.config.time_zone }) })`, 'Read today\'s date');
    await goto(ctx, '/config/integrations/integration/workday', 'Open the Workday integration');
    await waitFor(ctx, target('ha-config-entry-row', { textIncludes: 'Workday Sensor', within: 'ha-config-integration-page' }), 'Find the Workday Sensor', 15_000);
    await pressFound(
      ctx,
      `(ha) => {
        const row = ha.deepAll('ha-config-entry-row').find((r) => ha.visible(r) && (${TEXT})(r).includes('Workday Sensor'));
        return row ? ha.deepAll('ha-icon-button', row).find((b) => ha.visible(b) && b.label === 'Configure') ?? null : null;
      }`,
      'Configure the Workday Sensor',
    );
    await waitFor(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), 'Wait for the options', 15_000);
    const chip = `(ha) => { const flow = ha.deepAll('${FLOW}')[0]; return flow ? ha.deepAll('ha-input-chip', flow).find((c) => ha.visible(c) && c.label === ${JSON.stringify(day)}) ?? null : null; }`;
    if (listed === 'true') {
      // The form has four Add buttons, one per list: days to include, days to
      // exclude, Add holidays, Remove holidays. Add holidays is the third.
      await pressFound(
        ctx,
        `(ha) => {
          const flow = ha.deepAll('${FLOW}')[0];
          const adds = flow ? ha.deepAll('ha-button', flow).filter((b) => ha.visible(b) && ha.text(b) === 'Add') : [];
          return adds.length === 4 ? adds[2] : null;
        }`,
        'Press Add under Add holidays',
      );
      await type(ctx, target('input', { within: 'ha-picker-combo-box' }), day, `Type the date ${day}`);
      await press(ctx, target('ha-list-item-option', { textIncludes: day }), `Add ${day}`);
      const added = await until<{ done: boolean }>(ctx, `(ha) => ({ done: !!(${chip})(ha) })`, `Wait for ${day} among the holidays`, 8_000);
      if (!added.satisfied) throw new Error(`${day} never appeared among the holidays`);
    } else {
      await pressFound(ctx, `(ha) => { const c = (${chip})(ha); return c && c.shadowRoot ? c.shadowRoot.querySelector('button.remove') : null; }`, `Remove ${day} from the holidays`);
      const gone = await until<{ done: boolean }>(ctx, `(ha) => ({ done: !(${chip})(ha) })`, `Wait for ${day} to leave the holidays`, 8_000);
      if (!gone.satisfied) throw new Error(`${day} is still among the holidays`);
    }
    return { changed: await submitOptions(ctx) };
  },

  async workdayIs(ctx: VerbContext, body?: { state?: string }) {
    const { state } = need('workdayIs', body, 'state');
    const shown = await seen<{ state: string | null }>(ctx, 'Read the Workday sensor', `const s = by['binary_sensor.workday_sensor']; return { done: !!s && s.state === ${JSON.stringify(state)}, state: s ? s.state : null };`);
    return { matches: shown.ok, state: shown.data.state };
  },

  // --- Statistics -------------------------------------------------------------

  async makeAverage(ctx: VerbContext, body?: { average?: string; reading?: string; size?: string }) {
    const { average, reading, size } = need('makeAverage', body, 'average', 'reading', 'size');
    const named = unique(average as string);
    const source = made(ctx, 'g5-reading', reading as string);
    const out = await inPage<{ entry: string | null; errors: unknown }>(
      ctx,
      `Make the average "${named}"`,
      { named, source: source.id, size: Number(size) },
      `return await flow('statistics', [{ name: args.named, entity_id: args.source }, { state_characteristic: 'mean' }, { sampling_size: args.size }]);`,
    );
    if (!out.entry) throw new Error(`The average was refused: ${JSON.stringify(out.errors)}`);
    toTidy(ctx, `entry:${out.entry}`);
    remember(ctx, 'g5-average', average as string, { name: named, id: `sensor.${slug(named)}`, previous: out.entry });
    return { created: true };
  },

  // Settings > Statistics options > Sampling size, then Submit.
  async setAverageWindow(ctx: VerbContext, body?: { average?: string; size?: string }) {
    const { average, size } = need('setAverageWindow', body, 'average', 'size');
    const entry = made(ctx, 'g5-average', average as string);
    await openHelperOptions(ctx, entry.id as string, 'Statistics options');
    const field = await markOne(ctx, `(ha) => ha.deepAll('ha-input', ha.deepAll('${FLOW}')[0] || document).filter((h) => ha.visible(h) && h.label === 'Sampling size')`, 'Find Sampling size');
    await type(ctx, target('input', { within: field }), String(size), `Enter ${size} as the sampling size`);
    return { changed: await submitOptions(ctx) };
  },

  // The average has a number straight after a restart: Home Assistant read its
  // buffer back from the database (buffer_usage_ratio 1 is a full buffer).
  async averageLoaded(ctx: VerbContext, body?: { average?: string }) {
    const { average } = need('averageLoaded', body, 'average');
    const entity = idOf(ctx, 'g5-average', average as string);
    const shown = await seen<{ state: string | null; usage: number | null }>(
      ctx,
      `Read ${entity}`,
      `const s = by[${JSON.stringify(entity)}]; return { done: num(${JSON.stringify(entity)}) !== null && !!s && s.attributes.buffer_usage_ratio === 1, state: s ? s.state : null, usage: s && s.attributes.buffer_usage_ratio !== undefined ? s.attributes.buffer_usage_ratio : null };`,
    );
    return { loaded: shown.ok, state: shown.data.state, usage: shown.data.usage };
  },

  async averageIs(ctx: VerbContext, body?: { average?: string; value?: string }) {
    const { average, value } = need('averageIs', body, 'average', 'value');
    const entity = idOf(ctx, 'g5-average', average as string);
    const shown = await seen<{ value: number | null; state: string | null }>(
      ctx,
      `Read ${entity}`,
      `const s = by[${JSON.stringify(entity)}]; return { done: num(${JSON.stringify(entity)}) === ${Number(value)}, value: num(${JSON.stringify(entity)}), state: s ? s.state : null };`,
    );
    return { matches: shown.ok, value: shown.data.value, state: shown.data.state };
  },

  // --- Trend ------------------------------------------------------------------

  async makeTrend(ctx: VerbContext, body?: { trend?: string; reading?: string }) {
    const { trend, reading } = need('makeTrend', body, 'trend', 'reading');
    const named = unique(trend as string);
    const source = made(ctx, 'g5-reading', reading as string);
    const out = await inPage<{ entry: string | null; errors: unknown }>(
      ctx,
      `Make the trend "${named}"`,
      { named, source: source.id },
      `return await flow('trend', [{ name: args.named, entity_id: args.source }, {}]);`,
    );
    if (!out.entry) throw new Error(`The trend was refused: ${JSON.stringify(out.errors)}`);
    toTidy(ctx, `entry:${out.entry}`);
    remember(ctx, 'g5-trend', trend as string, { name: named, id: `binary_sensor.${slug(named)}`, previous: out.entry });
    const shown = await seen(ctx, `Wait for "${named}"`, `return { done: !!by[${JSON.stringify(`binary_sensor.${slug(named)}`)}] };`);
    return { created: shown.ok };
  },

  // Settings > Trend options > Invert the result, then Submit.
  async setTrendInverted(ctx: VerbContext, body?: { trend?: string; inverted?: string }) {
    const { trend, inverted } = need('setTrendInverted', body, 'trend', 'inverted');
    const entry = made(ctx, 'g5-trend', trend as string);
    await openHelperOptions(ctx, entry.id as string, 'Trend options');
    await setFlowSwitch(ctx, 'Invert the result', inverted === 'true');
    return { changed: await submitOptions(ctx) };
  },

  async trendIs(ctx: VerbContext, body?: { trend?: string; state?: string }) {
    const { trend, state } = need('trendIs', body, 'trend', 'state');
    const entity = idOf(ctx, 'g5-trend', trend as string);
    const shown = await seen<{ state: string | null; samples: number | null }>(
      ctx,
      `Read ${entity}`,
      `const s = by[${JSON.stringify(entity)}]; return { done: !!s && s.state === ${JSON.stringify(state)}, state: s ? s.state : null, samples: s && s.attributes.sample_count !== undefined ? s.attributes.sample_count : null };`,
    );
    return { matches: shown.ok, state: shown.data.state, samples: shown.data.samples };
  },

  // --- Clean up ---------------------------------------------------------------

  // Remove everything this scenario made, newest first, and put the rooms and
  // visibility of the demo lights back as they were.
  async tidy(ctx: VerbContext) {
    const items = ((ctx.state.get(TIDY_KEY) ?? []) as string[]).slice().reverse();
    const out = await inPage<{ removed: number; failed: string[] }>(
      ctx,
      'Remove what this scenario made',
      { items },
      `
      let removed = 0; const failed = [];
      for (const item of args.items) {
        const [kind, first, second] = item.split(':');
        try {
          if (kind === 'entry') await api('DELETE', 'config/config_entries/entry/' + first);
          else if (kind === 'schedule') await ws({ type: 'schedule/delete', schedule_id: first });
          else if (kind === 'counter') await ws({ type: 'counter/delete', counter_id: first });
          else if (kind === 'input_number') await ws({ type: 'input_number/delete', input_number_id: first });
          else if (kind === 'input_boolean') await ws({ type: 'input_boolean/delete', input_boolean_id: first });
          else if (kind === 'device-area') await ws({ type: 'config/device_registry/update', device_id: first, area_id: second || null });
          else if (kind === 'unhide') await ws({ type: 'config/entity_registry/update', entity_id: first, hidden_by: null });
          else if (kind === 'area') await ws({ type: 'config/area_registry/delete', area_id: first });
          else throw new Error('unknown item ' + kind);
          removed += 1;
        } catch (e) {
          failed.push(item + ' ' + String((e && e.message) || e.code || e).slice(0, 80));
        }
      }
      return { removed, failed };
      `,
    );
    ctx.state.set(TIDY_KEY, []);
    return { removed: out.removed, failed: out.failed.join('; ') };
  },
};

const ALL_LIGHTS = ['light.bed_light', 'light.ceiling_lights', 'light.kitchen_lights'];

/** The demo light a feature calls "Bed Light" etc. */
function lightEntity(name: string): string {
  const entity = `light.${slug(name)}`;
  if (!ALL_LIGHTS.includes(entity)) throw new Error(`"${name}" is not one of the three lights this scenario uses`);
  return entity;
}

/** Move a reading's number, then wait for its sensor and every flag built on it. */
async function moveTo(ctx: VerbContext, reading: string, value: number): Promise<{ moved: boolean }> {
  const entry = made(ctx, 'g5-reading', reading);
  await inPage(ctx, `Move "${entry.name}" to ${value}`, { entity: `input_number.${entry.previous}_dial`, value }, `await service('input_number', 'set_value', { entity_id: args.entity, value: args.value });`);
  const flags = (ctx.state.get(`g5:flags:${reading}`) ?? []) as string[];
  const shown = await seen(
    ctx,
    `Wait for "${entry.name}" and what is built on it to read ${value}`,
    // A threshold flag has taken a reading in once its sensor_value is that number.
    `return { done: num(${JSON.stringify(entry.id)}) === ${value} && ${JSON.stringify(flags)}.every((id) => by[id] && Number(by[id].attributes.sensor_value) === ${value}) };`,
  );
  return { moved: shown.ok };
}

const FLOW = 'dialog-data-entry-flow';

/** The helper's settings (its own link, as in the address bar), then its "<Kind> options" row. */
async function openHelperOptions(ctx: VerbContext, entityId: string, row: string): Promise<void> {
  await goto(ctx, `/config/helpers?more-info-entity-id=${entityId}&more-info-view=settings`, `Open the settings of ${entityId}`);
  const options = target('ha-list-item-button', { textIncludes: row, within: MORE_INFO });
  await waitFor(ctx, options, `Wait for ${row}`, 20_000);
  await press(ctx, options, `Open ${row}`);
  await waitFor(ctx, target('ha-button[slot="primaryAction"]', { within: FLOW }), `Wait for the ${row} form`, 15_000);
}

/** Press the form's switch labelled `label` only when it is not already as wanted. */
async function setFlowSwitch(ctx: VerbContext, label: string, wanted: boolean): Promise<void> {
  const now = await read<{ on: boolean | null }>(
    ctx,
    `(ha) => { const flow = ha.deepAll('${FLOW}')[0]; const sw = flow ? ha.deepAll('ha-switch', flow).find((s) => ha.visible(s) && ha.text(s) === ${JSON.stringify(label)}) : null; return { on: sw ? !!sw.checked : null }; }`,
    `Read the ${label} switch`,
  );
  if (now.on === null) throw new Error(`No "${label}" switch in the options`);
  if (now.on !== wanted) await press(ctx, target('ha-switch', { text: label, within: FLOW }), `Turn ${label} ${wanted ? 'on' : 'off'}`);
}

/** Submit the options (and Finish, if Home Assistant shows a last step); true once the dialog is gone. */
async function submitOptions(ctx: VerbContext): Promise<boolean> {
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: FLOW }), 'Press Submit');
  const done = await until<{ button: string; open: boolean }>(
    ctx,
    `(ha) => { const flow = ha.deepAll('${FLOW}')[0]; const button = flow ? ha.deepAll('ha-button[slot="primaryAction"]', flow).filter(ha.visible).map(ha.text)[0] || '' : ''; const open = ha.deepAll('${FLOW}').some((f) => ha.deepAll('ha-button', f).some(ha.visible)); return { done: !open || button === 'Finish', button, open }; }`,
    'Wait for Home Assistant to save the options',
    15_000,
  );
  if (done.data?.open && done.data.button === 'Finish') await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Finish', within: FLOW }), 'Press Finish');
  return done.satisfied;
}

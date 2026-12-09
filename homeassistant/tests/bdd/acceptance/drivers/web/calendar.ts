import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, goto, press, read, target, type, until, waitFor } from './home.js';
import { markOne, pickOption, remembered, tag } from './more-info.js';

// Calendar (/calendar, src/panels/calendar in home-assistant/frontend): every
// calendar of the home in one FullCalendar view (Month, Week, Day, and
// "List (7 days)", which starts today). Clicking a day in Month opens that
// day; "Add event" then proposes it. Clicking an event opens its details
// (Edit event, Delete event); a repeating event asks whether the change is
// for "Only this event" or "This and all future events".
//
// Calendars are Local calendars a scenario sets up itself (integrations
// driver: hasCalendar, remembered as `calendar:<name>`, tagged per run) and
// deletes at the end. Other scenarios leave calendars of their own on the
// shared instance, so the event editor is always told which calendar to use.
// Events carry a per-run tag too (`event:<name>`).

const PANEL = 'ha-panel-calendar';
const FC = 'ha-full-calendar';
const EDITOR = 'dialog-calendar-event-editor';
const DETAIL = 'dialog-calendar-event-detail';
const CONFIRM = 'confirm-event-dialog-box';

// How many weeks ahead "each of the coming weeks" looks: enough to show a
// weekly series continues past a deleted occurrence, few enough to page
// through quickly.
const WEEKS_AHEAD = 4;
// The back-to-back events meet at least this far after they are written:
// writing both through the editor takes about a minute on a loaded host, and
// the boundary must still be ahead when the watch begins.
const BOUNDARY_LEAD_MS = 150_000;
// home-assistant/core#177553 concerned the minute after the boundary; the
// watch keeps looking a little longer than that minute.
const WATCH_AFTER_BOUNDARY_MS = 70_000;

const VIEW_TYPES: Readonly<Record<string, string>> = { Month: 'dayGridMonth', Week: 'dayGridWeek', Day: 'dayGridDay', 'List (7 days)': 'listWeek' };

/** The tagged name of a calendar this scenario set up. */
function calendarNamed(ctx: VerbContext, name: string): string {
  return remembered(ctx, `calendar:${name}`);
}

/** The tagged name of an event this scenario wrote (or the name as given). */
function eventNamed(ctx: VerbContext, name: string): string {
  const made = ctx.state.get(`event:${name}`);
  return typeof made === 'string' ? made : name;
}

/** A 'YYYY-MM-DD' date `days` later. */
function addDays(date: string, days: number): string {
  const at = new Date(`${date}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

// Page-side source: the calendar's view and the events it draws, each with
// the day it is drawn on and the calendar it belongs to (the panel hands the
// calendar every event with its calendar's entity id).
const DRAWN = `
  const fc = ha.deepAll('${FC}').find(ha.visible);
  const root = fc ? fc.shadowRoot : null;
  const view = fc && fc.calendar ? fc.calendar.view.type : '';
  const title = fc && fc.calendar ? fc.calendar.view.title : '';
  const hass = document.querySelector('home-assistant').hass;
  const calendarOf = (summary) => {
    const ev = (fc && fc.events ? fc.events : []).find((e) => e.title === summary);
    const id = ev ? (ev.calendar || (ev.extendedProps && ev.extendedProps.calendar)) : null;
    return id && hass.states[id] ? hass.states[id].attributes.friendly_name : null;
  };
  const drawn = [];
  if (root) {
    for (const day of root.querySelectorAll('.ha-fc-list-day')) {
      const marked = day.querySelector('[data-date]');
      const date = marked ? marked.getAttribute('data-date') : null;
      for (const ev of day.querySelectorAll('.ha-fc-list-event')) {
        const t = ev.querySelector('.ha-fc-list-event-title');
        drawn.push({ date, text: ((t || ev).innerText || '').trim() });
      }
    }
    for (const ev of root.querySelectorAll('.ha-fc-event')) {
      if (ev.closest('.ha-fc-list-day') || !ha.visible(ev)) continue;
      const cell = ev.closest('[data-date]');
      drawn.push({ date: cell ? cell.getAttribute('data-date') : null, text: (ev.innerText || '').replace(/\\s+/g, ' ').trim() });
    }
  }
  const today = root ? (() => { const n = root.querySelector('.ha-fc-day-number-today, [aria-current="date"]'); const c = n ? (n.matches('[data-date]') ? n : n.closest('[data-date]')) : null; return c ? c.getAttribute('data-date') : null; })() : null;
`;

interface Drawn extends JsonObject {
  date: string | null;
  text: string;
}

async function drawnNow(ctx: VerbContext, label: string): Promise<{ view: string; title: string; drawn: Drawn[] }> {
  return read<{ view: string; title: string; drawn: Drawn[] }>(ctx, `(ha) => { ${DRAWN} return { view, title, drawn }; }`, label);
}

async function openCalendar(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/calendar', 'Open Calendar');
  await waitFor(ctx, target(FC, { within: PANEL }), 'Wait for Calendar', 20_000);
  await until(ctx, `(ha) => { ${DRAWN} return { done: !!today }; }`, 'Wait for the month to draw', 15_000);
}

/** Press one of the calendar's view buttons and wait for that view. */
async function showView(ctx: VerbContext, label: string): Promise<boolean> {
  const type = VIEW_TYPES[label];
  if (!type) throw new Error(`Unknown calendar view "${label}"`);
  await press(ctx, target(`[aria-label="${label}"]`, { within: FC }), `Show ${label}`);
  const shown = await until(ctx, `(ha) => { ${DRAWN} return { done: view === ${JSON.stringify(type)} }; }`, `Wait for ${label}`, 10_000);
  return shown.satisfied;
}

/** Today, as the calendar marks it (Month view's today cell). */
async function todayInCalendar(ctx: VerbContext): Promise<string> {
  const seen = await until<{ today: string | null }>(ctx, `(ha) => { ${DRAWN} return { done: !!today, today }; }`, 'Find today in the calendar', 10_000);
  const today = seen.data?.today;
  if (!today) throw new Error('The calendar marks no day as today');
  ctx.state.set('calendarToday', today);
  return today;
}

/** In Month view, press the day (Next month first if it is not drawn): the calendar opens that day. */
async function openDay(ctx: VerbContext, date: string): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { found } = await read<{ found: boolean }>(ctx, `(ha) => { ${DRAWN} return { found: !!root && !!root.querySelector('[role="cell"][data-date="${date}"]') }; }`, `Is ${date} drawn?`);
    if (found) break;
    await press(ctx, target('ha-icon-button-next', { within: FC }), 'Show the next month');
  }
  const day = await markOne(
    ctx,
    `(ha) => { const fc = ha.deepAll('${FC}').find(ha.visible); const cell = fc ? fc.shadowRoot.querySelector('[role="cell"][data-date="${date}"]') : null; return cell ? [cell.querySelector('.ha-fc-day-top') || cell] : []; }`,
    `Find ${date} in the month`,
  );
  await press(ctx, target(day), `Open ${date}`);
  const opened = await until(ctx, `(ha) => { ${DRAWN} return { done: view === 'dayGridDay' && !!root.querySelector('[data-date="${date}"]') }; }`, `Wait for ${date}`, 10_000);
  if (!opened.satisfied) throw new Error(`The calendar did not open ${date}`);
}

/** The editor's field for one part of a time ("hours", "minutes") of the start (0) or end (1). */
function timePart(which: 0 | 1, part: 'hours' | 'minutes'): string {
  return `(ha) => {
    const dialog = ha.deepAll('${EDITOR}')[0];
    const times = dialog ? ha.deepAll('ha-base-time-input', dialog).filter(ha.visible) : [];
    const time = times[${which}];
    const field = time ? ha.deepAll('ha-input', time).find((f) => f.name === '${part}') : null;
    return field ? [ha.deepAll('input', field)[0]] : [];
  }`;
}

/** Type a time (24-hour "HH:MM") into the editor's start (0) or end (1), choosing AM or PM in a 12-hour locale. */
async function setTime(ctx: VerbContext, which: 0 | 1, time: string): Promise<void> {
  const [hours, minutes] = time.split(':').map(Number);
  const what = which === 0 ? 'start' : 'end';
  const { twelve, amPm } = await read<{ twelve: boolean; amPm: string }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${EDITOR}')[0];
      const time = dialog ? ha.deepAll('ha-base-time-input', dialog).filter(ha.visible)[${which}] : null;
      return { twelve: !!time && ha.deepAll('ha-select', time).length > 0, amPm: time ? String(time.amPm || '') : '' };
    }`,
    `Read the ${what} time's format`,
  );
  const shownHours = twelve ? hours % 12 || 12 : hours;
  await type(ctx, target(await markOne(ctx, timePart(which, 'hours'), `Find the ${what} hours`)), String(shownHours), `Type the ${what} hours`);
  await type(ctx, target(await markOne(ctx, timePart(which, 'minutes'), `Find the ${what} minutes`)), String(minutes).padStart(2, '0'), `Type the ${what} minutes`);
  const wanted = hours < 12 ? 'AM' : 'PM';
  if (twelve && amPm !== wanted) {
    const face = await markOne(
      ctx,
      `(ha) => { const dialog = ha.deepAll('${EDITOR}')[0]; const time = dialog ? ha.deepAll('ha-base-time-input', dialog).filter(ha.visible)[${which}] : null; return time ? ha.deepAll('ha-picker-field', time).filter(ha.visible).slice(0, 1) : []; }`,
      `Find the ${what} AM/PM`,
    );
    await press(ctx, target(face), `Open the ${what} AM/PM`);
    await press(ctx, target('ha-dropdown-item', { text: wanted, within: EDITOR }), `Choose ${wanted}`);
  }
}

/** Choose the calendar in the open editor (search its name in the calendar picker). */
async function chooseCalendar(ctx: VerbContext, calendar: string): Promise<boolean> {
  const face = await markOne(
    ctx,
    `(ha) => { const dialog = ha.deepAll('${EDITOR}')[0]; const picker = dialog ? ha.deepAll('ha-entity-picker', dialog).find(ha.visible) : null; return picker ? ha.deepAll('ha-picker-field, ha-combo-box-item', picker).filter(ha.visible).slice(0, 1) : []; }`,
    'Find the calendar field',
  );
  await press(ctx, target(face), 'Open the calendar field');
  await pickOption(ctx, calendar);
  const shows = await until(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${EDITOR}')[0];
      const picker = dialog ? ha.deepAll('ha-entity-picker', dialog).find(ha.visible) : null;
      return { done: !!picker && ha.deepAll('*', picker).filter(ha.visible).map(ha.text).includes(${JSON.stringify(calendar)}) };
    }`,
    `Wait for ${calendar} in the calendar field`,
    10_000,
  );
  return shows.satisfied;
}

/** The open editor's summary field. */
const SUMMARY = target('input[name="summary"]', { within: EDITOR });

/**
 * Add an event from the open calendar: on `date` (opened from Month view
 * first) or on today's proposal, with optional start and end times and a
 * weekly repeat. Returns once the editor closed and the event is drawn.
 */
async function addEvent(
  ctx: VerbContext,
  spec: { calendar: string; summary: string; date: string | null; start: string | null; end: string | null; weekly: boolean },
): Promise<boolean> {
  if (spec.date) await openDay(ctx, spec.date);
  await press(ctx, target('ha-button', { text: 'Add event', within: FC }), 'Press Add event');
  await waitFor(ctx, SUMMARY, 'Wait for the event editor');
  await type(ctx, SUMMARY, spec.summary, 'Type what it is');
  if (!(await chooseCalendar(ctx, spec.calendar))) throw new Error(`The editor did not take the calendar ${spec.calendar}`);
  if (spec.start) await setTime(ctx, 0, spec.start);
  if (spec.end) await setTime(ctx, 1, spec.end);
  if (spec.weekly) {
    await press(ctx, target('ha-picker-field[aria-label="Repeat"]', { within: 'ha-recurrence-rule-editor' }), 'Open Repeat');
    await press(ctx, target('ha-dropdown-item', { text: 'Weekly', within: 'ha-recurrence-rule-editor' }), 'Choose Weekly');
  }
  await capture(ctx, `The event "${spec.summary}" before adding it`);
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Add event', within: EDITOR }), 'Add the event');
  const closed = await until<{ error: string }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${EDITOR}')[0];
      const open = !!dialog && ha.deepAll('input[name="summary"]', dialog).some(ha.visible);
      const error = dialog ? ha.deepAll('ha-alert', dialog).filter(ha.visible).map(ha.text).join(' ') : '';
      return { done: !open, error };
    }`,
    'Wait for Home Assistant to add it',
    15_000,
  );
  if (!closed.satisfied) throw new Error(`The editor stayed open: ${closed.data?.error ?? ''}`);
  return true;
}

/** List (7 days) from today, then each following week: the days each event is drawn on, per week. */
async function weeksOf(ctx: VerbContext, summaries: string[]): Promise<Record<string, string[][]>> {
  await openCalendar(ctx);
  await showView(ctx, 'List (7 days)');
  const found: Record<string, string[][]> = Object.fromEntries(summaries.map((s) => [s, [] as string[][]]));
  for (let week = 0; week < WEEKS_AHEAD; week += 1) {
    if (week > 0) {
      const before = (await drawnNow(ctx, 'Note the week')).title;
      await press(ctx, target('ha-icon-button-next', { within: FC }), 'Show the next 7 days');
      await until(ctx, `(ha) => { ${DRAWN} return { done: title !== ${JSON.stringify(before)} }; }`, 'Wait for the next 7 days', 10_000);
    }
    // The list draws once the panel fetched the week's events.
    await until(ctx, `(ha) => { ${DRAWN} return { done: !!root && (drawn.length > 0 || !!root.querySelector('.fc-list-empty, [class*="empty"]')) }; }`, 'Wait for the week to draw', 10_000);
    await capture(ctx, `Week ${week + 1}`);
    const { drawn } = await drawnNow(ctx, `Read week ${week + 1}`);
    for (const summary of summaries) found[summary].push(drawn.filter((d) => d.text.includes(summary)).map((d) => String(d.date)));
  }
  return found;
}

/** Open an event drawn in the list's current week, and its details. */
async function openEvent(ctx: VerbContext, summary: string, date: string | null): Promise<void> {
  // The list draws the week's events once the panel fetched them.
  await until(
    ctx,
    `(ha) => { ${DRAWN} return { done: drawn.some((d) => d.text.includes(${JSON.stringify(summary)}) && (${JSON.stringify(date)} === null || d.date === ${JSON.stringify(date)})) }; }`,
    `Wait for "${summary}"${date ? ` on ${date}` : ''}`,
    15_000,
  );
  const ev = await markOne(
    ctx,
    `(ha) => {
      const fc = ha.deepAll('${FC}').find(ha.visible);
      const root = fc ? fc.shadowRoot : null;
      if (!root) return [];
      const out = [];
      for (const day of root.querySelectorAll('.ha-fc-list-day')) {
        const marked = day.querySelector('[data-date]');
        if (${JSON.stringify(date)} !== null && (!marked || marked.getAttribute('data-date') !== ${JSON.stringify(date)})) continue;
        for (const e of day.querySelectorAll('.ha-fc-list-event')) if ((e.innerText || '').includes(${JSON.stringify(summary)})) out.push(e);
      }
      return out.slice(0, 1);
    }`,
    `Find "${summary}"${date ? ` on ${date}` : ''}`,
  );
  await press(ctx, target(ev), `Open "${summary}"`);
  await waitFor(ctx, target('ha-button', { text: 'Edit event', within: DETAIL }), `Wait for the details of "${summary}"`);
}

/** List (7 days), paged forward until the week holding `date` (the list starts today). */
async function listWeekOf(ctx: VerbContext, date: string): Promise<void> {
  await openCalendar(ctx);
  const today = await todayInCalendar(ctx);
  await showView(ctx, 'List (7 days)');
  const weeks = Math.floor((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / (7 * 86_400_000));
  for (let week = 0; week < weeks; week += 1) {
    const before = (await drawnNow(ctx, 'Note the week')).title;
    await press(ctx, target('ha-icon-button-next', { within: FC }), 'Show the next 7 days');
    await until(ctx, `(ha) => { ${DRAWN} return { done: title !== ${JSON.stringify(before)} }; }`, 'Wait for the next 7 days', 10_000);
  }
}

/** Answer the recurring-event question: "Only this event" or "This and all future events", then confirm. */
async function answerRange(ctx: VerbContext, range: 'this' | 'future'): Promise<boolean> {
  const option = target(`ha-radio-option[value="${range}"]`, { within: CONFIRM });
  await waitFor(ctx, option, 'Wait for which events to change');
  await press(ctx, option, range === 'this' ? 'Choose Only this event' : 'Choose This and all future events');
  await press(ctx, target('ha-button[slot="primaryAction"]', { within: CONFIRM }), 'Confirm');
  const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${CONFIRM}').some((d) => ha.deepAll('ha-radio-option', d).some(ha.visible)) && !ha.deepAll('${DETAIL}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) && !ha.deepAll('${EDITOR}').some((d) => ha.deepAll('input[name="summary"]', d).some(ha.visible)) })`, 'Wait for the change to land', 15_000);
  return closed.satisfied;
}

/** Wall-clock "HH:MM" in Home Assistant's time zone (as the editor reads times), `ms` from now. */
async function clockIn(ctx: VerbContext, ms: number): Promise<{ hhmm: string; date: string; at: number }> {
  return read<{ hhmm: string; date: string; at: number }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${EDITOR}')[0];
      const hass = document.querySelector('home-assistant').hass;
      const zone = (dialog && dialog._timeZone) || hass.config.time_zone;
      const at = Math.ceil((Date.now() + ${ms}) / 60000) * 60000;
      const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(at)).map((p) => [p.type, p.value]));
      return { hhmm: parts.hour + ':' + parts.minute, date: parts.year + '-' + parts.month + '-' + parts.day, at };
    }`,
    'Work out the time',
  );
}

export const verbs = {
  // Calendar > the day (from Month) > Add event: what it is, which calendar,
  // its start time (the end follows), Add.
  async createOnDay(ctx: VerbContext, body?: { summary?: string; calendar?: string; day?: string; time?: string }): Promise<{ event: string; day: string; added: boolean }> {
    if (!body?.summary || !body.calendar || !body.day || !body.time) throw new Error('createOnDay needs the event, the calendar, the day and the time');
    const event = `${body.summary} ${tag()}`;
    ctx.state.set(`event:${body.summary}`, event);
    await openCalendar(ctx);
    const today = await todayInCalendar(ctx);
    const offsets: Record<string, number> = { today: 0, tomorrow: 1, 'the day after tomorrow': 2 };
    if (!(body.day in offsets)) throw new Error(`Unknown day "${body.day}"; known: ${Object.keys(offsets).join(', ')}`);
    const date = addDays(today, offsets[body.day]);
    ctx.state.set(`eventDay:${body.summary}`, date);
    const added = await addEvent(ctx, { calendar: calendarNamed(ctx, body.calendar), summary: event, date, start: body.time, end: null, weekly: false });
    return { event, day: date, added };
  },

  // A weekly event starting tomorrow at midnight (the day's proposal): it is
  // never on while the back-to-back events meet today.
  async createWeekly(ctx: VerbContext, body?: { summary?: string; calendar?: string }): Promise<{ event: string; firstDay: string; added: boolean }> {
    if (!body?.summary || !body.calendar) throw new Error('createWeekly needs the event and the calendar');
    const event = `${body.summary} ${tag()}`;
    ctx.state.set(`event:${body.summary}`, event);
    await openCalendar(ctx);
    const firstDay = addDays(await todayInCalendar(ctx), 1);
    ctx.state.set(`eventDay:${body.summary}`, firstDay);
    const added = await addEvent(ctx, { calendar: calendarNamed(ctx, body.calendar), summary: event, date: firstDay, start: null, end: null, weekly: true });
    return { event, firstDay, added };
  },

  // The event is drawn on its day: in Month view, on that day's cell.
  async shownOnDay(ctx: VerbContext, body?: { summary?: string; calendar?: string }): Promise<{ event: string; day: string; days: string[]; calendar: string | null; onDay: boolean; inCalendar: boolean }> {
    if (!body?.summary || !body.calendar) throw new Error('shownOnDay needs the event and the calendar');
    const event = eventNamed(ctx, body.summary);
    const day = remembered(ctx, `eventDay:${body.summary}`);
    await openCalendar(ctx);
    const seen = await until<{ days: string[]; calendar: string | null }>(
      ctx,
      `(ha) => {
        ${DRAWN}
        const days = drawn.filter((d) => d.text.includes(${JSON.stringify(event)})).map((d) => d.date);
        return { done: days.includes(${JSON.stringify(day)}), days, calendar: calendarOf(${JSON.stringify(event)}) };
      }`,
      `Wait for "${event}" on ${day}`,
      15_000,
    );
    await capture(ctx, `"${event}" in the month`);
    const calendar = seen.data?.calendar ?? null;
    return { event, day, days: seen.data?.days ?? [], calendar, onDay: seen.satisfied, inCalendar: calendar === calendarNamed(ctx, body.calendar) };
  },

  // The weekly event is drawn once in each of the coming weeks (List, 7 days at a time).
  async inEachWeek(ctx: VerbContext, body?: { summary?: string }): Promise<{ event: string; weeks: string[][]; everyWeek: boolean }> {
    if (!body?.summary) throw new Error('inEachWeek needs the event');
    const event = eventNamed(ctx, body.summary);
    const weeks = (await weeksOf(ctx, [event]))[event];
    return { event, weeks, everyWeek: weeks.length === WEEKS_AHEAD && weeks.every((w) => w.length === 1) };
  },

  // Two events in the calendar that meet a few minutes from now: the first
  // from the top of this hour until then, the second from then for 15 min.
  async backToBack(ctx: VerbContext, body?: { first?: string; second?: string; calendar?: string }): Promise<{ first: string; second: string; meetAt: string; added: boolean }> {
    if (!body?.first || !body.second || !body.calendar) throw new Error('backToBack needs both events and the calendar');
    const calendar = calendarNamed(ctx, body.calendar);
    const runTag = tag();
    const first = `${body.first} ${runTag}`;
    const second = `${body.second} ${runTag}`;
    ctx.state.set(`event:${body.first}`, first);
    ctx.state.set(`event:${body.second}`, second);
    await openCalendar(ctx);
    const meet = await clockIn(ctx, BOUNDARY_LEAD_MS);
    const after = await clockIn(ctx, BOUNDARY_LEAD_MS + 15 * 60_000);
    // Today's proposal starts at the top of this hour: already under way.
    const one = await addEvent(ctx, { calendar, summary: first, date: null, start: null, end: meet.hhmm, weekly: false });
    const two = await addEvent(ctx, { calendar, summary: second, date: null, start: meet.hhmm, end: after.hhmm, weekly: false });
    ctx.state.set('meetAt', String(meet.at));
    ctx.state.set('meetCalendar', calendar);
    return { first, second, meetAt: meet.hhmm, added: one && two };
  },

  // Watch the calendar's state from before the moment the events meet until
  // over a minute after: whether it was ever off, and that it moved on to the
  // second event. The watch is the person looking at it; nothing is changed.
  async watchBoundary(ctx: VerbContext, body?: { second?: string }): Promise<{ passed: boolean; everOff: boolean; lastState: string | null; lastEvent: string | null }> {
    if (!body?.second) throw new Error('watchBoundary needs the second event');
    const calendar = remembered(ctx, 'meetCalendar');
    const second = eventNamed(ctx, body.second);
    const meetAt = Number(remembered(ctx, 'meetAt'));
    const watch = await until<{ state: string | null; message: string | null }>(
      ctx,
      `() => {
        const hass = document.querySelector('home-assistant').hass;
        const found = Object.values(hass.states).filter((s) => s.entity_id.startsWith('calendar.') && s.attributes.friendly_name === ${JSON.stringify(calendar)});
        const entity = found.length === 1 ? found[0] : null;
        const state = entity ? entity.state : null;
        const message = entity ? entity.attributes.message || null : null;
        if (message === ${JSON.stringify(second)} && !window.__bddSecondSince) window.__bddSecondSince = Date.now();
        const settled = !!window.__bddSecondSince && Date.now() >= Math.max(window.__bddSecondSince, ${meetAt}) + ${WATCH_AFTER_BOUNDARY_MS};
        return { done: settled, state, message, off: state !== 'on' };
      }`,
      'Watch the calendar until well past the moment the events meet',
      BOUNDARY_LEAD_MS + WATCH_AFTER_BOUNDARY_MS + 240_000,
      ['off'],
    );
    await capture(ctx, 'After the events met');
    const result = { passed: watch.satisfied, everOff: watch.ever.off === true, lastState: watch.data?.state ?? null, lastEvent: watch.data?.message ?? null };
    ctx.state.set('boundaryWatch', JSON.stringify(result));
    return result;
  },

  // What the watch saw: on throughout, now on with the second event.
  async stayedOn(ctx: VerbContext): Promise<{ passed: boolean; everOff: boolean; lastState: string | null; stayedOn: boolean }> {
    const seen = JSON.parse(remembered(ctx, 'boundaryWatch')) as { passed: boolean; everOff: boolean; lastState: string | null };
    return { ...seen, stayedOn: seen.passed && !seen.everOff && seen.lastState === 'on' };
  },

  // The weekly event, then just one occurrence: the one in the week after
  // its first (List, 7 days), deleted as "Only this event".
  async deleteOneOccurrence(ctx: VerbContext, body?: { summary?: string }): Promise<{ event: string; day: string; deleted: boolean }> {
    if (!body?.summary) throw new Error('deleteOneOccurrence needs the event');
    const event = eventNamed(ctx, body.summary);
    const day = addDays(remembered(ctx, `eventDay:${body.summary}`), 7);
    await listWeekOf(ctx, day);
    await openEvent(ctx, event, day);
    await press(ctx, target('ha-button', { text: 'Delete event', within: DETAIL }), 'Press Delete event');
    return { event, day, deleted: await answerRange(ctx, 'this') };
  },

  // Rename the series from its first occurrence: Edit event, the new name,
  // Save event, "This and all future events".
  async renameSeries(ctx: VerbContext, body?: { from?: string; to?: string }): Promise<{ event: string; renamed: boolean }> {
    if (!body?.from || !body.to) throw new Error('renameSeries needs the old and the new name');
    const from = eventNamed(ctx, body.from);
    const to = `${body.to} ${tag()}`;
    const day = remembered(ctx, `eventDay:${body.from}`);
    await listWeekOf(ctx, day);
    await openEvent(ctx, from, day);
    await press(ctx, target('ha-button', { text: 'Edit event', within: DETAIL }), 'Press Edit event');
    await waitFor(ctx, SUMMARY, 'Wait for the event editor');
    await type(ctx, SUMMARY, to, 'Type the new name');
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save event', within: EDITOR }), 'Press Save event');
    const renamed = await answerRange(ctx, 'future');
    ctx.state.set(`event:${body.to}`, to);
    ctx.state.set(`eventDay:${body.to}`, day);
    return { event: to, renamed };
  },

  // Delete the series from its first occurrence: Delete event, "This and all future events".
  async deleteSeries(ctx: VerbContext, body?: { summary?: string }): Promise<{ event: string; deleted: boolean }> {
    if (!body?.summary) throw new Error('deleteSeries needs the event');
    const event = eventNamed(ctx, body.summary);
    const day = remembered(ctx, `eventDay:${body.summary}`);
    await listWeekOf(ctx, day);
    await openEvent(ctx, event, day);
    await press(ctx, target('ha-button', { text: 'Delete event', within: DETAIL }), 'Press Delete event');
    return { event, deleted: await answerRange(ctx, 'future') };
  },

  // Week by week (List, 7 days from today): which weeks draw the event. The
  // first week holds its first day; `skipped` names the week deleted.
  async weeksDrawn(ctx: VerbContext, body?: { summary?: string; old?: string }): Promise<{ event: string; weeks: string[][]; firstWeek: boolean; nextWeek: boolean; weeksAfter: boolean; oldGone: boolean; nowhere: boolean }> {
    if (!body?.summary) throw new Error('weeksDrawn needs the event');
    const event = eventNamed(ctx, body.summary);
    const old = body.old ? eventNamed(ctx, body.old) : null;
    const found = await weeksOf(ctx, old ? [event, old] : [event]);
    const weeks = found[event];
    const has = (w: number) => (weeks[w]?.length ?? 0) === 1;
    return {
      event,
      weeks,
      firstWeek: has(0),
      nextWeek: has(1),
      weeksAfter: weeks.slice(2).length === WEEKS_AHEAD - 2 && weeks.slice(2).every((w) => w.length === 1),
      oldGone: old ? found[old].every((w) => w.length === 0) : true,
      nowhere: weeks.every((w) => w.length === 0),
    };
  },

  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openCalendar(ctx);
    return { opened: true };
  },

  // Both events are drawn on the same screen, each under its own calendar.
  async drawnTogether(ctx: VerbContext, body?: { first?: string; firstCalendar?: string; second?: string; secondCalendar?: string }): Promise<{ view: string; drawn: string[]; together: boolean; calendars: (string | null)[]; ownCalendars: boolean }> {
    if (!body?.first || !body.second) throw new Error('drawnTogether needs both events');
    const names = [eventNamed(ctx, body.first), eventNamed(ctx, body.second)];
    const seen = await until<{ view: string; drawn: string[]; calendars: (string | null)[] }>(
      ctx,
      `(ha) => {
        ${DRAWN}
        const names = ${JSON.stringify(names)};
        const shown = drawn.map((d) => d.text);
        return { done: names.every((n) => shown.some((t) => t.includes(n))), view, drawn: shown.slice(0, 30), calendars: names.map(calendarOf) };
      }`,
      'Wait for both events',
      15_000,
    );
    await capture(ctx, 'Both events');
    const calendars = seen.data?.calendars ?? [];
    const wanted = [body.firstCalendar, body.secondCalendar].map((c) => (c ? calendarNamed(ctx, c) : null));
    return {
      view: seen.data?.view ?? '',
      drawn: seen.data?.drawn ?? [],
      together: seen.satisfied,
      calendars,
      ownCalendars: wanted.every((w, i) => w === null || calendars[i] === w),
    };
  },

  async showList(ctx: VerbContext): Promise<{ shown: boolean }> {
    return { shown: await showView(ctx, 'List (7 days)') };
  },

  // Day view, then forward to the day ("tomorrow"), counted from the today
  // the calendar marked when it was opened.
  async showDay(ctx: VerbContext, body?: { day?: string }): Promise<{ day: string; shown: boolean }> {
    const offsets: Record<string, number> = { today: 0, tomorrow: 1, 'the day after tomorrow': 2 };
    if (!body?.day || !(body.day in offsets)) throw new Error(`showDay needs a day; known: ${Object.keys(offsets).join(', ')}`);
    const day = addDays(remembered(ctx, 'calendarToday'), offsets[body.day]);
    await showView(ctx, 'Day');
    for (let i = 0; i < 4; i += 1) {
      const { drawnDay } = await read<{ drawnDay: string | null }>(ctx, `(ha) => { ${DRAWN} const cell = root ? root.querySelector('[role="cell"][data-date]') : null; return { drawnDay: cell ? cell.getAttribute('data-date') : null }; }`, 'Which day is shown?');
      if (drawnDay === day) break;
      await press(ctx, target('ha-icon-button-next', { within: FC }), 'Show the next day');
    }
    const shown = await until(ctx, `(ha) => { ${DRAWN} return { done: view === 'dayGridDay' && !!root.querySelector('[role="cell"][data-date="${day}"]') }; }`, `Wait for ${day}`, 10_000);
    await capture(ctx, `The day ${day}`);
    return { day, shown: shown.satisfied };
  },

  // The day on screen draws the event.
  async dayShows(ctx: VerbContext, body?: { summary?: string }): Promise<{ drawn: string[]; shows: boolean }> {
    if (!body?.summary) throw new Error('dayShows needs the event');
    const event = eventNamed(ctx, body.summary);
    const seen = await until<{ drawn: string[] }>(
      ctx,
      `(ha) => { ${DRAWN} const texts = drawn.map((d) => d.text); return { done: view === 'dayGridDay' && texts.some((t) => t.includes(${JSON.stringify(event)})), drawn: texts }; }`,
      `Wait for "${event}" on the day`,
      10_000,
    );
    return { drawn: seen.data?.drawn ?? [], shows: seen.satisfied };
  },

  // The day on screen (drawn, with its events loaded) does not draw the event.
  async dayHides(ctx: VerbContext, body?: { summary?: string }): Promise<{ drawn: string[]; hides: boolean }> {
    if (!body?.summary) throw new Error('dayHides needs the event');
    const event = eventNamed(ctx, body.summary);
    const { view, drawn } = await drawnNow(ctx, 'Read the day');
    const texts = drawn.map((d) => d.text);
    return { drawn: texts, hides: view === 'dayGridDay' && texts.length > 0 && !texts.some((t) => t.includes(event)) };
  },
};

export const verbsMeta = {
  createOnDay: { title: 'Add an event on a day' },
  createWeekly: { title: 'Add a weekly event' },
  shownOnDay: { title: 'Find the event on its day' },
  inEachWeek: { title: 'Find the event in each coming week' },
  backToBack: { title: 'Add two events that meet' },
  watchBoundary: { title: 'Watch the calendar as the events meet' },
  stayedOn: { title: 'Read what the watch saw' },
  deleteOneOccurrence: { title: 'Delete one occurrence' },
  renameSeries: { title: 'Rename the whole series' },
  deleteSeries: { title: 'Delete the whole series' },
  weeksDrawn: { title: 'Read the event week by week' },
  open: { title: 'Open Calendar' },
  drawnTogether: { title: 'Find both events together' },
  showList: { title: 'Show the 7-day list' },
  showDay: { title: 'Show one day' },
  dayShows: { title: 'Find the event on the day' },
  dayHides: { title: 'Check the event is not on the day' },
};

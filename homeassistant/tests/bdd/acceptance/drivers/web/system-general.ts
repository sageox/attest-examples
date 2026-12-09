import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, observe, press, target, type, until, waitFor } from './home.js';
import { appears, need, openPage } from './settings-home.js';

// Settings > System > General (/config/general): the home's name, then its
// regional settings (time zone, unit system, currency, country, language).
// Two cards, two Save buttons: the name saves on its own; the regional Save
// sends every regional field at once.
//
// These settings belong to the whole installation, so every scenario that
// changes one is @restart (it runs alone) and puts the value back before it
// ends. What HA saved is read from its own /api/config.

const PAGE = '/config/general';
const SECTION = 'ha-config-section-general';
// The cards in page order: home name, location, regional settings. Each Save
// is a light-DOM child of its card inside the section's shadow root.
const NAME_CARD = 'ha-card:nth-of-type(1)';
const REGIONAL_CARD = 'ha-card:nth-of-type(3)';

const PICKERS = {
  timeZone: { host: 'ha-timezone-picker', what: 'time zones' },
  currency: { host: 'ha-currency-picker', what: 'currencies' },
  country: { host: 'ha-country-picker', what: 'countries' },
  language: { host: 'ha-language-picker', what: 'languages' },
} as const;

// The unit system choices, by the name the page gives each (its description
// line; the headline is an example such as "Fahrenheit, pounds").
const UNIT_SYSTEMS: Readonly<Record<string, { value: string; temperature: string }>> = {
  Metric: { value: 'metric', temperature: '°C' },
  'US customary': { value: 'us_customary', temperature: '°F' },
};

interface CoreConfig extends JsonObject {
  location_name: string;
  time_zone: string;
  currency: string;
  country: string | null;
  language: string;
  temperature: string;
}

const CONFIG = `(c) => ({ location_name: c.location_name, time_zone: c.time_zone, currency: c.currency, country: c.country ?? null, language: c.language, temperature: c.unit_system ? c.unit_system.temperature : null })`;

/**
 * What HA has saved, polled until `condition` (source over CONFIG's shape)
 * holds. On `ready`, its REST /api/config (read-only observation). Any other
 * slot has no observer token, so there it is the core config HA pushes to the
 * page over its websocket (hass.config): the same record, as the frontend
 * receives it after every change.
 */
async function saved(ctx: VerbContext, condition: string, label: string): Promise<{ satisfied: boolean; config: CoreConfig | null }> {
  // The poll's `done` flag is not part of the settings; leaving it in would
  // make "everything is back" compare it too.
  const settings = (data: (CoreConfig & { done?: boolean }) | null): CoreConfig | null => {
    if (!data || typeof data.language !== 'string') return null;
    const { done: _done, ...rest } = data;
    return rest as CoreConfig;
  };
  if (ctx.state.get('haSlot') === 'ready') {
    const seen = await observe<CoreConfig & { done: boolean }>(ctx, '/api/config', `(c) => { const v = (${CONFIG})(c); return { ...v, done: (${condition})(v) }; }`, label);
    return { satisfied: seen.satisfied, config: settings(seen.data) };
  }
  const seen = await until<CoreConfig & { done: boolean }>(
    ctx,
    `() => { const root = document.querySelector('home-assistant'); const c = root && root.hass ? root.hass.config : null; if (!c) return { done: false }; const v = (${CONFIG})(c); return { ...v, done: (${condition})(v) }; }`,
    label,
    10_000,
  );
  return { satisfied: seen.satisfied, config: settings(seen.data) };
}

/** A country's English name as the country picker lists it ("CA" -> "Canada"). */
function countryName(code: string): string {
  return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
}

/** Remember the settings as the scenario found them, once, so the last step can put them back. */
async function rememberBefore(ctx: VerbContext): Promise<void> {
  if (ctx.state.get('generalBefore')) return;
  const before = await saved(ctx, '() => true', 'Note the settings as they are');
  if (!before.config) throw new Error('Could not read the current settings from Home Assistant');
  ctx.state.set('generalBefore', before.config);
}

async function openGeneral(ctx: VerbContext): Promise<void> {
  const here = await until<{ path: string }>(ctx, '() => ({ done: true, path: location.pathname })', 'Note the page', 1_000);
  if (here.data?.path !== PAGE) await openPage(ctx, PAGE, 'Open Settings > System > General');
  await waitFor(ctx, target('ha-picker-field', { within: PICKERS.timeZone.host }), 'Wait for the regional settings');
}

async function saveRegional(ctx: VerbContext, what: string): Promise<void> {
  await press(ctx, target(`${REGIONAL_CARD} ha-progress-button`, { text: 'Save', within: SECTION }), `Save the regional settings (${what})`);
}

/** Open one regional picker and choose the option with a line reading exactly `line`. */
async function choose(ctx: VerbContext, picker: keyof typeof PICKERS, search: string, line: string): Promise<void> {
  const { host, what } = PICKERS[picker];
  const valueNow = `(ha) => { const el = ha.deepAll('${host}')[0]; return el ? el.value ?? null : null; }`;
  const before = await until<{ value: string | null }>(ctx, `(ha) => ({ done: true, value: (${valueNow})(ha) })`, `Note the ${what} field`, 1_000);
  await press(ctx, target('button#trigger', { within: host }), `Open the ${what}`);
  const box = target('input', { within: host });
  await waitFor(ctx, box, `Wait for the ${what} search box`);
  await type(ctx, box, search, `Search the ${what} for "${search}"`);
  const option = target('ha-list-item-option', { text: line, within: host });
  await waitFor(ctx, option, `Wait for "${line}" among the ${what}`);
  await press(ctx, option, `Choose "${line}"`);
  // The picker hands its new value to the page only once its list has finished
  // closing (ha-generic-picker _hidePicker), so a Save pressed straight after
  // the click would still send the old value.
  const settled = await until(
    ctx,
    `(ha) => { const value = (${valueNow})(ha); const open = ha.deepAll('ha-list-item-option', ha.deepAll('${host}')[0]).some(ha.visible); return { done: !open && value !== ${JSON.stringify(before.data?.value ?? null)}, value, open }; }`,
    `Wait for the ${what} field to take "${line}"`,
    10_000,
  );
  if (!settled.satisfied) throw new Error(`The ${what} field did not take "${line}"`);
}

async function setUnitSystem(ctx: VerbContext, name: string): Promise<string> {
  const system = UNIT_SYSTEMS[name];
  if (!system) throw new Error(`Unknown unit system "${name}"; known: ${Object.keys(UNIT_SYSTEMS).join(', ')}`);
  await press(ctx, target('label.option', { text: name, within: 'ha-select-box' }), `Choose "${name}"`);
  // Offered only when the unit system differs from the saved one. Left on, it
  // also rewrites the unit of every distance or speed sensor; temperature
  // follows the unit system either way, which is all this scenario checks, so
  // it is turned off to keep the shared instance's sensors as they were.
  const update = target('ha-checkbox', { textIncludes: 'Update the unit of all sensors', within: SECTION });
  if (await appears(ctx, update, 'Look for "Update the unit of all sensors"', 3_000)) {
    await press(ctx, update, 'Leave the other sensors\' units alone');
  }
  return system.temperature;
}

export const verbs = {
  async renameHome(ctx: VerbContext, body?: { name?: string }) {
    const { name } = need('renameHome', body, 'name');
    await rememberBefore(ctx);
    await openGeneral(ctx);
    await type(ctx, target('input', { within: 'ha-input[name="name"]' }), name, `Name the home "${name}"`);
    await press(ctx, target(`${NAME_CARD} ha-progress-button`, { text: 'Save', within: SECTION }), 'Save the name');
    const after = await saved(ctx, `(v) => v.location_name === ${JSON.stringify(name)}`, 'Wait for Home Assistant to save the name');
    return { name, saved: after.satisfied };
  },

  async setTimeZone(ctx: VerbContext, body?: { zone?: string }) {
    const { zone } = need('setTimeZone', body, 'zone');
    await rememberBefore(ctx);
    await openGeneral(ctx);
    // Options read "+12:00 New Zealand Time - Auckland, ..." over the zone's id.
    await choose(ctx, 'timeZone', zone.split('/').pop() ?? zone, zone);
    await saveRegional(ctx, zone);
    const after = await saved(ctx, `(v) => v.time_zone === ${JSON.stringify(zone)}`, 'Wait for Home Assistant to save the time zone');
    return { zone, saved: after.satisfied };
  },

  async setUnitSystem(ctx: VerbContext, body?: { system?: string }) {
    const { system } = need('setUnitSystem', body, 'system');
    await rememberBefore(ctx);
    await openGeneral(ctx);
    const temperature = await setUnitSystem(ctx, system);
    await saveRegional(ctx, system);
    const after = await saved(ctx, `(v) => v.temperature === ${JSON.stringify(temperature)}`, 'Wait for Home Assistant to save the unit system');
    return { system, saved: after.satisfied };
  },

  async setCurrency(ctx: VerbContext, body?: { currency?: string }) {
    const { currency } = need('setCurrency', body, 'currency');
    await rememberBefore(ctx);
    await openGeneral(ctx);
    // Options read "New Zealand Dollar (NZ$)" over the ISO code.
    await choose(ctx, 'currency', currency, currency);
    await saveRegional(ctx, currency);
    const after = await saved(ctx, `(v) => v.currency === ${JSON.stringify(currency)}`, 'Wait for Home Assistant to save the currency');
    return { currency, saved: after.satisfied };
  },

  async setCountry(ctx: VerbContext, body?: { country?: string }) {
    const { country } = need('setCountry', body, 'country');
    await rememberBefore(ctx);
    await openGeneral(ctx);
    await choose(ctx, 'country', country, country);
    await saveRegional(ctx, country);
    const after = await saved(ctx, '(v) => v.country !== null', 'Wait for Home Assistant to save the country');
    return { country, saved: after.satisfied, code: after.config?.country ?? null };
  },

  // The language list shows each language in its own words over its English
  // name ("Français" / "French"); `language` is the English name.
  async setLanguage(ctx: VerbContext, body?: { language?: string }) {
    const { language } = need('setLanguage', body, 'language');
    await rememberBefore(ctx);
    await openGeneral(ctx);
    const before = await saved(ctx, '() => true', 'Note the language');
    await choose(ctx, 'language', language, language);
    await saveRegional(ctx, language);
    const after = await saved(ctx, `(v) => v.language !== ${JSON.stringify(before.config?.language ?? '')}`, 'Wait for Home Assistant to save the language');
    return { language, saved: after.satisfied, code: after.config?.language ?? null };
  },

  // Everything this area changed, put back as the scenario found it: the
  // values were noted before the first change.
  async restore(ctx: VerbContext) {
    const before = ctx.state.get('generalBefore') as CoreConfig | undefined;
    if (!before) throw new Error('Nothing to put back: no earlier step changed the general settings');
    const now = (await saved(ctx, '() => true', 'Read the settings now')).config;
    if (!now) throw new Error('Could not read the current settings from Home Assistant');
    await openGeneral(ctx);
    if (now.location_name !== before.location_name) {
      await type(ctx, target('input', { within: 'ha-input[name="name"]' }), before.location_name, `Name the home "${before.location_name}" again`);
      await press(ctx, target(`${NAME_CARD} ha-progress-button`, { text: 'Save', within: SECTION }), 'Save the name');
      await saved(ctx, `(v) => v.location_name === ${JSON.stringify(before.location_name)}`, 'Wait for the name to be saved');
    }
    let regional = false;
    if (now.time_zone !== before.time_zone) {
      await choose(ctx, 'timeZone', before.time_zone.split('/').pop() ?? before.time_zone, before.time_zone);
      regional = true;
    }
    if (now.temperature !== before.temperature) {
      const name = Object.entries(UNIT_SYSTEMS).find(([, system]) => system.temperature === before.temperature)?.[0];
      if (!name) throw new Error(`No unit system shows temperature in ${before.temperature}`);
      await setUnitSystem(ctx, name);
      regional = true;
    }
    if (now.currency !== before.currency) {
      await choose(ctx, 'currency', before.currency, before.currency);
      regional = true;
    }
    if (now.country !== before.country) {
      if (before.country === null) {
        await press(ctx, target('ha-icon-button.clear', { within: PICKERS.country.host }), 'Clear the country');
      } else {
        const name = countryName(before.country);
        await choose(ctx, 'country', name, name);
      }
      regional = true;
    }
    if (now.language !== before.language) {
      if (before.language !== 'en') throw new Error(`Putting back the language "${before.language}" is not supported; only English`);
      await choose(ctx, 'language', 'English', 'English');
      regional = true;
    }
    if (regional) await saveRegional(ctx, 'as they were');
    const want = JSON.stringify(before);
    const after = await saved(ctx, `(v) => { const b = ${want}; return Object.keys(b).every((k) => v[k] === b[k]); }`, 'Wait for every setting to be back');
    await capture(ctx, 'The general settings put back');
    return { restored: after.satisfied, before, after: after.config };
  },

  // A fresh load of the General page after a reload or restart: what it shows.
  async shown(ctx: VerbContext) {
    await openPage(ctx, PAGE, 'Open Settings > System > General');
    const seen = await until<{ name: string; timeZone: string; currency: string; country: string | null; language: string }>(
      ctx,
      `(ha) => {
        const value = (css) => { const el = ha.deepAll(css)[0]; return el ? el.value ?? null : null; };
        const name = value('ha-input[name="name"]');
        return { done: !!name && !!value('ha-timezone-picker'), name, timeZone: value('ha-timezone-picker'), currency: value('ha-currency-picker'), country: value('ha-country-picker') || null, language: value('ha-language-picker') };
      }`,
      'Read the general settings',
      10_000,
    );
    await capture(ctx, 'The general settings');
    return { loaded: seen.satisfied, ...(seen.data ?? {}) };
  },

  // The country and language fields as drawn, by the names they show
  // ("Canada", "Français"), after a fresh load.
  async regionShown(ctx: VerbContext, body?: { country?: string; language?: string }) {
    const { country, language } = need('regionShown', body, 'country', 'language');
    await openPage(ctx, PAGE, 'Open Settings > System > General');
    const field = (host: string, text: string) => target('ha-picker-field', { textIncludes: text, within: host });
    const countryShown = await appears(ctx, field(PICKERS.country.host, country), `Look for "${country}" as the country`, 10_000);
    const languageShown = await appears(ctx, field(PICKERS.language.host, language), `Look for "${language}" as the language`, 10_000);
    await capture(ctx, 'The country and language');
    return { loaded: true, country, language, countryShown, languageShown };
  },

  // How HA reports one entity's unit right now (every page shows it with this unit).
  async unitOf(ctx: VerbContext, body?: { entity?: string; unit?: string }) {
    const { entity, unit } = need('unitOf', body, 'entity', 'unit');
    const seen = await observe<{ count: number; unit: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const found = states.filter((s) => s.attributes && s.attributes.friendly_name === ${JSON.stringify(entity)}); const unit = found.length === 1 ? found[0].attributes.unit_of_measurement ?? null : null; return { done: unit === ${JSON.stringify(unit)}, count: found.length, unit }; }`,
      `Read the unit of "${entity}"`,
    );
    return { entity, found: seen.data?.count === 1, unit: seen.data?.unit ?? null, matches: seen.satisfied };
  },

  // The name HA gives an entity, which it translates into its own language.
  async entityCalled(ctx: VerbContext, body?: { entity?: string; name?: string }) {
    const { entity, name } = need('entityCalled', body, 'entity', 'name');
    if (ctx.state.get('haSlot') !== 'ready') {
      // No observer token off `ready`: the states HA pushes to the page.
      const shown = await until<{ name: string | null }>(
        ctx,
        `() => { const root = document.querySelector('home-assistant'); const s = root && root.hass ? root.hass.states[${JSON.stringify(entity)}] : null; const name = s ? s.attributes.friendly_name ?? null : null; return { done: !!name && name.endsWith(${JSON.stringify(name)}), name }; }`,
        `Read what Home Assistant calls ${entity}`,
        10_000,
      );
      return { name, actual: shown.data?.name ?? null, matches: shown.satisfied };
    }
    const seen = await observe<{ name: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const s = states.find((x) => x.entity_id === ${JSON.stringify(entity)}); const name = s ? s.attributes.friendly_name ?? null : null; return { done: !!name && name.endsWith(${JSON.stringify(name)}), name }; }`,
      `Read what Home Assistant calls ${entity}`,
    );
    return { name, actual: seen.data?.name ?? null, matches: seen.satisfied };
  },

  // The country and language HA has saved against the ones noted before the
  // scenario's first change.
  async regionBack(ctx: VerbContext) {
    const before = ctx.state.get('generalBefore') as CoreConfig | undefined;
    if (!before) throw new Error('Nothing to compare with: no earlier step changed the general settings');
    const after = await saved(ctx, `(v) => v.country === ${JSON.stringify(before.country)} && v.language === ${JSON.stringify(before.language)}`, 'Read the country and language');
    await capture(ctx, 'The country and language');
    return { back: after.satisfied, before: { country: before.country, language: before.language }, now: { country: after.config?.country ?? null, language: after.config?.language ?? null } };
  },

  async countryUnset(ctx: VerbContext) {
    const after = await saved(ctx, '(v) => v.country === null', 'Read whether the home has a country');
    return { unset: after.satisfied, country: after.config?.country ?? null };
  },
};

export const verbsMeta = {
  renameHome: { title: "Change the home's name" },
  setTimeZone: { title: 'Change the time zone' },
  setUnitSystem: { title: 'Change the unit system' },
  setCurrency: { title: 'Change the currency' },
  setCountry: { title: 'Change the country' },
  setLanguage: { title: "Change Home Assistant's language" },
  restore: { title: 'Put the general settings back' },
  shown: { title: 'Read the general settings' },
  unitOf: { title: "Read an entity's unit" },
  entityCalled: { title: 'Read what Home Assistant calls an entity' },
  countryUnset: { title: 'Check the home has no country' },
  regionBack: { title: 'Check the country and language are back' },
  regionShown: { title: 'Read the country and language shown' },
};

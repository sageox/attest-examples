import type { VerbContext } from '@sageox/attest';

import { DASHBOARD_PATH, attachFile, capture, goto, observe, press, read, target, type, until, waitFor } from './home.js';
import { appears, markOne, runTag } from './login.js';

// Profile (/profile): what is only one person's own, none of it needing an
// administrator. Scenarios that change a person's language, landing
// dashboard or password do it on a household account made for the scenario
// (login.ts signInAsNewHouseholdMember), never on the shared Casey.

const CONFIRM = 'dialog-box';
const EDIT_PROFILE = 'dialog-edit-profile';
// A synthetic picture in tests/bdd/acceptance/fixtures/ (shipped read-only into every session).
const PROFILE_PICTURE = 'profile-picture.png';

/** The signed-in person as the sidebar draws them: their name, and the picture in their badge. Page-side source. */
const SIDEBAR_USER = `(ha) => {
  const sidebar = ha.deepAll('ha-sidebar')[0];
  const badge = sidebar ? ha.deepAll('ha-user-badge', sidebar).find(ha.visible) : null;
  const picture = badge ? ha.deepAll('.picture', badge).find(ha.visible) : null;
  const image = picture ? getComputedStyle(picture).backgroundImage : '';
  const item = badge ? badge.closest('ha-list-item-button') : null;
  const name = item ? ha.deepAll('span.item-text', item).map(ha.text).join(' ') : '';
  return { name, picture: image.includes('/api/image/serve/') ? image : null };
}`;

/** Profile > Edit profile. */
async function openEditProfile(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/profile', 'Open Profile');
  const edit = target('ha-button', { text: 'Edit profile', within: 'ha-profile-dashboard' });
  await waitFor(ctx, edit, 'Wait for Edit profile', 20_000);
  await press(ctx, edit, 'Press Edit profile');
  await waitFor(ctx, target('ha-input', { within: EDIT_PROFILE }), 'Wait for the profile dialog');
}

async function saveProfile(ctx: VerbContext): Promise<boolean> {
  const save = target('ha-button[slot="primaryAction"]', { text: 'Save', within: EDIT_PROFILE });
  await press(ctx, save, 'Press Save');
  const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('${EDIT_PROFILE}').some((d) => ha.deepAll('ha-input', d).some(ha.visible)) })`, 'Wait for the profile to save', 15_000);
  return closed.satisfied;
}
const TOKENS = 'ha-long-lived-access-tokens-card';
const TOKEN_DIALOG = 'ha-long-lived-access-token-dialog';

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must set it up`);
  return value;
}

/** Mark the visible element of `css` whose `value` property equals `value` (dropdown options carry it as a property). */
async function markByValue(ctx: VerbContext, css: string, value: string, mark: string): Promise<number> {
  const { count } = await read<{ count: number }>(
    ctx,
    `(ha) => {
      const found = ha.deepAll(${JSON.stringify(css)}).filter((el) => el.value === ${JSON.stringify(value)});
      if (found.length === 1) found[0].setAttribute('data-bdd-mark', ${JSON.stringify(mark)});
      return { count: found.length };
    }`,
    `Find the option ${value}`,
  );
  return count;
}

/** What this person's Home Assistant looks like now, as the frontend applies it. */
const LOOK = `(ha) => {
  const root = document.querySelector('home-assistant');
  const hass = root ? root.hass : undefined;
  const background = getComputedStyle(document.body).backgroundColor;
  const rgb = (background.match(/\\d+/g) || []).slice(0, 3).map(Number);
  const luminance = rgb.length === 3 ? (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255 : null;
  const sidebar = ha.deepAll('ha-sidebar').flatMap((s) => ha.deepAll('ha-list-item-button', s)).filter(ha.visible).map((i) => ha.text(i));
  return {
    done: !!(hass && hass.locale),
    language: hass && hass.locale ? hass.locale.language : null,
    pageLanguage: document.documentElement.lang || null,
    darkMode: !!(hass && hass.themes && hass.themes.darkMode),
    darkPage: luminance !== null && luminance < 0.3,
    dateFormat: hass && hass.locale ? hass.locale.date_format : null,
    sidebar: sidebar.slice(0, 12),
  };
}`;

interface Look {
  [key: string]: string | boolean | null | string[];
  language: string | null;
  pageLanguage: string | null;
  darkMode: boolean;
  darkPage: boolean;
  dateFormat: string | null;
  sidebar: string[];
}

export const verbs = {
  // --- Their own name and picture (2026.10: no administrator needed) ---

  async changeDisplayName(ctx: VerbContext, body?: { name?: string }): Promise<{ saved: boolean; name: string }> {
    const base = body?.name;
    if (!base) throw new Error('changeDisplayName needs the new name');
    // A per-run tag: names of earlier runs' accounts stay on the shared instance.
    const name = `${base} ${runTag()}`;
    await openEditProfile(ctx);
    // The dialog's only visible text field (the picture's file input is hidden).
    await type(ctx, target('input', { within: EDIT_PROFILE }), name, `Enter the name "${name}"`);
    ctx.state.set('displayName', name);
    return { saved: await saveProfile(ctx), name };
  },

  async uploadPicture(ctx: VerbContext): Promise<{ saved: boolean; previewed: boolean }> {
    const before = await read<{ name: string; picture: string | null }>(ctx, SIDEBAR_USER, 'Note the picture shown now');
    ctx.state.set('pictureBefore', before.picture ?? '');
    await openEditProfile(ctx);
    await attachFile(ctx, target('ha-button', { within: 'ha-file-upload' }), PROFILE_PICTURE, 'Choose a picture');
    // Home Assistant asks for a square crop first.
    const crop = target('ha-button[slot="primaryAction"]', { text: 'Crop', within: 'image-cropper-dialog' });
    await waitFor(ctx, crop, 'Wait for the crop', 15_000);
    await press(ctx, crop, 'Press Crop');
    const previewed = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('ha-picture-upload').flatMap((u) => ha.deepAll('img', u)).some((img) => ha.visible(img) && (img.getAttribute('src') || '').includes('/api/image/serve/')) })`,
      'Wait for the picture to upload',
      20_000,
    );
    return { saved: await saveProfile(ctx), previewed: previewed.satisfied };
  },

  // Reads in place (no navigation): right after saving, or after a reload.
  async sidebarShows(ctx: VerbContext): Promise<{ named: boolean; name: string; newPicture: boolean }> {
    const name = remembered(ctx, 'displayName', 'new display name');
    const before = ctx.state.get('pictureBefore');
    const watch = await until<{ name: string; picture: string | null }>(
      ctx,
      `(ha) => { const u = (${SIDEBAR_USER})(ha); return { ...u, done: u.name === ${JSON.stringify(name)} && !!u.picture && u.picture !== ${JSON.stringify(typeof before === 'string' ? before : '')} }; }`,
      'Look at the sidebar',
      15_000,
    );
    await capture(ctx, 'The sidebar');
    return { named: watch.data?.name === name, name, newPicture: !!watch.data?.picture && watch.data.picture !== before };
  },

  // --- Preferences, on the scenario's own household account ---

  async setLanguage(ctx: VerbContext, body?: { language?: string }): Promise<{ set: boolean }> {
    const language = body?.language;
    if (!language) throw new Error('setLanguage needs the language as the picker shows it');
    const before = await observe<{ language: string | null }>(ctx, '/api/config', '(config) => ({ done: true, language: config.language || null })', 'Note the household language first');
    if (before.data?.language) ctx.state.set('householdLanguageBefore', before.data.language);
    await goto(ctx, '/profile/localization', 'Open Profile > Localization');
    const field = target('ha-picker-field, ha-button', { within: 'ha-pick-language-row' });
    await waitFor(ctx, field, 'Wait for the language picker', 20_000);
    await press(ctx, field, 'Open the language picker');
    const search = target('input', { within: 'ha-picker-combo-box' });
    await waitFor(ctx, search, 'Wait for the language search');
    await type(ctx, search, language, `Search for ${language}`);
    await press(ctx, target('ha-list-item-option', { textIncludes: language, within: 'ha-picker-combo-box' }), `Pick ${language}`);
    const changed = await until<Look>(ctx, `(ha) => { const l = (${LOOK})(ha); return { ...l, done: l.language !== 'en' && l.pageLanguage !== 'en' }; }`, 'Wait for the language to change', 15_000);
    await capture(ctx, `Home Assistant in ${language}`);
    return { set: changed.satisfied };
  },

  // Profile > the theme's mode: auto, light or dark. Controls are found by
  // their values, so this works whatever language the page is in.
  async setThemeMode(ctx: VerbContext, body?: { mode?: string }): Promise<{ set: boolean }> {
    const mode = body?.mode;
    if (!['auto', 'light', 'dark'].includes(mode ?? '')) throw new Error(`A theme mode is auto, light or dark, not "${String(mode)}"`);
    await goto(ctx, '/profile', 'Open Profile');
    const option = target(`ha-radio-option[value="${mode}"]`, { within: 'ha-pick-theme-row' });
    await waitFor(ctx, option, 'Wait for the theme mode', 20_000);
    await press(ctx, option, `Choose ${mode}`);
    const changed = await until<Look>(ctx, `(ha) => { const l = (${LOOK})(ha); return { ...l, done: l.darkMode === ${mode === 'dark'} }; }`, `Wait for the ${mode} theme`, 10_000);
    return { set: changed.satisfied };
  },

  async setDateFormat(ctx: VerbContext, body?: { format?: string }): Promise<{ set: boolean }> {
    const format = body?.format;
    if (!format) throw new Error('setDateFormat needs the format (DMY, MDY, YMD)');
    await goto(ctx, '/profile/localization', 'Open Profile > Localization');
    const field = target('ha-picker-field', { within: 'ha-pick-date-format-row' });
    await waitFor(ctx, field, 'Wait for the date format', 20_000);
    await press(ctx, field, 'Open the date formats');
    const mark = `date-format-${runTag()}`;
    await until(ctx, `(ha) => ({ done: ha.deepAll('ha-pick-date-format-row').flatMap((r) => ha.deepAll('ha-dropdown-item', r)).some((i) => i.value === ${JSON.stringify(format)} && ha.visible(i)) })`, 'Wait for the formats', 5_000);
    const count = await markByValue(ctx, 'ha-dropdown-item', format, mark);
    if (count !== 1) throw new Error(`Expected one ${format} option, found ${count}`);
    await press(ctx, target(`[data-bdd-mark="${mark}"]`), `Choose ${format}`);
    const changed = await until<Look>(ctx, `(ha) => { const l = (${LOOK})(ha); return { ...l, done: l.dateFormat === ${JSON.stringify(format)} }; }`, 'Wait for the date format to apply', 10_000);
    return { set: changed.satisfied };
  },

  // Reads in place (no navigation), so it can follow a reload.
  async look(ctx: VerbContext): Promise<Look> {
    const now = await until<Look>(ctx, LOOK, 'Read how Home Assistant looks for them', 10_000);
    await capture(ctx, 'How Home Assistant looks');
    return now.data ?? { language: null, pageLanguage: null, darkMode: false, darkPage: false, dateFormat: null, sidebar: [] };
  },

  // The household's own language: the system setting, read from Home
  // Assistant itself, which one person's choice must not change.
  async householdLanguage(ctx: VerbContext): Promise<{ reachable: boolean; language: string | null; before: string; unchanged: boolean }> {
    const before = remembered(ctx, 'householdLanguageBefore', 'household language');
    const seen = await observe<{ language: string | null }>(ctx, '/api/config', '(config) => ({ done: true, language: config.language || null })', 'Read the household language');
    const language = seen.data?.language ?? null;
    return { reachable: seen.reachable, language, before, unchanged: language === before };
  },

  // --- The dashboard someone lands on ---

  async pickLandingDashboard(ctx: VerbContext, body?: { dashboard?: string }): Promise<{ picked: boolean }> {
    const title = body?.dashboard;
    if (!title) throw new Error('pickLandingDashboard needs the dashboard title');
    ctx.state.set('landingDashboard', title);
    await goto(ctx, '/profile/preferences', 'Open Profile > Preferences');
    const field = target('ha-picker-field', { within: 'ha-pick-dashboard-row' });
    await waitFor(ctx, field, 'Wait for the dashboard choice', 20_000);
    await press(ctx, field, 'Open the dashboards');
    const option = target('ha-dropdown-item', { textIncludes: title, within: 'ha-pick-dashboard-row' });
    await waitFor(ctx, option, `Wait for ${title}`);
    await press(ctx, option, `Choose ${title}`);
    const picked = await appears(ctx, target('ha-picker-field', { textIncludes: title, within: 'ha-pick-dashboard-row' }), `Wait for ${title} to be chosen`, 10_000);
    return { picked };
  },

  async landedOn(ctx: VerbContext): Promise<{ onDashboard: boolean; title: string | null; path: string }> {
    const title = remembered(ctx, 'landingDashboard', 'landing dashboard');
    const watch = await until<{ title: string | null; path: string }>(
      ctx,
      `(ha) => {
        const root = document.querySelector('home-assistant');
        const hass = root ? root.hass : undefined;
        const panel = hass && hass.panels ? hass.panels[location.pathname.split('/')[1] || ''] : undefined;
        const drawn = ha.deepAll('ha-panel-lovelace').some(ha.visible);
        return { done: !!panel && panel.title === ${JSON.stringify(title)} && drawn, title: panel ? panel.title || null : null, path: location.pathname };
      }`,
      `Wait for ${title}`,
      20_000,
    );
    await capture(ctx, 'Where they landed');
    return { onDashboard: watch.satisfied, title: watch.data?.title ?? null, path: watch.data?.path ?? '' };
  },

  async landedOnOverview(ctx: VerbContext): Promise<{ onOverview: boolean; path: string }> {
    const watch = await until<{ path: string }>(
      ctx,
      `(ha) => ({ done: new RegExp(${JSON.stringify(DASHBOARD_PATH)}).test(location.pathname) && ha.deepAll('ha-panel-home, ha-panel-lovelace').some(ha.visible), path: location.pathname })`,
      'Wait for the Overview',
      20_000,
    );
    await capture(ctx, 'The Overview');
    return { onOverview: watch.satisfied, path: watch.data?.path ?? '' };
  },

  // --- Password ---

  async changeOwnPassword(ctx: VerbContext): Promise<{ changed: boolean; message: string | null }> {
    const old = remembered(ctx, 'householdPasswordValue', 'household account');
    const next = `${old.slice(0, 6)}-${runTag()}-${runTag()}`;
    ctx.exportPrivate('householdNewPassword', next);
    await goto(ctx, '/profile/security', 'Open Profile > Security');
    const field = (name: string) => target('input', { within: `ha-input[name="${name}"]` });
    await waitFor(ctx, field('currentPassword'), 'Wait for Change password', 20_000);
    await type(ctx, field('currentPassword'), old, 'Enter the current password');
    await type(ctx, field('password'), next, 'Enter a new password');
    await type(ctx, field('passwordConfirm'), next, 'Confirm the new password');
    await press(ctx, target('ha-button', { text: 'Submit', within: 'ha-change-password-card' }), 'Press Submit');
    // HA then asks whether to log out every device; this person keeps this one.
    const ask = target('ha-button[slot="secondaryAction"]', { within: CONFIRM });
    if (await appears(ctx, ask, 'Wait for "log out from all devices?"', 10_000)) await press(ctx, ask, 'Answer No');
    const done = await until<{ message: string | null; success: boolean }>(
      ctx,
      `(ha) => {
        const card = ha.deepAll('ha-change-password-card')[0];
        const ok = card ? ha.deepAll('ha-alert[alert-type="success"]', card).filter(ha.visible).map(ha.text).join(' ') : '';
        const bad = card ? ha.deepAll('ha-alert[alert-type="error"]', card).filter(ha.visible).map(ha.text).join(' ') : '';
        return { done: !!ok || !!bad, success: !!ok, message: ok || bad || null };
      }`,
      'Wait for the result',
      10_000,
    );
    await capture(ctx, 'Password changed?');
    if (done.data?.success) {
      ctx.state.set('householdOldPasswordValue', old);
      ctx.state.set('householdPasswordValue', next);
    }
    return { changed: done.data?.success === true, message: done.data?.message ?? null };
  },

  // --- Long-lived access tokens ---

  async createToken(ctx: VerbContext, body?: { name?: string }): Promise<{ created: boolean; name: string }> {
    const base = body?.name;
    if (!base) throw new Error('createToken needs the token name');
    const name = `${base} ${runTag()}`;
    await goto(ctx, '/profile/security', 'Open Profile > Security');
    const create = target('ha-button', { text: 'Create token', within: TOKENS });
    await waitFor(ctx, create, 'Wait for Long-lived access tokens', 20_000);
    await press(ctx, create, 'Press Create token');
    const nameField = target('input', { within: TOKEN_DIALOG });
    await waitFor(ctx, nameField, 'Wait for the token name');
    await type(ctx, nameField, name, `Name it "${name}"`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create token', within: TOKEN_DIALOG }), 'Press Create token');
    // The token is shown once; it is held only as a private value.
    const shown = await until<{ token: string }>(
      ctx,
      `(ha) => { const d = ha.deepAll('${TOKEN_DIALOG}')[0]; const input = d ? ha.deepAll('ha-input[readonly]', d)[0] : null; const token = input && input.value ? String(input.value) : ''; return { done: token.length > 40, token }; }`,
      'Wait for the new token',
      10_000,
    );
    const token = shown.data?.token ?? '';
    if (!token) throw new Error('Home Assistant showed no token');
    ctx.exportPrivate('accessToken', token);
    ctx.state.set('accessTokenValue', token);
    ctx.state.set(`token:${base}`, name);
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Close', within: TOKEN_DIALOG }), 'Close');
    return { created: true, name };
  },

  async tokenListed(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean; name: string }> {
    const name = remembered(ctx, `token:${body?.name ?? ''}`, `token "${body?.name}"`);
    const listed = await appears(ctx, target('ha-settings-row', { textIncludes: name, within: TOKENS }), `Look for "${name}"`, 10_000);
    await capture(ctx, 'Long-lived access tokens');
    return { listed, name };
  },

  // A script's request: GET /api/ with the token, from this browser. Read
  // only; it reports the HTTP status and nothing else.
  async scriptWithToken(ctx: VerbContext): Promise<{ status: number | null; reached: boolean; refused: boolean }> {
    const token = remembered(ctx, 'accessTokenValue', 'access token');
    const key = `__bddApi${runTag()}`;
    const watch = await until<{ status: number | null }>(
      ctx,
      `() => {
        if (!window.${key}) {
          window.${key} = { status: null };
          fetch('/api/', { headers: { Authorization: 'Bearer ' + ${JSON.stringify(token)} }, credentials: 'omit' })
            .then((r) => { window.${key}.status = r.status; }, () => { window.${key}.status = 0; });
        }
        return { done: window.${key}.status !== null, status: window.${key}.status };
      }`,
      'Call Home Assistant with the token',
      10_000,
    );
    const status = watch.data?.status ?? null;
    return { status, reached: status === 200, refused: status === 401 };
  },

  async deleteToken(ctx: VerbContext, body?: { name?: string }): Promise<{ deleted: boolean }> {
    const name = remembered(ctx, `token:${body?.name ?? ''}`, `token "${body?.name}"`);
    await goto(ctx, '/profile/security', 'Open Profile > Security');
    await waitFor(ctx, target('ha-settings-row', { textIncludes: name, within: TOKENS }), `Wait for "${name}"`, 20_000);
    const mark = `token-${runTag()}`;
    const count = await markOne(ctx, 'ha-settings-row', name, mark);
    if (count !== 1) throw new Error(`Expected one token named "${name}", found ${count}`);
    await press(ctx, target('ha-icon-button', { within: `[data-bdd-mark="${mark}"]` }), `Delete "${name}"`);
    const confirm = target('ha-button[slot="primaryAction"]', { within: CONFIRM });
    await waitFor(ctx, confirm, 'Wait for "Delete long-lived access token?"');
    await press(ctx, confirm, 'Confirm');
    const gone = await until(ctx, `(ha) => { const c = ha.deepAll('${TOKENS}')[0]; return { done: !!c && !ha.deepAll('ha-settings-row', c).some((r) => ha.text(r).includes(${JSON.stringify(name)})) }; }`, `Wait for "${name}" to go`, 10_000);
    return { deleted: gone.satisfied };
  },
};

export const verbsMeta = {
  changeDisplayName: { title: 'Change their own name' },
  uploadPicture: { title: 'Upload their own picture' },
  sidebarShows: { title: 'Look at their name and picture in the sidebar' },
  setLanguage: { title: 'Set their language' },
  setThemeMode: { title: 'Set their theme mode' },
  setDateFormat: { title: 'Set their date format' },
  look: { title: 'Read how Home Assistant looks for them' },
  householdLanguage: { title: "Read the household's language" },
  pickLandingDashboard: { title: 'Pick the dashboard they land on' },
  landedOn: { title: 'Check which dashboard they landed on' },
  landedOnOverview: { title: 'Check they are on the Overview' },
  changeOwnPassword: { title: 'Change their own password' },
  createToken: { title: 'Create a long-lived access token' },
  tokenListed: { title: 'Look for the token in their list' },
  scriptWithToken: { title: 'Call Home Assistant with the token' },
  deleteToken: { title: 'Delete the token' },
};

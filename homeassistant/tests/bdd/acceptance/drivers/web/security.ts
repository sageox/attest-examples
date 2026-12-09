import type { VerbContext } from '@sageox/attest';

import { capture, goto, press, read, target, until, waitFor } from './home.js';
import { closeDetails, markIconButton, markOne, markTile, MORE_INFO, openDetailsOf, pickOption, TILE_INFO } from './more-info.js';

// The Security dashboard (/security, src/panels/security in
// home-assistant/frontend): every lock, alarm panel, door/garage/window cover
// and safety sensor as a tile, grouped by room, with an Activity list beside
// it. A tile's second line is what Home Assistant says about it: "Locked",
// "Unlocked", "Closed", "Open".

/** What the Security dashboard's tile for `name` says, or '' when there is none. */
async function tileState(ctx: VerbContext, name: string, label: string): Promise<string> {
  const settled = await until<{ state: string }>(
    ctx,
    `(ha) => {
      ${TILE_INFO}
      const info = ha.deepAll('ha-tile-info').filter(ha.visible).find((i) => tileInfo(i).name === ${JSON.stringify(name)});
      const state = info ? tileInfo(info).state : '';
      return { done: state !== '', state };
    }`,
    label,
    10_000,
  );
  return settled.data?.state ?? '';
}

/** Wait for the tile for `name` to say `wanted`; returns what it says at the end. */
async function tileStateWhen(ctx: VerbContext, name: string, wanted: string, timeoutMs: number): Promise<string> {
  const settled = await until<{ state: string }>(
    ctx,
    `(ha) => {
      ${TILE_INFO}
      const info = ha.deepAll('ha-tile-info').filter(ha.visible).find((i) => tileInfo(i).name === ${JSON.stringify(name)});
      const state = info ? tileInfo(info).state : '';
      return { done: state === ${JSON.stringify(wanted)}, state };
    }`,
    `Wait for ${name} to show ${wanted}`,
    timeoutMs,
  );
  return settled.data?.state ?? '';
}

async function openSecurity(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/security', 'Open the Security dashboard');
  await waitFor(ctx, target('hui-tile-card', { within: 'ha-panel-security' }), 'Wait for the Security dashboard', 20_000);
}


// --- The Security dashboard's own settings: alerts and favorites (2026.9) ----

const EDITOR = 'dialog-edit-security';
const ALERTS = 'security-alerts-editor';
const FAVORITES = 'ha-favorites-editor';

/** Open "Edit security and safety page" from the Security dashboard's header. */
async function openEditor(ctx: VerbContext): Promise<void> {
  await openSecurity(ctx);
  await press(ctx, target(await markIconButton(ctx, 'Edit security and safety page')), 'Edit the Security page');
  await waitFor(ctx, target(ALERTS, { within: EDITOR }), 'Wait for the Security page settings');
}

/** Rows of an editor in the open settings, by the device name they show; alerts also carry their severity. */
async function editorRows(ctx: VerbContext): Promise<{ alerts: { name: string; severity: string }[]; favorites: string[] }> {
  return read<{ alerts: { name: string; severity: string }[]; favorites: string[] }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('${EDITOR}').pop();
      // Each row shows the device's name in its heading slot.
      const nameOf = (row) => { const h = ha.deepAll('[slot="heading"]', row)[0]; return h ? (h.innerText || h.textContent || '').trim() : ''; };
      const alerts = ha.deepAll('ha-settings-row', ha.deepAll('${ALERTS}', dialog)[0] || dialog).filter(ha.visible).map((row) => {
        const select = ha.deepAll('ha-control-select-menu', row)[0];
        return { name: nameOf(row), severity: select ? String(select.value || '') : '' };
      });
      const favorites = ha.deepAll('ha-favorite-entity-list-item', ha.deepAll('${FAVORITES}', dialog)[0] || dialog).filter(ha.visible).map(nameOf);
      return { alerts, favorites };
    }`,
    'Read the alerts and favorites',
  );
}

async function saveEditor(ctx: VerbContext, changed: boolean): Promise<void> {
  if (changed) await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Save', within: EDITOR }), 'Save the Security page settings');
  else await press(ctx, target('ha-button[slot="secondaryAction"]', { within: EDITOR }), 'Close the settings unchanged');
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${EDITOR}').some((d) => ha.deepAll('${ALERTS}', d).some(ha.visible)) })`, 'Wait for the settings to close', 15_000);
}

/** Press the Delete button of the row showing `name` in the editor `editor`. */
async function removeRow(ctx: VerbContext, editor: string, rowCss: string, name: string): Promise<void> {
  const button = await markOne(
    ctx,
    `(ha, hostOf) => {
      const scope = ha.deepAll('${editor}', ha.deepAll('${EDITOR}').pop() || document)[0];
      const rows = scope ? ha.deepAll('${rowCss}', scope).filter(ha.visible) : [];
      const nameOf = (row) => { const h = ha.deepAll('[slot="heading"]', row)[0]; return h ? (h.innerText || h.textContent || '').trim() : ''; };
      return rows.filter((row) => nameOf(row) === ${JSON.stringify(name)})
        .flatMap((row) => ha.deepAll('button[aria-label="Delete"]', row.parentElement || row).filter(ha.visible).map((b) => hostOf(b, 'HA-ICON-BUTTON') || b)).slice(0, 1);
    }`,
    `Find Delete for ${name}`,
  );
  await press(ctx, target(button), `Remove ${name}`);
}

/**
 * Flip a lock or a door with the big switch in its details. Which way it
 * goes is decided by the state it starts in; the caller checks the result.
 */
async function flipInDetails(ctx: VerbContext, name: string): Promise<void> {
  const control = target('ha-control-switch', { within: MORE_INFO });
  await waitFor(ctx, control, `Wait for the ${name} controls`);
  await press(ctx, control, `Flip ${name}`);
}

export const verbs = {
  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await openSecurity(ctx);
    return { opened: true };
  },

  // Lock (or unlock) from the lock's tile on the Security dashboard, if it is
  // not that way already. The demo lock passes through "Locking" first.
  async ensureLock(ctx: VerbContext, body?: { lock?: string; state?: string }): Promise<{ lock: string; state: string; matches: boolean }> {
    const lock = body?.lock;
    const wanted = body?.state;
    if (!lock || (wanted !== 'Locked' && wanted !== 'Unlocked')) throw new Error('ensureLock needs the lock and "Locked" or "Unlocked"');
    await openSecurity(ctx);
    let state = await tileState(ctx, lock, `Read ${lock}`);
    if (state !== wanted) {
      await press(ctx, target(await markTile(ctx, lock)), `Open ${lock}`);
      await flipInDetails(ctx, lock);
      await closeDetails(ctx);
      state = await tileStateWhen(ctx, lock, wanted, 15_000);
    }
    return { lock, state, matches: state === wanted };
  },

  // Close a door or window from its tile on the Security dashboard, if it is
  // not closed already.
  async ensureClosed(ctx: VerbContext, body?: { cover?: string }): Promise<{ cover: string; state: string; closed: boolean }> {
    const cover = body?.cover;
    if (!cover) throw new Error('ensureClosed needs the door or window');
    await openSecurity(ctx);
    let state = await tileState(ctx, cover, `Read ${cover}`);
    if (state !== 'Closed') {
      await press(ctx, target(await markTile(ctx, cover)), `Open ${cover}`);
      await flipInDetails(ctx, cover);
      await closeDetails(ctx);
      state = await tileStateWhen(ctx, cover, 'Closed', 30_000);
    }
    return { cover, state, closed: state === 'Closed' };
  },

  // Add the two devices to the Security page's alerts (unless listed), and
  // read the severity each gets: a water leak sensor is an alert, a lock a
  // warning.
  async setAlerts(ctx: VerbContext, body?: { alert?: string; warning?: string }): Promise<{ alerts: string[]; alertIsAlert: boolean; warningIsWarning: boolean }> {
    if (!body?.alert || !body.warning) throw new Error('setAlerts needs the alert and the warning device');
    await openEditor(ctx);
    let rows = await editorRows(ctx);
    let changed = false;
    for (const name of [body.alert, body.warning]) {
      if (rows.alerts.some((r) => r.name === name)) continue;
      await press(ctx, target('ha-button', { text: 'Add entity', within: ALERTS }), 'Press Add entity');
      await pickOption(ctx, name);
      changed = true;
      rows = await editorRows(ctx);
    }
    const severity = (name: string) => rows.alerts.find((r) => r.name === name)?.severity ?? '';
    const result = { alerts: rows.alerts.map((r) => `${r.name}: ${r.severity}`), alertIsAlert: severity(body.alert) === 'alert', warningIsWarning: severity(body.warning) === 'warning' };
    await saveEditor(ctx, changed);
    return result;
  },

  async pinFavorite(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; pinned: boolean }> {
    if (!body?.device) throw new Error('pinFavorite needs the device');
    await openEditor(ctx);
    let rows = await editorRows(ctx);
    const changed = !rows.favorites.includes(body.device);
    if (changed) {
      await press(ctx, target('ha-button', { text: 'Add favorite', within: FAVORITES }), 'Press Add favorite');
      await pickOption(ctx, body.device);
      rows = await editorRows(ctx);
    }
    const pinned = rows.favorites.includes(body.device);
    await saveEditor(ctx, changed);
    return { device: body.device, pinned };
  },

  // What the Security page shows in its Active alerts section ("" when none).
  async activeAlerts(ctx: VerbContext): Promise<{ sectionShown: boolean; alerts: string[] }> {
    const { onSecurity } = await read<{ onSecurity: boolean }>(ctx, `() => ({ onSecurity: location.pathname.startsWith('/security') })`, 'Is Security open?');
    if (!onSecurity) await openSecurity(ctx);
    const settled = await until<{ sectionShown: boolean; alerts: string[] }>(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const headings = ha.deepAll('hui-heading-card').filter(ha.visible).map((h) => (h._config && h._config.heading) || '');
        const alerts = ha.deepAll('hui-alert-card').filter(ha.visible).map((card) => {
          const info = ha.deepAll('ha-tile-info', card)[0];
          const box = ha.deepAll('ha-card', card)[0];
          return (info ? tileInfo(info).name : '') + ' | ' + (box ? box.getAttribute('style') || '' : '');
        });
        return { done: true, sectionShown: headings.includes('Active alerts'), alerts };
      }`,
      'Read the Active alerts section',
      2_000,
    );
    await capture(ctx, 'Active alerts');
    return { sectionShown: settled.data?.sectionShown ?? false, alerts: settled.data?.alerts ?? [] };
  },

  // Waits for the Active alerts section to show the device, colored as its
  // severity (amber for a warning, red for an alert).
  async alertShown(ctx: VerbContext, body?: { device?: string; severity?: string }): Promise<{ device: string; sectionShown: boolean; shown: string; asSeverity: boolean }> {
    const device = body?.device;
    const severity = body?.severity;
    if (!device || (severity !== 'warning' && severity !== 'alert')) throw new Error('alertShown needs the device and "warning" or "alert"');
    const { onSecurity } = await read<{ onSecurity: boolean }>(ctx, `() => ({ onSecurity: location.pathname.startsWith('/security') })`, 'Is Security open?');
    if (!onSecurity) await openSecurity(ctx);
    const color = severity === 'warning' ? 'amber' : 'red';
    const settled = await until<{ sectionShown: boolean; shown: string }>(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const headings = ha.deepAll('hui-heading-card').filter(ha.visible).map((h) => (h._config && h._config.heading) || '');
        const card = ha.deepAll('hui-alert-card').filter(ha.visible).find((c) => { const info = ha.deepAll('ha-tile-info', c)[0]; return !!info && tileInfo(info).name === ${JSON.stringify(device)}; });
        const box = card ? ha.deepAll('ha-card', card)[0] : null;
        const style = box ? box.getAttribute('style') || '' : '';
        return { done: headings.includes('Active alerts') && style.includes(${JSON.stringify(color)}), sectionShown: headings.includes('Active alerts'), shown: style };
      }`,
      `Wait for ${device} under Active alerts`,
      15_000,
    );
    await capture(ctx, `${device} under Active alerts`);
    return { device, sectionShown: settled.data?.sectionShown ?? false, shown: settled.data?.shown ?? '', asSeverity: settled.satisfied };
  },

  // The favorite is the first thing on the page: the Favorites section on top holds its tile.
  async favoriteOnTop(ctx: VerbContext, body?: { device?: string }): Promise<{ device: string; firstSection: string[]; onTop: boolean }> {
    const device = body?.device;
    if (!device) throw new Error('favoriteOnTop needs the device');
    const { first } = await read<{ first: string[] }>(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const section = ha.deepAll('hui-grid-section', ha.deepAll('ha-panel-security')[0] || document).filter(ha.visible)
          .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left)[0];
        if (!section) return { first: [] };
        const heading = ha.deepAll('hui-heading-card', section).map((h) => (h._config && h._config.heading) || '')[0] || '';
        const tiles = ha.deepAll('hui-tile-card', section).filter(ha.visible).map((t) => { const i = ha.deepAll('ha-tile-info', t)[0]; return i ? tileInfo(i).name : ''; });
        return { first: [heading, ...tiles] };
      }`,
      'Read the first section of Security',
    );
    await capture(ctx, 'The top of Security');
    return { device, firstSection: first, onTop: first[0] === 'Favorites' && first.slice(1).includes(device) };
  },

  // Undo this scenario's Security page settings: remove the alerts and the favorite it added.
  async clearAlertsAndFavorite(ctx: VerbContext, body?: { alert?: string; warning?: string; favorite?: string }): Promise<{ cleared: boolean; left: string[] }> {
    if (!body?.alert || !body.warning || !body.favorite) throw new Error('clearAlertsAndFavorite needs the alert, the warning and the favorite');
    await openEditor(ctx);
    let rows = await editorRows(ctx);
    let changed = false;
    for (const name of [body.alert, body.warning]) {
      if (!rows.alerts.some((r) => r.name === name)) continue;
      await removeRow(ctx, ALERTS, 'ha-settings-row', name);
      changed = true;
    }
    if (rows.favorites.includes(body.favorite)) {
      await removeRow(ctx, FAVORITES, 'ha-favorite-entity-list-item', body.favorite);
      changed = true;
    }
    rows = await editorRows(ctx);
    const left = [...rows.alerts.map((r) => r.name), ...rows.favorites].filter((n) => [body.alert, body.warning, body.favorite].includes(n));
    await saveEditor(ctx, changed);
    return { cleared: left.length === 0, left };
  },

  // Someone unlocks the lock away from the Security dashboard: from its
  // details, opened through Settings > Entities.
  async unlockElsewhere(ctx: VerbContext, body?: { lock?: string }): Promise<{ lock: string; unlocked: boolean }> {
    const lock = body?.lock;
    if (!lock) throw new Error('unlockElsewhere needs the lock');
    await openDetailsOf(ctx, lock);
    await flipInDetails(ctx, lock);
    const done = await until<{ state: string }>(
      ctx,
      `() => {
        const hass = document.querySelector('home-assistant').hass;
        const s = Object.values(hass.states).find((x) => x.attributes.friendly_name === ${JSON.stringify(lock)});
        return { done: !!s && s.state === 'unlocked', state: s ? s.state : '' };
      }`,
      `Wait for ${lock} to unlock`,
      15_000,
    );
    await closeDetails(ctx);
    return { lock, unlocked: done.satisfied };
  },

  // What the Security dashboard shows for a device. Opens the dashboard when
  // it is not the page on screen, so the reading is a fresh one.
  async shownAs(ctx: VerbContext, body?: { device?: string; state?: string }): Promise<{ device: string; shown: string; matches: boolean }> {
    const device = body?.device;
    const expected = body?.state;
    if (!device || !expected) throw new Error('shownAs needs the device and the state it should show');
    const { onSecurity } = await read<{ onSecurity: boolean }>(ctx, `() => ({ onSecurity: location.pathname.startsWith('/security') })`, 'Is Security open?');
    if (!onSecurity) await openSecurity(ctx);
    const settled = await until<{ state: string }>(
      ctx,
      `(ha) => {
        ${TILE_INFO}
        const info = ha.deepAll('ha-tile-info').filter(ha.visible).find((i) => tileInfo(i).name === ${JSON.stringify(device)});
        const state = info ? tileInfo(info).state : '';
        return { done: state.toLowerCase() === ${JSON.stringify(expected.toLowerCase())}, state };
      }`,
      `Read what Security shows for ${device}`,
      10_000,
    );
    await waitFor(ctx, target(await markTile(ctx, device)), `${device} on the Security dashboard`);
    return { device, shown: settled.data?.state ?? '', matches: settled.satisfied };
  },
};

export const verbsMeta = {
  setAlerts: { title: 'Set the alerts on Security' },
  pinFavorite: { title: 'Pin a favorite on Security' },
  activeAlerts: { title: 'Read the Active alerts section' },
  alertShown: { title: 'Look for the alert' },
  favoriteOnTop: { title: 'Read the top of Security' },
  clearAlertsAndFavorite: { title: 'Take the alerts and favorite off Security' },
  open: { title: 'Open Security' },
  ensureLock: { title: 'Make sure the lock is locked or unlocked' },
  ensureClosed: { title: 'Make sure the door is closed' },
  unlockElsewhere: { title: 'Unlock it from its details' },
  shownAs: { title: 'Read what Security shows' },
};

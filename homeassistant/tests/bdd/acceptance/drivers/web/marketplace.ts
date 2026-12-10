import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, goto, observe, press, target, until, waitFor } from './home.js';

// The Marketplace (2026.11): community integrations, cards and themes an
// owner installs from Home Assistant itself. Each repository has a page with a
// status card (installed? update available? restart required?), an overflow
// menu (Install another version, Uninstall, ...) and dialogs for installing,
// for a setup still in use, and for confirming.
//
// Installing, updating and uninstalling leave "restart required" repairs that
// only a restart clears, so every scenario that installs ends by uninstalling
// and restarting, and carries @restart.

const DASHBOARD = 'ha-marketplace-dashboard';
const REPOSITORY_PAGE = 'ha-marketplace-repository-dashboard';
const WARNING = 'ha-marketplace-warning';
const INSTALL_DIALOG = 'dialog-marketplace-install';
const IN_USE_DIALOG = 'dialog-marketplace-in-use';
const FLOW_DIALOG = 'dialog-data-entry-flow';
const CONFIRM_DIALOG = 'dialog-box';
const MENU = target('ha-dropdown[slot="toolbar-icon"] > ha-icon-button', { within: REPOSITORY_PAGE });

// Repositories a step may name, by the GitHub repository id the Marketplace
// routes on. Scheduler component: small, sets itself up with no questions,
// and has many releases to step between.
const REPOSITORIES: Readonly<Record<string, string>> = {
  'Scheduler component': '286186485',
};

function repositoryId(name: string | undefined): string {
  const id = name ? REPOSITORIES[name] : undefined;
  if (!name || !id) throw new Error(`Unknown Marketplace repository "${String(name)}"; known: ${Object.keys(REPOSITORIES).join(', ')}`);
  return id;
}

interface Status extends JsonObject {
  done: boolean;
  title: string;
  status: string[];
  buttons: string[];
}

// Page-side: the repository page's status card, as drawn.
const STATUS = `(ha) => {
  const page = ha.deepAll('${REPOSITORY_PAGE}')[0];
  const card = page ? ha.deepAll('ha-card.summary', page)[0] : undefined;
  const title = card ? (ha.deepAll('h1', card).map(ha.text).find(Boolean) ?? '') : '';
  const status = card ? ha.deepAll('div.status span', card).filter(ha.visible).map(ha.text).filter(Boolean) : [];
  const buttons = card ? ha.deepAll('div.status ha-button', card).filter(ha.visible).map(ha.text).filter(Boolean) : [];
  return { done: title !== '' && status.length > 0, title, status, buttons };
}`;

async function status(ctx: VerbContext, label: string, doneWhen: string | null = null, timeoutMs = 15_000): Promise<Status> {
  const project = doneWhen === null ? STATUS : `(ha) => { const s = (${STATUS})(ha); return { ...s, done: s.done && (${doneWhen})(s) }; }`;
  const seen = await until<Status>(ctx, project, label, timeoutMs);
  return seen.data ?? { done: false, title: '', status: [], buttons: [] };
}

const notInstalled = (s: Status) => s.status.includes('Not installed');

/**
 * The first-run warning, if this account has not agreed to it yet: tick "I
 * understand the risks and agree", then Continue. A Given that needs the
 * Marketplace usable calls this; the warning scenario judges it instead.
 */
async function agreeIfAsked(ctx: VerbContext): Promise<boolean> {
  await goto(ctx, '/marketplace', 'Open the Marketplace');
  const seen = await until<{ warning: boolean }>(
    ctx,
    `(ha) => {
      const warning = ha.deepAll('${WARNING}').some((w) => ha.deepAll('ha-checkbox', w).some(ha.visible));
      const table = ha.deepAll('${DASHBOARD}').some(ha.visible);
      return { done: warning || table, warning };
    }`,
    'Wait for the Marketplace',
    20_000,
  );
  if (!seen.data?.warning) return false;
  await press(ctx, target('ha-checkbox', { within: WARNING }), 'Tick "I understand the risks and agree"');
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Continue', within: WARNING }), 'Press Continue');
  return true;
}

async function openRepository(ctx: VerbContext, name: string): Promise<Status> {
  await goto(ctx, `/marketplace/repository/${repositoryId(name)}`, `Open ${name} in the Marketplace`);
  await waitFor(ctx, target('h1', { text: name, within: REPOSITORY_PAGE }), `Wait for ${name}'s page`, 20_000);
  return status(ctx, `Read ${name}'s status`);
}

async function openMenu(ctx: VerbContext, item: string) {
  await press(ctx, MENU, 'Open the repository menu');
  await press(ctx, target('ha-dropdown-item', { text: item, within: REPOSITORY_PAGE }), `Choose ${item}`);
}

/** Uninstall, deleting its setup too when HA says it is in use, then wait for "Not installed". */
async function deleteAndUninstall(ctx: VerbContext, name: string): Promise<Status> {
  await openMenu(ctx, 'Uninstall');
  const asked = await until<{ inUse: boolean; confirm: boolean }>(
    ctx,
    `(ha) => {
      const inUse = ha.deepAll('${IN_USE_DIALOG}').some((d) => ha.deepAll('ha-button', d).some(ha.visible));
      const confirm = ha.deepAll('${CONFIRM_DIALOG}').some((d) => ha.deepAll('ha-button', d).some(ha.visible));
      return { done: inUse || confirm, inUse, confirm };
    }`,
    'Wait for Home Assistant to ask about uninstalling',
    10_000,
  );
  if (asked.data?.inUse) {
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Delete and uninstall', within: IN_USE_DIALOG }), 'Press Delete and uninstall');
    const confirm = target('ha-button[slot="primaryAction"]', { text: 'Delete and uninstall', within: CONFIRM_DIALOG });
    await waitFor(ctx, confirm, 'Wait for the confirmation');
    await press(ctx, confirm, 'Confirm Delete and uninstall');
  } else {
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Uninstall', within: CONFIRM_DIALOG }), 'Confirm Uninstall');
  }
  return status(ctx, `Wait for ${name} to be uninstalled`, '(s) => s.status.includes("Not installed")', 30_000);
}

/** Finish the setup HA opens after an install (or open it with "Set up"). */
async function finishSetup(ctx: VerbContext, name: string): Promise<boolean> {
  const opened = await until<{ flow: boolean; setUp: boolean }>(
    ctx,
    `(ha) => {
      const flow = ha.deepAll('${FLOW_DIALOG}').some((d) => ha.deepAll('ha-button', d).some(ha.visible));
      const page = ha.deepAll('${REPOSITORY_PAGE}')[0];
      const setUp = !!page && ha.deepAll('ha-button', page).some((b) => ha.visible(b) && ha.text(b) === 'Set up');
      return { done: flow || setUp, flow, setUp };
    }`,
    `Wait for ${name}'s setup`,
    60_000,
  );
  if (!opened.data?.flow && opened.data?.setUp) await press(ctx, target('ha-button', { text: 'Set up', within: REPOSITORY_PAGE }), 'Press Set up');
  const finish = target('ha-button[slot="primaryAction"]', { within: FLOW_DIALOG });
  await waitFor(ctx, finish, `Wait for ${name}'s setup to finish`, 30_000);
  await capture(ctx, `${name} is set up`);
  await press(ctx, finish, 'Finish the setup');
  return true;
}

/** REST-side: the update entity the Marketplace keeps for an installed repository. */
function updateEntity(name: string): string {
  return `(states) => {
    const found = states.filter((s) => s.entity_id.startsWith('update.') && s.attributes && s.attributes.friendly_name === ${JSON.stringify(name)});
    const e = found.length === 1 ? found[0] : null;
    const a = e ? e.attributes : {};
    return { done: !!e, state: e ? e.state : null, installed: a.installed_version ?? null, latest: a.latest_version ?? null };
  }`;
}

export const verbs = {
  // Given, first part: agree to the first-run warning if this account never
  // did, and delete and uninstall whatever an earlier run left installed. A
  // restart must follow before installing again: Home Assistant keeps an
  // integration's code loaded until it restarts, and offers no setup for a
  // version written while an older one is loaded.
  async clearLeftovers(ctx: VerbContext, body?: { repository?: string }) {
    const name = body?.repository ?? '';
    const agreed = await agreeIfAsked(ctx);
    let now = await openRepository(ctx, name);
    const leftInstalled = !notInstalled(now);
    if (leftInstalled) now = await deleteAndUninstall(ctx, name);
    return { repository: name, agreedNow: agreed, leftInstalledByEarlierRun: leftInstalled, notInstalled: notInstalled(now) };
  },

  // Given, second part (on a freshly started Home Assistant): install the
  // version just before the newest through "Install another version", and
  // finish the setup Home Assistant opens.
  async installOneBehind(ctx: VerbContext, body?: { repository?: string }) {
    const name = body?.repository ?? '';
    await agreeIfAsked(ctx);
    const now = await openRepository(ctx, name);
    if (!notInstalled(now)) throw new Error(`${name} is already installed (${now.status.join(' | ')}); an earlier step must uninstall it`);
    await openMenu(ctx, 'Install another version');
    await press(ctx, target('ha-picker-field', { within: INSTALL_DIALOG }), 'Open the version list');
    // The versions come from GitHub when the list opens ("Loading versions…").
    const listed = await until<{ versions: string[] }>(
      ctx,
      `(ha) => { const versions = ha.deepAll('ha-list-item-option').filter(ha.visible).map((o) => ha.text(o).split(/\\s+/)[0]); return { done: versions.length > 1, versions }; }`,
      'Wait for the versions',
      20_000,
    );
    const versions = listed.data?.versions ?? [];
    // The list is newest first; the second entry is one version behind.
    const older = versions[1];
    if (!older) throw new Error(`${name} offers no version older than ${versions[0] ?? 'the newest'}`);
    await press(ctx, target('ha-list-item-option', { textIncludes: older }), `Choose ${older}`);
    await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Install', within: INSTALL_DIALOG }), `Install ${older}`);
    const setUp = await finishSetup(ctx, name);
    // Finishing the setup takes Home Assistant to the integration's own page.
    await openRepository(ctx, name);
    const after = await status(ctx, `Read ${name}'s status`, '(s) => !s.status.includes("Not installed")');
    return { repository: name, installed: older, newest: versions[0] ?? null, setUp, status: after.status.join(' | ') };
  },

  async updateAvailable(ctx: VerbContext, body?: { repository?: string }) {
    const name = body?.repository ?? '';
    const now = await status(ctx, `Read ${name}'s status`, '(s) => s.status.includes("Update available")', 15_000);
    await capture(ctx, `${name}: update available`);
    return { repository: name, updateAvailable: now.status.includes('Update available'), status: now.status.join(' | ') };
  },

  // The status card's Update opens HA's update dialog for it; its Update
  // installs the newest version.
  async update(ctx: VerbContext, body?: { repository?: string }) {
    const name = body?.repository ?? '';
    await press(ctx, target('ha-button', { text: 'Update', within: REPOSITORY_PAGE }), `Press Update on ${name}`);
    await press(ctx, target('ha-button', { text: 'Update', within: 'more-info-update' }), 'Press Update');
    const done = await observe<{ state: string | null; installed: string | null; latest: string | null }>(
      ctx,
      '/api/states',
      `(states) => { const u = (${updateEntity(name)})(states); return { ...u, done: u.done && u.state === 'off' }; }`,
      `Wait for ${name} to update`,
      60_000,
    );
    await capture(ctx, `${name} updated`);
    await press(ctx, target('ha-icon-button[slot="headerNavigationIcon"]', { within: 'ha-more-info-dialog' }), 'Close the update dialog');
    ctx.state.set('marketplaceNewest', done.data?.latest ?? null);
    return { repository: name, updated: done.satisfied, installed: done.data?.installed ?? null };
  },

  // What HA reports installed (its update entity), and the card no longer
  // offering an update.
  async newestInstalled(ctx: VerbContext, body?: { repository?: string }) {
    const name = body?.repository ?? '';
    const seen = await observe<{ state: string | null; installed: string | null; latest: string | null }>(ctx, '/api/states', updateEntity(name), `Read ${name}'s installed version`);
    const card = await status(ctx, `Read ${name}'s status`, '(s) => !s.status.includes("Update available")');
    await capture(ctx, `${name} after the update`);
    const installed = seen.data?.installed ?? null;
    return {
      repository: name,
      installed,
      newest: installed !== null && installed === seen.data?.latest,
      cardOffersUpdate: card.status.includes('Update available'),
      status: card.status.join(' | '),
    };
  },

  async remove(ctx: VerbContext, body?: { repository?: string }) {
    const name = body?.repository ?? '';
    await openMenu(ctx, 'Uninstall');
    return { repository: name, asked: true };
  },

  async warnedInUse(ctx: VerbContext, body?: { repository?: string }) {
    const name = body?.repository ?? '';
    const seen = await until<{ title: string; message: string }>(
      ctx,
      `(ha) => {
        const dialog = ha.deepAll('${IN_USE_DIALOG}')[0];
        const title = dialog ? ha.deepAll('[slot="headerTitle"], #ha-dialog-title, .header-title, h2', dialog).map(ha.text).find(Boolean) ?? '' : '';
        const message = dialog ? ha.deepAll('p', dialog).filter(ha.visible).map(ha.text).join(' ') : '';
        return { done: message !== '', title, message };
      }`,
      `Wait for the warning that ${name} is in use`,
      10_000,
    );
    await capture(ctx, `${name} is in use`);
    const message = seen.data?.message ?? '';
    return { repository: name, message, warned: message.startsWith(`${name} is still set up`) };
  },

  async cancelRemoval(ctx: VerbContext) {
    await press(ctx, target('ha-button', { text: 'Cancel', within: IN_USE_DIALOG }), 'Press Cancel');
    const gone = await until(ctx, `(ha) => ({ done: !ha.deepAll('${IN_USE_DIALOG}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for the warning to close', 10_000);
    return { cancelled: gone.satisfied };
  },

  async stillInstalled(ctx: VerbContext, body?: { repository?: string }) {
    const name = body?.repository ?? '';
    const card = await status(ctx, `Read ${name}'s status`);
    const seen = await observe<{ installed: string | null }>(ctx, '/api/states', updateEntity(name), `Read ${name}'s installed version`);
    await capture(ctx, `${name} still installed`);
    return { repository: name, installed: !notInstalled(card) && !!seen.data?.installed, version: seen.data?.installed ?? null, status: card.status.join(' | ') };
  },

  // Put Home Assistant back: delete the setup and uninstall, the way HA offers
  // it for something still in use.
  async uninstall(ctx: VerbContext, body?: { repository?: string }) {
    const name = body?.repository ?? '';
    let now = await status(ctx, `Read ${name}'s status`);
    if (!now.title) now = await openRepository(ctx, name);
    if (!notInstalled(now)) now = await deleteAndUninstall(ctx, name);
    await capture(ctx, `${name} uninstalled`);
    return { repository: name, uninstalled: notInstalled(now) };
  },
};

export const verbsMeta = {
  clearLeftovers: { title: 'Clear what an earlier run left installed' },
  installOneBehind: { title: 'Install a repository one version behind, and set it up' },
  updateAvailable: { title: 'Check an update is offered' },
  update: { title: 'Update from the Marketplace' },
  newestInstalled: { title: 'Check the newest version is installed' },
  remove: { title: 'Start uninstalling' },
  warnedInUse: { title: 'Check HA warns it is in use' },
  cancelRemoval: { title: 'Cancel the removal' },
  stillInstalled: { title: 'Check it is still installed' },
  uninstall: { title: 'Delete and uninstall' },
};

import { randomBytes } from 'node:crypto';

import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, press, read, target, type, until, waitFor } from './home.js';
import { need, openPage, remembered, unique } from './settings-home.js';

// Settings > Application credentials (/config/application_credentials): the
// OAuth apps a person registers with a cloud service themselves, so setting up
// that service's integration signs in through their own app.
//
// Only the Home Assistant side is provable here: starting the integration ends
// at the service's own sign-in page (the flow's "Open website" step), which
// the scenario leaves unanswered and closes. Which app that sign-in uses is
// visible in the step's link: its client_id.

const PAGE = '/config/application_credentials';
const ADD_DIALOG = 'dialog-add-application-credential';
const FLOW = 'dialog-data-entry-flow';

interface Credential extends JsonObject {
  name: string;
  clientId: string;
  service: string;
}

/** The credentials an earlier step added under this name (the name is tagged per run). */
function credentialFor(ctx: VerbContext, name: string): Credential {
  return JSON.parse(remembered(ctx, `appCredential:${name}`, `application credentials "${name}"`)) as Credential;
}

/** The credential rows the list shows: name, client ID, integration. */
const ROWS = `(ha) => {
  const page = ha.deepAll('ha-config-application-credentials')[0];
  const rows = page ? ha.deepAll('.mdc-data-table__row', page).filter((r) => ha.visible(r) && !r.classList.contains('empty-row')) : [];
  return { done: !!page && ha.deepAll('ha-data-table', page).some(ha.visible), rows: rows.map((r) => [...r.querySelectorAll('[role=rowheader], [role=cell]')].map((c) => c.textContent.trim())) };
}`;

async function listed(ctx: VerbContext, name: string, present: boolean): Promise<{ satisfied: boolean; names: string[] }> {
  const seen = await until<{ rows: string[][] }>(
    ctx,
    `(ha) => { const s = (${ROWS})(ha); return { ...s, done: s.done && s.rows.some((r) => r[0] === ${JSON.stringify(name)}) === ${present} }; }`,
    `Look for "${name}" in the list`,
    10_000,
  );
  return { satisfied: seen.satisfied, names: (seen.data?.rows ?? []).map((row) => row[0]) };
}

async function addCredential(ctx: VerbContext, base: string, service: string): Promise<Credential> {
  const name = unique(base);
  const tag = randomBytes(4).toString('hex');
  const credential: Credential = { name, clientId: `attest-${tag}`, service };
  // Synthetic: no such app exists at the service. Masked like a password all
  // the same, since the field is a secret by nature.
  const secret = randomBytes(12).toString('hex');
  ctx.exportPrivate('appCredentialSecret', secret);
  await openPage(ctx, PAGE, 'Open Settings > Application credentials');
  await press(ctx, target('ha-button', { text: 'Add application credential', within: 'ha-config-application-credentials' }), 'Press Add application credential');
  // The dialog loads every integration that takes credentials before it draws
  // its fields, which takes seconds on a busy host.
  await waitFor(ctx, target('ha-input', { within: ADD_DIALOG }), 'Wait for the credential form', 60_000);
  await press(ctx, target('ha-picker-field', { within: ADD_DIALOG }), 'Open the list of integrations');
  const search = target('input', { within: 'ha-picker-combo-box' });
  await waitFor(ctx, search, 'Wait for the integration search');
  await type(ctx, search, service, `Search for "${service}"`);
  const option = target('ha-list-item-option', { textIncludes: service, within: ADD_DIALOG });
  await waitFor(ctx, option, `Wait for "${service}"`);
  await press(ctx, option, `Choose "${service}"`);
  await until(ctx, `(ha) => ({ done: !ha.deepAll('ha-list-item-option', ha.deepAll('${ADD_DIALOG}')[0]).some(ha.visible) })`, 'Wait for the list to close', 10_000);
  await type(ctx, target('input', { within: 'ha-input[name="name"]' }), name, `Name "${name}"`);
  await type(ctx, target('input', { within: 'ha-input[name="clientId"]' }), credential.clientId, 'Type the OAuth client ID');
  await type(ctx, target('input', { within: 'ha-input[name="clientSecret"]' }), secret, 'Type the OAuth client secret');
  await press(ctx, target('ha-button', { text: 'Add', within: ADD_DIALOG }), 'Press Add');
  const closed = await until(ctx, `(ha) => ({ done: !ha.deepAll('ha-input[name="clientSecret"]').some(ha.visible) })`, 'Wait for the dialog to close', 15_000);
  if (!closed.satisfied) throw new Error('The credential dialog did not close after Add');
  ctx.state.set(`appCredential:${base}`, JSON.stringify(credential));
  return credential;
}

// What the open setup shows: a list of credentials to pick from (several
// exist), the service's sign-in straight away (one exists: its "Open website"
// link carries the app's client_id), or the credential form (none exists).
const SETUP_STEP = `(ha) => {
  const flow = ha.deepAll('${FLOW}')[0];
  const options = flow ? ha.deepAll('ha-radio-option', flow).filter(ha.visible).map((o) => ha.text(o) || (o.shadowRoot ? o.shadowRoot.textContent.trim() : '')) : [];
  const site = flow ? ha.deepAll('ha-button[href]', flow).filter(ha.visible).map((b) => b.getAttribute('href'))[0] || null : null;
  // The credential form's secret field: Home Assistant opened "Add application credential" instead.
  const askedToAdd = ha.deepAll('ha-input[name="clientSecret"]').some(ha.visible);
  let clientId = null;
  if (site) { try { clientId = new URL(site).searchParams.get('client_id'); } catch (e) { clientId = null; } }
  return { done: options.length > 0 || !!site || askedToAdd, options, clientId, askedToAdd };
}`;

interface SetupSeen extends JsonObject {
  offered: string[];
  clientId: string | null;
  askedToAdd: boolean;
}

/** Start setting up the service's integration and note what Home Assistant offers. Leaves it open. */
async function beginSetup(ctx: VerbContext, service: string): Promise<SetupSeen> {
  await openPage(ctx, '/config/integrations/dashboard', 'Open Settings > Devices & services');
  await press(ctx, target('ha-button, ha-fab', { textIncludes: 'Add integration', within: 'ha-config-integrations-dashboard' }), 'Press Add integration');
  const search = target('input', { within: 'dialog-add-integration' });
  await waitFor(ctx, search, 'Wait for the list of integrations');
  await type(ctx, search, service, `Search for "${service}"`);
  await press(ctx, target('ha-integration-list-item', { text: service, within: 'dialog-add-integration' }), `Choose "${service}"`);
  const step = await until<SetupSeen>(ctx, SETUP_STEP, `Wait for ${service} to offer credentials or its sign-in`, 60_000);
  await capture(ctx, `Setting up ${service}`);
  return { offered: (step.data?.options as string[] | undefined) ?? [], clientId: step.data?.clientId ?? null, askedToAdd: step.data?.askedToAdd === true };
}

/** Leave the sign-in unanswered: close whichever dialog the setup left open. */
async function closeSetup(ctx: VerbContext, seen: SetupSeen, service: string): Promise<void> {
  // Both dialogs show an X in the header marked data-dialog="close". The
  // credential form takes ha-dialog's own X (inside its shadow root); the flow
  // dialog slots its own into headerNavigationIcon. Matching the marker, not
  // the slot, finds either.
  const close = (within: string) => target('ha-icon-button[data-dialog="close"]', { within });
  if (seen.askedToAdd) await press(ctx, close(ADD_DIALOG), 'Close without adding');
  else await press(ctx, close(FLOW), `Close the ${service} setup`);
}

export const verbs = {
  async add(ctx: VerbContext, body?: { name?: string; service?: string }) {
    const { name, service } = need('add', body, 'name', 'service');
    const credential = await addCredential(ctx, name, service);
    const shown = await listed(ctx, credential.name, true);
    return { name: credential.name, added: shown.satisfied };
  },

  // A fresh load of the list.
  async isListed(ctx: VerbContext, body?: { name?: string }) {
    const { name } = need('isListed', body, 'name');
    const credential = credentialFor(ctx, name);
    await openPage(ctx, PAGE, 'Open Settings > Application credentials');
    const shown = await listed(ctx, credential.name, true);
    await capture(ctx, 'The application credentials');
    return { name: credential.name, listed: shown.satisfied };
  },

  async isNotListed(ctx: VerbContext, body?: { name?: string }) {
    const { name } = need('isNotListed', body, 'name');
    const credential = credentialFor(ctx, name);
    await openPage(ctx, PAGE, 'Open Settings > Application credentials');
    const gone = await listed(ctx, credential.name, false);
    await capture(ctx, 'The application credentials');
    return { name: credential.name, notListed: gone.satisfied };
  },

  // The row's "⋮" > Delete, then the confirmation. The row's menu is tagged
  // first so the real click lands on that row's own menu (as markOne does in
  // dashboards.ts); the tag changes nothing a person could see.
  async remove(ctx: VerbContext, body?: { name?: string }) {
    const { name } = need('remove', body, 'name');
    const credential = credentialFor(ctx, name);
    await openPage(ctx, PAGE, 'Open Settings > Application credentials');
    await listed(ctx, credential.name, true);
    const mark = `attest-${randomBytes(3).toString('hex')}`;
    const { found } = await read<{ found: number }>(
      ctx,
      `(ha) => {
        const rows = ha.deepAll('.mdc-data-table__row').filter((r) => ha.visible(r) && (r.querySelector('[role=rowheader]') || {}).textContent?.trim() === ${JSON.stringify(credential.name)});
        const menus = rows.map((r) => r.querySelector('ha-icon-overflow-menu')).filter(Boolean);
        if (menus.length === 1) menus[0].setAttribute('data-attest-press', ${JSON.stringify(mark)});
        return { found: menus.length };
      }`,
      `Find the menu of "${credential.name}"`,
    );
    if (found !== 1) throw new Error(`Expected one "${credential.name}" row, found ${found}`);
    await press(ctx, target('ha-icon-button', { within: `[data-attest-press="${mark}"]` }), `Open the menu of "${credential.name}"`);
    await press(ctx, target('ha-dropdown-item, ha-list-item, mwc-list-item', { text: 'Delete' }), 'Choose Delete');
    const confirm = target('ha-button', { text: 'Delete', within: 'dialog-box' });
    await waitFor(ctx, confirm, 'Wait for the confirmation');
    await press(ctx, confirm, `Delete "${credential.name}"`);
    const gone = await listed(ctx, credential.name, false);
    return { name: credential.name, removed: gone.satisfied };
  },

  async beginSetup(ctx: VerbContext, body?: { service?: string }) {
    const { service } = need('beginSetup', body, 'service');
    const seen = await beginSetup(ctx, service);
    ctx.state.set('appCredentialSetup', JSON.stringify({ service, ...seen }));
    return { service, answered: seen.offered.length > 0 || !!seen.clientId || seen.askedToAdd, ...seen };
  },

  // In the setup just started: the credentials are offered (when there are
  // several) and, once chosen, the sign-in it opens is this app's own; with
  // only this app registered, Home Assistant uses it without asking.
  async canChoose(ctx: VerbContext, body?: { name?: string }) {
    const { name } = need('canChoose', body, 'name');
    const credential = credentialFor(ctx, name);
    const seen = JSON.parse(remembered(ctx, 'appCredentialSetup', 'integration setup')) as SetupSeen & { service: string };
    let clientId = seen.clientId;
    const offered = seen.offered.includes(credential.name);
    if (seen.offered.length && offered) {
      await press(ctx, target('ha-radio-option', { textIncludes: credential.name, within: FLOW }), `Choose "${credential.name}"`);
      await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Submit', within: FLOW }), 'Submit');
      const after = await until<SetupSeen>(ctx, `(ha) => { const s = (${SETUP_STEP})(ha); return { ...s, done: !!s.clientId }; }`, `Wait for the ${seen.service} sign-in`, 30_000);
      clientId = after.data?.clientId ?? null;
      await capture(ctx, `${seen.service} sign-in with "${credential.name}"`);
    }
    await closeSetup(ctx, { ...seen, askedToAdd: false }, seen.service);
    return { name: credential.name, offeredOrOnly: seen.offered.length === 0 || offered, signsInWithIt: clientId === credential.clientId, offered: seen.offered };
  },

  // Starting the setup afresh: the removed credentials are neither offered nor used.
  async notOffered(ctx: VerbContext, body?: { name?: string; service?: string }) {
    const { name, service } = need('notOffered', body, 'name', 'service');
    const credential = credentialFor(ctx, name);
    const seen = await beginSetup(ctx, service);
    await closeSetup(ctx, seen, service);
    return { name: credential.name, notOffered: !seen.offered.includes(credential.name) && seen.clientId !== credential.clientId, offered: seen.offered, askedToAdd: seen.askedToAdd };
  },
};

export const verbsMeta = {
  add: { title: 'Add application credentials' },
  isListed: { title: 'Look for the credentials in the list' },
  isNotListed: { title: 'Check the credentials are gone from the list' },
  remove: { title: 'Remove application credentials' },
  beginSetup: { title: 'Start setting up the integration' },
  canChoose: { title: 'Choose the credentials in the setup' },
  notOffered: { title: 'Start the integration: the credentials are not offered' },
};

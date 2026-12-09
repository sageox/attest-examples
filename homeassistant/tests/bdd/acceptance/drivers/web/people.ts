import type { VerbContext } from '@sageox/attest';

import { attachFile, capture, goto, observe, press, read, target, type, until, waitFor } from './home.js';
import { TEXT_INPUT, dialogClosed, performAction, pickFromOpenPicker, present, pressFound, remembered, required, slugify, unique } from './settings.js';
import { type Account, newPassword, rememberAccount, accountFor, signBackInAsOwner, signInWith, signOut } from './users.js';

// Settings > People > People: the members of the household as Home Assistant
// sees them. Every person a scenario adds carries a per-run tag, and is
// remembered under the name the step used.

function personKey(stepName: string): string {
  return `person:${stepName}`;
}

/** The tagged name of a person this scenario added. */
function personNamed(ctx: VerbContext, stepName: string): string {
  return remembered(ctx, personKey(stepName), `person "${stepName}"`);
}

/** Open a person's details from a freshly loaded People list. */
async function openPerson(ctx: VerbContext, name: string): Promise<void> {
  await goto(ctx, '/config/person', 'Open People');
  const row = target('ha-list-item', { text: name, within: 'ha-config-person' });
  await waitFor(ctx, row, `Find ${name}`, 15_000);
  await press(ctx, row, `Open ${name}`);
  await waitFor(ctx, target(TEXT_INPUT, { within: 'dialog-person-detail' }), `Wait for ${name}'s details`);
}

/** Start Add person and type the name; the dialog stays open for more. */
async function startPerson(ctx: VerbContext, name: string): Promise<void> {
  await goto(ctx, '/config/person', 'Open People');
  await press(ctx, target('ha-button', { text: 'Add person', within: 'ha-config-person' }), 'Press Add person');
  const field = target(TEXT_INPUT, { within: 'dialog-person-detail' });
  await waitFor(ctx, field, 'Wait for the person form');
  await type(ctx, field, name, 'Type their name');
}

/** Close the person dialog with its primary button (Add or Update); true once listed. */
async function savePerson(ctx: VerbContext, name: string, button: 'Add' | 'Save'): Promise<boolean> {
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: button, within: 'dialog-person-detail' }), `Press ${button}`);
  return present(ctx, target('ha-list-item', { text: name, within: 'ha-config-person' }), 'Find them in People', 15_000);
}

/** The tracker entities attached to a person, read from their details. */
async function trackersOf(ctx: VerbContext, name: string): Promise<string[]> {
  await openPerson(ctx, name);
  const { trackers } = await read<{ trackers: string[] }>(
    ctx,
    `(ha) => {
      const dialog = ha.deepAll('dialog-person-detail')[0];
      const picker = dialog ? ha.deepAll('ha-entities-picker', dialog)[0] : undefined;
      const items = picker ? ha.deepAll('ha-combo-box-item', picker).filter(ha.visible).map((i) => ha.text(i)) : [];
      return { trackers: items.filter((t) => t && !t.startsWith('Select')) };
    }`,
    `Read ${name}'s devices`,
  );
  await capture(ctx, `${name}'s details`);
  return trackers;
}

/** "home" / "away" as people say it, to the person entity's state. */
function personState(word: string): string {
  return word === 'away' ? 'not_home' : word;
}

export const verbs = {
  async hasPersonWithoutLogin(ctx: VerbContext, body?: { name?: string }): Promise<{ added: boolean }> {
    const stepName = required(body?.name, 'person name');
    const name = unique(stepName);
    ctx.state.set(personKey(stepName), name);
    await startPerson(ctx, name);
    return { added: await savePerson(ctx, name, 'Add') };
  },

  async allowLogin(ctx: VerbContext, body?: { name?: string; username?: string }): Promise<{ saved: boolean; username: string }> {
    const stepName = required(body?.name, 'person name');
    const name = personNamed(ctx, stepName);
    const username = `${required(body?.username, 'username')}-${name.split(' ').pop()}`.toLowerCase();
    const account: Account = { name, username, password: newPassword(), oldPassword: null };
    rememberAccount(ctx, stepName, account);
    await openPerson(ctx, name);
    await pressFound(
      ctx,
      `(ha) => {
        const row = ha.deepAll('ha-row-item', ha.deepAll('dialog-person-detail')[0] ?? document).find((r) => ha.text(r).startsWith('Allow login'));
        return row ? row.querySelector('ha-switch') : null;
      }`,
      'Turn on Allow login',
    );
    // With unlinked accounts around, HA first offers to reuse one.
    const choose = target('ha-list-item-button', { textIncludes: 'Create a new username' });
    if (await present(ctx, choose, 'Check whether HA offers existing accounts', 2_000)) await press(ctx, choose, 'Create a new username');
    const form = { within: 'dialog-add-user' };
    await waitFor(ctx, target('input[name="username"]', form), 'Wait for the account form');
    await type(ctx, target('input[name="username"]', form), username, 'Type the username');
    await type(ctx, target('input[name="password"]', form), account.password, 'Type a password');
    await type(ctx, target('input[name="passwordConfirm"]', form), account.password, 'Confirm the password');
    await press(ctx, target('ha-button', { text: 'Create', ...form }), 'Press Create');
    await waitFor(ctx, target('*', { text: username, within: 'dialog-person-detail' }), 'Wait for the linked account');
    const saved = await savePerson(ctx, name, 'Save');
    return { saved, username };
  },

  async personCanSignIn(ctx: VerbContext, body?: { name?: string }): Promise<{ signedIn: boolean; greetedByName: boolean }> {
    const account = accountFor(ctx, required(body?.name, 'person name'));
    await signOut(ctx);
    const { signedIn } = await signInWith(ctx, account.username, account.password);
    const greetedByName = signedIn && (await present(ctx, target('h1, h2', { textIncludes: account.name }), 'Wait for the greeting', 15_000));
    await capture(ctx, 'Their dashboard');
    if (signedIn) await signOut(ctx);
    await signBackInAsOwner(ctx);
    return { signedIn, greetedByName };
  },

  // The container has no phone. A tracker is created and moved the way a
  // phone integration reports one, with the device_tracker.see action.
  async hasTracker(ctx: VerbContext, body?: { name?: string; location?: string }): Promise<{ reported: boolean }> {
    const stepName = required(body?.name, 'tracker name');
    const name = unique(stepName);
    ctx.state.set(`tracker:${stepName}`, name);
    const { performed } = await performAction(
      ctx,
      ['action: device_tracker.see', 'data:', `  dev_id: ${slugify(name)}`, `  host_name: "${name}"`, `  location_name: ${body?.location === 'away' ? 'not_home' : 'home'}`, ''].join('\n'),
      `Report "${name}" as ${body?.location ?? 'home'}`,
    );
    return { reported: performed };
  },

  async trackerReports(ctx: VerbContext, body?: { name?: string; location?: string }): Promise<{ reported: boolean }> {
    const name = remembered(ctx, `tracker:${required(body?.name, 'tracker name')}`, 'device tracker');
    const location = personState(required(body?.location, 'home or away'));
    const { performed } = await performAction(
      ctx,
      ['action: device_tracker.see', 'data:', `  dev_id: ${slugify(name)}`, `  location_name: ${location}`, ''].join('\n'),
      `Report "${name}" as ${location}`,
    );
    return { reported: performed };
  },

  async addTrackedPerson(ctx: VerbContext, body?: { name?: string; tracker?: string }): Promise<{ added: boolean }> {
    const stepName = required(body?.name, 'person name');
    const name = unique(stepName);
    ctx.state.set(personKey(stepName), name);
    const tracker = remembered(ctx, `tracker:${required(body?.tracker, 'tracker name')}`, 'device tracker');
    await startPerson(ctx, name);
    await press(ctx, target('ha-combo-box-item', { textIncludes: 'Select an entity', within: 'dialog-person-detail' }), 'Choose their device');
    if (!(await pickFromOpenPicker(ctx, tracker, 'device'))) throw new Error(`could not pick the tracker "${tracker}"`);
    await waitFor(ctx, target('ha-combo-box-item', { textIncludes: tracker, within: 'dialog-person-detail' }), 'Wait for the device to be added');
    return { added: await savePerson(ctx, name, 'Add') };
  },

  async personListed(ctx: VerbContext, body?: { name?: string }): Promise<{ listed: boolean }> {
    const name = personNamed(ctx, required(body?.name, 'person name'));
    await goto(ctx, '/config/person', 'Open People');
    const listed = await present(ctx, target('ha-list-item', { text: name, within: 'ha-config-person' }), `Find ${name}`, 15_000);
    await capture(ctx, 'People');
    return { listed };
  },

  async personIs(ctx: VerbContext, body?: { name?: string; state?: string }): Promise<{ state: string | null; matches: boolean }> {
    const name = personNamed(ctx, required(body?.name, 'person name'));
    const wanted = personState(required(body?.state, 'home or away'));
    const seen = await observe<{ done: boolean; state: string | null }>(
      ctx,
      '/api/states',
      `(states) => {
        const person = states.find((s) => s.entity_id.startsWith('person.') && s.attributes.friendly_name === ${JSON.stringify(name)});
        return { done: !!person && person.state === ${JSON.stringify(wanted)}, state: person ? person.state : null };
      }`,
      `Read ${name} in Home Assistant`,
    );
    return { state: seen.data?.state ?? null, matches: seen.satisfied };
  },

  async stillTracked(ctx: VerbContext, body?: { name?: string; tracker?: string }): Promise<{ trackers: string[]; tracked: boolean }> {
    const name = personNamed(ctx, required(body?.name, 'person name'));
    const tracker = remembered(ctx, `tracker:${required(body?.tracker, 'tracker name')}`, 'device tracker');
    const trackers = await trackersOf(ctx, name);
    return { trackers, tracked: trackers.some((t) => t.includes(tracker)) };
  },
  // The person's details > the picture drop area > the file chooser; HA asks
  // to crop it square, uploads it, then the details are saved.
  async givePicture(ctx: VerbContext, body?: { name?: string; file?: string }): Promise<{ uploaded: boolean; saved: boolean }> {
    const name = personNamed(ctx, required(body?.name, 'person name'));
    await openPerson(ctx, name);
    await attachFile(ctx, target('ha-file-upload', { within: 'dialog-person-detail' }), required(body?.file, 'file'), 'Choose the picture');
    const crop = target('ha-button[slot="primaryAction"]', { text: 'Crop', within: 'image-cropper-dialog' });
    await waitFor(ctx, crop, 'Wait for the cropper', 15_000);
    await press(ctx, crop, 'Press Crop');
    const uploaded = await until<{ done: boolean }>(
      ctx,
      `(ha) => { const upload = ha.deepAll('ha-picture-upload')[0]; const img = upload ? ha.deepAll('img', upload).find(ha.visible) : undefined; return { done: !!img && !!img.getAttribute('src') }; }`,
      'Wait for the picture to upload',
      15_000,
    );
    await capture(ctx, 'The picture in the person form');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-person-detail' }), 'Press Save');
    const saved = await dialogClosed(ctx, 'dialog-person-detail');
    return { uploaded: uploaded.satisfied, saved };
  },

  // The People list draws a person's picture in their badge (a background
  // image served by HA) instead of their initials. `how` is "after-reload"
  // to read the page already showing.
  async pictureShown(ctx: VerbContext, body?: { name?: string; how?: string }): Promise<{ shown: boolean }> {
    const name = personNamed(ctx, required(body?.name, 'person name'));
    if (body?.how !== 'after-reload') await goto(ctx, '/config/person', 'Open People');
    const seen = await until<{ done: boolean }>(
      ctx,
      `(ha) => {
        const row = ha.deepAll('ha-list-item').find((r) => ha.visible(r) && ha.text(r) === ${JSON.stringify(name)});
        const badge = row ? row.querySelector('ha-person-badge') : null;
        const picture = badge && badge.shadowRoot ? badge.shadowRoot.querySelector('.picture') : null;
        return { done: !!picture && picture.style.backgroundImage.includes('/api/image/serve/') };
      }`,
      `Look for ${name}'s picture`,
      15_000,
    );
    await capture(ctx, 'People');
    return { shown: seen.satisfied };
  },
};

export const verbsMeta = {
  hasPersonWithoutLogin: { title: 'Add a person who cannot log in' },
  allowLogin: { title: 'Let the person log in' },
  personCanSignIn: { title: 'Sign in as the person' },
  hasTracker: { title: 'A phone reports where it is' },
  trackerReports: { title: 'The phone reports a new place' },
  addTrackedPerson: { title: 'Add a person tracked by a phone' },
  personListed: { title: 'Find the person in People' },
  personIs: { title: "Check the person's presence" },
  stillTracked: { title: "Check the person's devices" },
  givePicture: { title: 'Give the person a picture' },
  pictureShown: { title: "Look for the person's picture" },
};

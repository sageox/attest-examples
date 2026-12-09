import type { VerbContext } from '@sageox/attest';

import { attachFile, capture, goto, observe, press, read, target, until, waitFor } from './home.js';
import { verbs as integrationsVerbs } from './integrations.js';
import { entityIdOf, markIconButton, markOne, pickOption } from './more-info.js';

// Media (/media-browser, src/panels/media-browser and
// components/media-player in home-assistant/frontend). "My media" is the
// local media folder; its Manage button opens Media management, where Add
// media uploads files from the computer and checked files can be deleted.
// The bar at the bottom plays what is chosen, in the web browser or on the
// player picked from its "Web browser" button.
//
// Files come from tests/bdd/acceptance/fixtures/ (synthetic tones). An
// upload keeps the file's own name, and a second upload of the same name
// overwrites it, so each scenario removes the file it uploaded at the end,
// and an upload step first removes a copy an interrupted run left behind:
// "listed" then always means this run's upload.

const PANEL = 'ha-panel-media-browser';
const MANAGE = 'dialog-media-manage';

// --- A network speaker ----------------------------------------------------
//
// No demo player can both browse media and play it, so the speaker is the
// suite's DLNA renderer (ha/compose.yaml dlna-renderer, "Living room
// speaker"), added as Home Assistant found it on the network (Settings >
// Devices & services > Discovered), the way a person adds a network speaker.

/** Home Assistant's media player of that name, from REST: set up and reachable. */
async function speakerState(ctx: VerbContext, name: string, timeoutMs: number): Promise<{ ready: boolean; state: string | null }> {
  const seen = await observe<{ state: string | null }>(
    ctx,
    '/api/states',
    `(states) => {
      const s = states.find((x) => x.entity_id.startsWith('media_player.') && x.attributes.friendly_name === ${JSON.stringify(name)});
      return { done: !!s && s.state !== 'unavailable', state: s ? s.state : null };
    }`,
    `Is "${name}" set up?`,
    timeoutMs,
  );
  return { ready: seen.satisfied, state: seen.data?.state ?? null };
}

/** The file name a fixture uploads as: "Morning chime" is morning-chime.wav. */
function fileFor(title: string): string {
  return `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.wav`;
}

async function openMyMedia(ctx: VerbContext): Promise<void> {
  await goto(ctx, '/media-browser', 'Open Media');
  await press(ctx, target('ha-card', { text: 'My media', within: PANEL }), 'Open My media', 20_000);
  await waitFor(ctx, target('ha-media-manage-button', { within: PANEL }), 'Wait for My media');
}

/** Media management's own list of files (checkbox rows, by file name). */
async function managedFiles(ctx: VerbContext): Promise<string[]> {
  const { files } = await read<{ files: string[] }>(
    ctx,
    `(ha) => ({ files: ha.deepAll('ha-check-list-item', ha.deepAll('${MANAGE}').pop() || document).filter(ha.visible).map((i) => (i.innerText || '').trim()) })`,
    'Read what My media holds',
  );
  return files;
}

async function openManage(ctx: VerbContext): Promise<void> {
  await press(ctx, target('ha-button', { text: 'Manage', within: 'ha-media-manage-button' }), 'Press Manage', 15_000);
  await waitFor(ctx, target('ha-button', { text: 'Add media', within: MANAGE }), 'Wait for Media management');
}

async function closeManage(ctx: VerbContext): Promise<void> {
  await press(ctx, target(await markIconButton(ctx, 'Close', MANAGE)), 'Close Media management');
  await until(ctx, `(ha) => ({ done: !ha.deepAll('${MANAGE}').some((d) => ha.deepAll('ha-button', d).some(ha.visible)) })`, 'Wait for Media management to close', 10_000);
}

/** In open Media management: tick the file, Delete 1, confirm. */
async function deleteInManage(ctx: VerbContext, file: string): Promise<boolean> {
  const row = await markOne(
    ctx,
    `(ha) => ha.deepAll('ha-check-list-item', ha.deepAll('${MANAGE}').pop() || document).filter(ha.visible).filter((i) => (i.innerText || '').trim() === ${JSON.stringify(file)})`,
    `Find ${file}`,
  );
  await press(ctx, target(row), `Tick ${file}`);
  await press(ctx, target('ha-button', { text: 'Delete 1', within: MANAGE }), 'Press Delete 1');
  await press(ctx, target('ha-button', { text: 'OK', within: 'dialog-box' }), 'Confirm with OK');
  const gone = await until(
    ctx,
    `(ha) => ({ done: !ha.deepAll('ha-check-list-item', ha.deepAll('${MANAGE}').pop() || document).some((i) => ha.visible(i) && (i.innerText || '').trim() === ${JSON.stringify(file)}) })`,
    `Wait for ${file} to be gone`,
    15_000,
  );
  return gone.satisfied;
}

/** What My media shows now, by the titles of its items. */
async function folderTitles(ctx: VerbContext): Promise<string[]> {
  const { titles } = await read<{ titles: string[] }>(
    ctx,
    `(ha) => {
      const browse = ha.deepAll('ha-media-player-browse', ha.deepAll('${PANEL}')[0] || document)[0];
      const titles = browse ? ha.deepAll('.child .title, ha-list-item .title, .child', browse).filter(ha.visible).map((t) => (t.innerText || '').trim().split('\\n').pop()) : [];
      return { titles: [...new Set(titles.filter(Boolean))] };
    }`,
    'Read My media',
  );
  return titles;
}

/** The bar at the bottom: what it says is playing, and whether it offers Pause (it is playing). */
const BAR = `
  const bar = ha.deepAll('ha-bar-media-player').find(ha.visible);
  const marquee = bar ? ha.deepAll('hui-marquee', bar)[0] : null;
  const title = marquee ? String(marquee.text || (marquee.innerText || '')).trim() : '';
  const pause = bar ? ha.deepAll('button[aria-label="Pause"]', bar).some(ha.visible) : false;
  const player = bar ? ha.deepAll('ha-media-player-picker ha-button, ha-button[slot="field"]', bar).map((b) => (b.innerText || '').trim()).filter(Boolean)[0] || '' : '';
`;

export const verbs = {
  // Media > My media > Manage > Add media, answering the computer's file
  // chooser with the fixture. A copy an earlier run left is removed first.
  async upload(ctx: VerbContext, body?: { title?: string }): Promise<{ file: string; leftoverRemoved: boolean; listed: boolean }> {
    if (!body?.title) throw new Error('upload needs the file title');
    const file = fileFor(body.title);
    await openMyMedia(ctx);
    await openManage(ctx);
    let leftoverRemoved = false;
    if ((await managedFiles(ctx)).includes(file)) leftoverRemoved = await deleteInManage(ctx, file);
    await attachFile(ctx, target('ha-button', { text: 'Add media', within: MANAGE }), file, `Add ${file} from the computer`);
    const listed = await until(
      ctx,
      `(ha) => ({ done: ha.deepAll('ha-check-list-item', ha.deepAll('${MANAGE}').pop() || document).some((i) => ha.visible(i) && (i.innerText || '').trim() === ${JSON.stringify(file)}) })`,
      `Wait for ${file} to be uploaded`,
      20_000,
    );
    await closeManage(ctx);
    return { file, leftoverRemoved, listed: listed.satisfied };
  },

  async open(ctx: VerbContext): Promise<{ opened: boolean }> {
    await goto(ctx, '/media-browser', 'Open Media');
    await waitFor(ctx, target('ha-card', { text: 'My media', within: PANEL }), 'Wait for Media', 20_000);
    return { opened: true };
  },

  // My media lists the file: opened afresh, or (`inPlace`) as the page on
  // screen shows it, to follow a reload.
  async inFolder(ctx: VerbContext, body?: { title?: string; inPlace?: string }): Promise<{ file: string; titles: string[]; listed: boolean }> {
    if (!body?.title) throw new Error('inFolder needs the file title');
    const file = fileFor(body.title);
    if (body.inPlace !== 'yes') await openMyMedia(ctx);
    const seen = await until(
      ctx,
      `(ha) => {
        const browse = ha.deepAll('ha-media-player-browse', ha.deepAll('${PANEL}')[0] || document)[0];
        return { done: !!browse && ha.deepAll('.title', browse).some((t) => ha.visible(t) && (t.innerText || '').trim() === ${JSON.stringify(file)}) };
      }`,
      `Look for ${file} in My media`,
      15_000,
    );
    await capture(ctx, `${file} in My media`);
    return { file, titles: await folderTitles(ctx), listed: seen.satisfied };
  },

  // With "Web browser" as the player, press the file in My media: the bar
  // plays it in this browser.
  async playInBrowser(ctx: VerbContext, body?: { title?: string }): Promise<{ file: string; pressed: boolean }> {
    if (!body?.title) throw new Error('playInBrowser needs the file title');
    const file = fileFor(body.title);
    await openMyMedia(ctx);
    const { player } = await read<{ player: string }>(ctx, `(ha) => { ${BAR} return { player }; }`, 'Which player is chosen?');
    if (player !== 'Web browser') throw new Error(`The bar plays on "${player}", not this web browser`);
    await press(ctx, await itemCard(ctx, file), `Play ${file}`);
    return { file, pressed: true };
  },

  async playingInBrowser(ctx: VerbContext, body?: { title?: string }): Promise<{ file: string; title: string; playing: boolean; shown: boolean }> {
    if (!body?.title) throw new Error('playingInBrowser needs the file title');
    const file = fileFor(body.title);
    const settled = await until<{ title: string; pause: boolean }>(
      ctx,
      `(ha) => { ${BAR} return { done: title.includes(${JSON.stringify(file)}) && pause, title, pause }; }`,
      `Wait for the bar to play ${file}`,
      15_000,
    );
    await capture(ctx, `${file} playing in the browser`);
    return { file, title: settled.data?.title ?? '', playing: settled.data?.pause === true, shown: (settled.data?.title ?? '').includes(file) };
  },

  // The speaker on the network, added unless Home Assistant has it already:
  // Settings > Devices & services lists it under Discovered, and Add sets it
  // up (the integration's own "Add integration" list offers it too, but then
  // refuses it while that discovery is pending: "already being configured").
  async setUpSpeaker(ctx: VerbContext, body?: { speaker?: string }): Promise<{ speaker: string; added: boolean; ready: boolean }> {
    if (!body?.speaker) throw new Error('setUpSpeaker needs the speaker name');
    const name = body.speaker;
    if ((await speakerState(ctx, name, 1_000)).ready) return { speaker: name, added: false, ready: true };
    const opened = await integrationsVerbs.openDiscovered(ctx, { integration: name });
    if (!opened.opened) throw new Error(`the setup of the discovered "${name}" did not open`);
    const done = await integrationsVerbs.completeDiscovered(ctx, { integration: name });
    const now = await speakerState(ctx, name, 30_000);
    return { speaker: name, added: done.created, ready: now.ready };
  },

  // Pick the speaker from the bar's player button. Choosing a player shows
  // the media it can browse from the top again, so open My media after that,
  // then press the file.
  async playFromMyMediaOnSpeaker(ctx: VerbContext, body?: { title?: string; speaker?: string }): Promise<{ file: string; speaker: string; chosen: boolean }> {
    if (!body?.title || !body.speaker) throw new Error('playFromMyMediaOnSpeaker needs the file title and the speaker');
    const file = fileFor(body.title);
    const button = await markOne(ctx, `(ha) => ha.deepAll('ha-button[slot="field"]', ha.deepAll('ha-bar-media-player').find(ha.visible) || document).filter(ha.visible)`, 'Find the player button');
    await press(ctx, target(button), 'Open the player list');
    await pickOption(ctx, body.speaker);
    const chosen = await until(ctx, `(ha) => { ${BAR} return { done: player === ${JSON.stringify(body.speaker)} }; }`, `Wait for ${body.speaker} to be the player`, 10_000);
    await press(ctx, target('ha-card', { text: 'My media', within: PANEL }), 'Open My media', 20_000);
    await press(ctx, await itemCard(ctx, file), `Play ${file} on ${body.speaker}`);
    return { file, speaker: body.speaker, chosen: chosen.satisfied };
  },

  // Pick the speaker from the bar's player button, then press the file again.
  async playOnSpeaker(ctx: VerbContext, body?: { title?: string; speaker?: string }): Promise<{ file: string; speaker: string; chosen: boolean }> {
    if (!body?.title || !body.speaker) throw new Error('playOnSpeaker needs the file title and the speaker');
    const file = fileFor(body.title);
    const button = await markOne(ctx, `(ha) => ha.deepAll('ha-button[slot="field"]', ha.deepAll('ha-bar-media-player').find(ha.visible) || document).filter(ha.visible)`, 'Find the player button');
    await press(ctx, target(button), 'Open the player list');
    await pickOption(ctx, body.speaker);
    const chosen = await until(ctx, `(ha) => { ${BAR} return { done: player === ${JSON.stringify(body.speaker)} }; }`, `Wait for ${body.speaker} to be the player`, 10_000);
    await press(ctx, await itemCard(ctx, file), `Play ${file} on ${body.speaker}`);
    return { file, speaker: body.speaker, chosen: chosen.satisfied };
  },

  // Home Assistant reports the speaker playing the file (its media id names it).
  async speakerPlaying(ctx: VerbContext, body?: { speaker?: string; title?: string }): Promise<{ speaker: string; state: string; media: string; playingIt: boolean }> {
    if (!body?.speaker || !body.title) throw new Error('speakerPlaying needs the speaker and the file title');
    const file = fileFor(body.title);
    const id = await entityIdOf(ctx, body.speaker);
    const seen = await observe<{ state: string; media: string }>(
      ctx,
      '/api/states',
      `(states) => {
        const s = states.find((x) => x.entity_id === ${JSON.stringify(id)});
        const media = s ? String(s.attributes.media_content_id || '') : '';
        return { done: !!s && s.state === 'playing' && decodeURIComponent(media).includes(${JSON.stringify(file)}), state: s ? s.state : '', media };
      }`,
      `Read ${body.speaker} in Home Assistant`,
    );
    return { speaker: body.speaker, state: seen.data?.state ?? '', media: seen.data?.media ?? '', playingIt: seen.satisfied };
  },

  // Put My media back: delete the file this scenario uploaded.
  async remove(ctx: VerbContext, body?: { title?: string }): Promise<{ file: string; removed: boolean }> {
    if (!body?.title) throw new Error('remove needs the file title');
    const file = fileFor(body.title);
    await openMyMedia(ctx);
    await openManage(ctx);
    const removed = (await managedFiles(ctx)).includes(file) ? await deleteInManage(ctx, file) : false;
    await closeManage(ctx);
    return { file, removed };
  },
};

/** The file's tile in My media (its title line belongs to one item). */
async function itemCard(ctx: VerbContext, file: string) {
  await waitFor(ctx, target('.title', { text: file, within: 'ha-media-player-browse' }), `Wait for ${file}`, 15_000);
  return target(
    await markOne(
      ctx,
      `(ha) => ha.deepAll('.child, ha-list-item', ha.deepAll('ha-media-player-browse', ha.deepAll('${PANEL}')[0] || document)[0] || document)
        .filter(ha.visible).filter((c) => ha.deepAll('.title', c).some((t) => (t.innerText || '').trim() === ${JSON.stringify(file)})).slice(0, 1)
        .map((c) => ha.deepAll('ha-card', c)[0] || c)`,
      `Find ${file}`,
    ),
  );
}

export const verbsMeta = {
  upload: { title: 'Upload a file to My media' },
  open: { title: 'Open Media' },
  inFolder: { title: 'Look for the file in My media' },
  playInBrowser: { title: 'Play it in the web browser' },
  playingInBrowser: { title: 'Read what the bar plays' },
  playOnSpeaker: { title: 'Play it on a speaker' },
  setUpSpeaker: { title: 'Add the network speaker' },
  playFromMyMediaOnSpeaker: { title: 'Play a file from My media on a speaker' },
  speakerPlaying: { title: 'Read the speaker in Home Assistant' },
  remove: { title: 'Delete the uploaded file' },
};

import type { VerbContext } from '@sageox/attest';

import { capture, press, target, until, waitFor } from './home.js';
import { appears, markOne, runTag } from './login.js';
import { performActionYaml } from './tools.js';

// The sidebar's Notifications drawer: the persistent notifications Home
// Assistant leaves for the household.

const DRAWER = 'notification-drawer';
const ITEM = 'persistent-notification-item';

function remembered(ctx: VerbContext, key: string, what: string): string {
  const value = ctx.state.get(key);
  if (typeof value !== 'string') throw new Error(`No ${what} recorded yet: an earlier step must raise it`);
  return value;
}

/** The title this scenario gave the notification it raised (it carries a per-run tag). */
function titleFor(ctx: VerbContext, title: string): string {
  return remembered(ctx, `notification:${title}`, `notification titled "${title}"`);
}

/** Every notification title the open drawer shows. Page-side source for `until`. */
function drawerTitles(expectation: string): string {
  return `(ha) => {
    const drawer = ha.deepAll('${DRAWER}')[0];
    const items = drawer ? ha.deepAll('${ITEM}', drawer).filter(ha.visible) : [];
    const titles = items.map((item) => ha.deepAll('[slot="header"]', item).map(ha.text).join(' ').trim());
    const open = !!drawer && ha.deepAll('.notifications', drawer).some(ha.visible);
    return { open, titles, done: open && (${expectation}) };
  }`;
}

async function openDrawer(ctx: VerbContext): Promise<boolean> {
  const button = target('#sidebar-notifications', { within: 'ha-sidebar' });
  await waitFor(ctx, button, 'Wait for Notifications in the sidebar', 20_000);
  await press(ctx, button, 'Open Notifications');
  return appears(ctx, target('.notifications', { within: DRAWER }), 'Wait for the notifications', 10_000);
}

/**
 * Tag the notification this scenario raised, once the open drawer shows it:
 * a notification raised a moment ago reaches the drawer over the websocket,
 * and the drawer may still be sliding in.
 */
async function markNotification(ctx: VerbContext, tagged: string): Promise<string> {
  await until(ctx, drawerTitles(`titles.includes(${JSON.stringify(tagged)})`), `Wait for "${tagged}" in the drawer`, 10_000);
  const mark = `notification-${runTag()}`;
  const count = await markOne(ctx, ITEM, tagged, mark);
  if (count !== 1) throw new Error(`Expected one notification titled "${tagged}", found ${count}`);
  return mark;
}

export const verbs = {
  // persistent_notification.create from Tools > Actions: how something
  // (an integration, an automation) leaves the household a message.
  async raise(ctx: VerbContext, body?: { title?: string; link?: string; linkText?: string }): Promise<{ raised: boolean; error: string | null }> {
    const title = body?.title;
    if (!title) throw new Error('raise needs the notification title');
    const tagged = `${title} ${runTag()}`;
    const message = body?.link
      ? `Take a look in [${body.linkText ?? body.link}](${body.link}).`
      : 'Raised for this scenario.';
    const outcome = await performActionYaml(
      ctx,
      ['action: persistent_notification.create', 'data:', `  title: "${tagged}"`, `  message: "${message}"`, ''].join('\n'),
      `Raise the notification "${tagged}"`,
    );
    ctx.state.set(`notification:${title}`, tagged);
    return { raised: outcome.ran, error: outcome.error };
  },

  async open(ctx: VerbContext): Promise<{ open: boolean }> {
    return { open: await openDrawer(ctx) };
  },

  // Reads the drawer as it is; opens it first only if it is closed (after a
  // reload, say). `listed: false` is waited for, so a dismissal has time to land.
  async listed(ctx: VerbContext, body?: { title?: string; expect?: string }) {
    const title = body?.title;
    if (!title) throw new Error('listed needs the notification title');
    const tagged = titleFor(ctx, title);
    const wantListed = body?.expect !== 'absent';
    const isOpen = await until<{ open: boolean }>(ctx, drawerTitles('true'), 'Is the drawer open?', 1_000);
    if (!isOpen.data?.open) await openDrawer(ctx);
    const expectation = wantListed ? `titles.includes(${JSON.stringify(tagged)})` : `!titles.includes(${JSON.stringify(tagged)})`;
    const watch = await until<{ open: boolean; titles: string[] }>(ctx, drawerTitles(expectation), `Look for "${tagged}"`, 10_000);
    await capture(ctx, 'The notifications');
    return { open: watch.data?.open === true, listed: (watch.data?.titles ?? []).includes(tagged), title: tagged };
  },

  async dismiss(ctx: VerbContext, body?: { title?: string }): Promise<{ dismissed: boolean }> {
    const title = body?.title;
    if (!title) throw new Error('dismiss needs the notification title');
    const tagged = titleFor(ctx, title);
    const mark = await markNotification(ctx, tagged);
    await press(ctx, target('ha-button', { text: 'Dismiss', within: `[data-bdd-mark="${mark}"]` }), `Dismiss "${tagged}"`);
    return { dismissed: true };
  },

  async followLink(ctx: VerbContext, body?: { title?: string }): Promise<{ followed: boolean }> {
    const title = body?.title;
    if (!title) throw new Error('followLink needs the notification title');
    const tagged = titleFor(ctx, title);
    const mark = await markNotification(ctx, tagged);
    await press(ctx, target('a', { within: `[data-bdd-mark="${mark}"]` }), `Follow the link in "${tagged}"`);
    return { followed: true };
  },
};

export const verbsMeta = {
  raise: { title: 'Raise a notification (Tools > Actions)' },
  open: { title: 'Open the notifications' },
  listed: { title: 'Look for a notification' },
  dismiss: { title: 'Dismiss a notification' },
  followLink: { title: 'Follow the link in a notification' },
};

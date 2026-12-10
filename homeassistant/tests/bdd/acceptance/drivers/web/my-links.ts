import type { VerbContext } from '@sageox/attest';

import { capture, goto, target, until, waitFor } from './home.js';

// My Home Assistant links (my.home-assistant.io/redirect/<page>) send a reader
// to /_my_redirect/<page> on their own Home Assistant, which forwards to the
// right screen or says why it cannot.

// Pages a step may name, by the redirect id HA's my-links table uses.
const MY_PAGES: Readonly<Record<string, string>> = {
  Backups: 'backup',
};

// A redirect HA knows but this install cannot serve: the app (add-on) store
// needs the Home Assistant OS installation method, and these instances are
// Home Assistant Container.
const UNSUPPORTED_REDIRECT = 'supervisor_addons';

const ERROR_SCREEN = 'hass-error-screen';

export const verbs = {
  async follow(ctx: VerbContext, body?: { page?: string }) {
    const page = body?.page ?? '';
    const id = MY_PAGES[page];
    if (!id) throw new Error(`No My link known for "${page}"; known: ${Object.keys(MY_PAGES).join(', ')}`);
    await goto(ctx, `/_my_redirect/${id}`, `Follow the My link to ${page}`);
    const left = await until<{ path: string }>(
      ctx,
      `() => ({ done: !location.pathname.startsWith('/_my_redirect'), path: location.pathname })`,
      'Wait for the My link to forward',
      15_000,
    );
    return { page, forwarded: left.satisfied, path: left.data?.path ?? null };
  },

  async followUnsupported(ctx: VerbContext) {
    await goto(ctx, `/_my_redirect/${UNSUPPORTED_REDIRECT}`, 'Follow a My link to the app store');
    await waitFor(ctx, target('ha-alert', { within: ERROR_SCREEN }), 'Wait for Home Assistant to answer the link', 15_000);
    return { followed: true };
  },

  // What the screen says, and whether it leaves a way on: a message, a link
  // to the documentation, and a Back button.
  async unsupportedShown(ctx: VerbContext) {
    const seen = await until<{ message: string; back: boolean; helpLink: boolean; path: string }>(
      ctx,
      `(ha) => {
        const screen = ha.deepAll('${ERROR_SCREEN}').find(ha.visible);
        const alert = screen ? ha.deepAll('ha-alert', screen).find(ha.visible) : undefined;
        const message = alert ? ha.text(alert) : '';
        const back = !!screen && ha.deepAll('ha-button', screen).some((b) => ha.visible(b) && ha.text(b) === 'Back');
        const helpLink = !!alert && ha.deepAll('a', alert).some((a) => ha.visible(a) && /^https:\\/\\//.test(a.href));
        return { done: message !== '', message, back, helpLink, path: location.pathname };
      }`,
      'Read what Home Assistant says about the link',
      10_000,
    );
    await capture(ctx, 'The answer to the unsupported link');
    const message = seen.data?.message ?? '';
    return {
      message,
      toldUnsupported: /not supported/i.test(message),
      wayOn: seen.data?.back === true && seen.data?.helpLink === true,
      blank: message === '',
    };
  },
};

export const verbsMeta = {
  follow: { title: 'Follow a My Home Assistant link' },
  followUnsupported: { title: 'Follow a My link this install cannot serve' },
  unsupportedShown: { title: 'Read the unsupported-link screen' },
};

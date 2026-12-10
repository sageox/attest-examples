import type { JsonObject, VerbContext } from '@sageox/attest';

import { capture, goto, observe, read, target, until, waitFor } from './home.js';

// Settings > About: which Home Assistant is running and where to go for help.
// The help links are list rows; the Home Assistant logo at the top links to
// the documentation (HA's own code builds it with documentationUrl).

const ABOUT_PAGE = 'ha-config-info';

interface AboutLinks extends JsonObject {
  documentation: string | null;
  help: string | null;
  bugReports: string | null;
  opensNewTab: boolean;
}

interface AboutPage extends AboutLinks {
  versions: { label: string; value: string }[];
}

/** Page-side: the About page's version rows and its outgoing links. */
const ABOUT = `(ha) => {
  const page = ha.deepAll('${ABOUT_PAGE}')[0];
  const root = page && page.shadowRoot;
  const versions = root ? [...root.querySelectorAll('ul.versions li')].map((li) => ({
    label: (li.querySelector('.version-label') || {}).innerText || '',
    value: (li.querySelector('.version') || {}).innerText || '',
  })) : [];
  const logo = root ? root.querySelector('ha-card.header a') : null;
  const rows = page ? ha.deepAll('ha-list-item-button', page) : [];
  const href = (name) => {
    const row = rows.find((r) => ha.text(r) === name);
    const a = row && row.shadowRoot ? row.shadowRoot.querySelector('a') : null;
    return a ? a.href : null;
  };
  return {
    versions,
    documentation: logo ? logo.href : null,
    help: href('Help'),
    bugReports: href('Bug reports'),
    opensNewTab: !!logo && logo.target === '_blank',
  };
}`;

async function about(ctx: VerbContext) {
  return read<AboutPage>(ctx, ABOUT, 'Read About');
}

export const verbs = {
  async open(ctx: VerbContext) {
    await goto(ctx, '/config/info', 'Open Settings > About');
    await waitFor(ctx, target('span.version-label', { text: 'Core', within: ABOUT_PAGE }), 'Wait for About');
    return { opened: true };
  },

  // The Core version About shows, against the version Home Assistant itself
  // reports over its API: About must name the release that is running.
  async version(ctx: VerbContext) {
    const page = await about(ctx);
    const shown = page.versions.find((row) => row.label === 'Core')?.value ?? '';
    const running = await observe<{ version: string }>(ctx, '/api/config', '(c) => ({ done: true, version: c.version })', 'Read the running version');
    await capture(ctx, 'The version About shows');
    return { shown, running: running.data?.version ?? null, matches: shown !== '' && shown === running.data?.version };
  },

  async links(ctx: VerbContext) {
    const page = await about(ctx);
    await capture(ctx, "About's links");
    return {
      documentation: page.documentation,
      toDocumentation: !!page.documentation && new URL(page.documentation).hostname === 'www.home-assistant.io',
      toForum: page.help === 'https://www.home-assistant.io/community',
      toIssueTracker: page.bugReports === 'https://www.home-assistant.io/issues',
      opensNewTab: page.opensNewTab,
    };
  },

  // The link opens a new browser tab, which this session's page cannot follow
  // into; opening the link's own address here is the same destination.
  async followDocumentation(ctx: VerbContext) {
    const { documentation } = await about(ctx);
    if (!documentation) throw new Error('About shows no documentation link');
    ctx.state.set('aboutDocumentation', documentation);
    await goto(ctx, documentation, 'Follow the documentation link');
    return { followed: documentation };
  },

  async onDocumentation(ctx: VerbContext) {
    const followed = ctx.state.get('aboutDocumentation');
    const seen = await until<{ host: string; title: string }>(
      ctx,
      `() => ({ done: location.hostname === 'www.home-assistant.io' && document.title !== '', host: location.hostname, title: document.title })`,
      'Wait for the documentation to load',
      20_000,
    );
    await capture(ctx, 'Where the documentation link led');
    return {
      followed: typeof followed === 'string' ? followed : null,
      host: seen.data?.host ?? '',
      title: seen.data?.title ?? '',
      onDocumentation: seen.satisfied && /Home Assistant/.test(seen.data?.title ?? ''),
    };
  },
};

export const verbsMeta = {
  open: { title: 'Open About' },
  version: { title: 'Read the running version' },
  links: { title: "Read About's help links" },
  followDocumentation: { title: 'Follow the documentation link' },
  onDocumentation: { title: 'Check the documentation opened' },
};

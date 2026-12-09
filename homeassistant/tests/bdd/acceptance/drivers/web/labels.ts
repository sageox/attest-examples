import type { VerbContext } from '@sageox/attest';

import { capture, goto, press, read, target, type, until, waitFor } from './home.js';
import {
  TEXT,
  TEXT_INPUT,
  awayAndBack,
  createAutomationFromYaml,
  dialogClosed,
  entityIdFor,
  filterValue,
  performAction,
  pickFromOpenPicker,
  present,
  remembered,
  required,
  slugify,
  tableRows,
  tickFilter,
  unique,
} from './settings.js';

// Settings > Areas, labels & zones > Labels. Every label a scenario makes
// carries a per-run tag, so concurrent scenarios that label the same demo
// entities never see each other's labels as their own.

export interface LabelRecord {
  [key: string]: string;
  name: string;
  /** HA derives a label's id from the name it was created with; renames keep it. */
  id: string;
}

function labelKey(stepName: string): string {
  return `label:${stepName}`;
}

export function labelNamed(ctx: VerbContext, stepName: string): LabelRecord {
  const record = ctx.state.get(labelKey(stepName)) as LabelRecord | undefined;
  if (!record || typeof record !== 'object') throw new Error(`no label "${stepName}": an earlier step must create it`);
  return record;
}

function rememberLabel(ctx: VerbContext, stepName: string, record: LabelRecord): void {
  ctx.state.set(labelKey(stepName), record);
}

/** Capitalized the way the color picker lists it: "orange" -> "Orange". */
function colorOption(color: string): string {
  return color.charAt(0).toUpperCase() + color.slice(1).toLowerCase();
}

/** Settings > Labels > Create label: name and, optionally, a color. */
export async function createLabel(ctx: VerbContext, stepName: string, color: string | null): Promise<LabelRecord & { created: string }> {
  const name = unique(stepName);
  const record: LabelRecord = { name, id: slugify(name) };
  rememberLabel(ctx, stepName, record);
  await goto(ctx, '/config/labels', 'Open Labels');
  await press(ctx, target('ha-button', { text: 'Create label', within: 'ha-config-labels' }), 'Press Create label');
  const field = target(TEXT_INPUT, { within: 'dialog-label-detail' });
  await waitFor(ctx, field, 'Wait for the label form');
  await type(ctx, field, name, 'Name the label');
  if (color) await chooseColor(ctx, color);
  await press(ctx, target('ha-button[slot="primaryAction"]', { text: 'Create', within: 'dialog-label-detail' }), 'Press Create');
  const created = await present(ctx, target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-labels' }), 'Find the label', 10_000);
  await dialogClosed(ctx, 'dialog-label-detail');
  return { ...record, created: String(created) };
}

async function chooseColor(ctx: VerbContext, color: string): Promise<void> {
  await press(ctx, target('ha-combo-box-item', { textIncludes: 'Color', within: 'dialog-label-detail' }), 'Open the color picker');
  if (!(await pickFromOpenPicker(ctx, colorOption(color), 'color'))) throw new Error(`could not pick the color ${color}`);
}

/** Open a label's details from a freshly loaded Labels list. */
async function openLabel(ctx: VerbContext, name: string): Promise<void> {
  await goto(ctx, '/config/labels', 'Open Labels');
  const row = target('.mdc-data-table__row', { textIncludes: name, within: 'ha-config-labels' });
  await waitFor(ctx, row, `Find ${name}`, 15_000);
  await press(ctx, row, `Open ${name}`);
  await waitFor(ctx, target(TEXT_INPUT, { within: 'dialog-label-detail' }), `Wait for ${name}'s details`);
}

/** Put a label on an entity from the entity's own settings. */
export async function labelEntity(ctx: VerbContext, entityName: string, labelName: string): Promise<boolean> {
  const entityId = await entityIdFor(ctx, entityName);
  await goto(ctx, `/config/entities?more-info-entity-id=${entityId}&more-info-view=settings`, `Open the settings of ${entityName}`);
  const add = target('ha-button', { text: 'Add label', within: 'entity-registry-settings-editor' });
  await waitFor(ctx, add, 'Wait for the labels');
  await press(ctx, add, 'Press Add label');
  if (!(await pickFromOpenPicker(ctx, labelName, 'label'))) throw new Error(`could not pick the label ${labelName}`);
  await waitFor(ctx, target('*', { text: labelName, within: 'ha-labels-picker' }), 'Wait for the label to be added');
  await press(ctx, target('ha-button', { text: 'Update', within: 'entity-registry-settings' }), 'Press Update');
  await dialogClosed(ctx, 'ha-more-info-dialog');
  // Update saves and closes; reopening proves it was saved.
  return (await labelsOn(ctx, entityName)).includes(labelName);
}

/** The labels an entity carries, read from its settings after a fresh load. */
export async function labelsOn(ctx: VerbContext, entityName: string): Promise<string[]> {
  const entityId = await entityIdFor(ctx, entityName);
  await goto(ctx, `/config/entities?more-info-entity-id=${entityId}&more-info-view=settings`, `Open the settings of ${entityName}`);
  await waitFor(ctx, target('ha-button', { text: 'Add label', within: 'entity-registry-settings-editor' }), 'Wait for the labels');
  const { labels } = await read<{ labels: string[] }>(
    ctx,
    `(ha) => {
      const picker = ha.deepAll('ha-labels-picker')[0];
      const chips = picker ? ha.deepAll('ha-input-chip, ha-label, ha-assist-chip', picker).filter(ha.visible) : [];
      return { labels: [...new Set(chips.map((c) => (${TEXT})(c)).filter((t) => t && t !== 'Add label'))] };
    }`,
    `Read the labels on ${entityName}`,
  );
  await capture(ctx, `Labels on ${entityName}`);
  return labels;
}

/** A label's row in a freshly loaded Labels list: listed, and its color swatch. */
async function labelRow(ctx: VerbContext, name: string): Promise<{ listed: boolean; color: string }> {
  await goto(ctx, '/config/labels', 'Open Labels');
  await waitFor(ctx, target('ha-button', { text: 'Create label', within: 'ha-config-labels' }), 'Wait for Labels');
  const seen = await until<{ done: boolean; listed: boolean; color: string }>(
    ctx,
    `(ha) => {
      const page = ha.deepAll('ha-config-labels')[0];
      const table = page ? ha.deepAll('ha-data-table', page)[0] : undefined;
      const row = page ? ha.deepAll('.mdc-data-table__row', page).find((r) => ha.visible(r) && ha.text(r).includes(${JSON.stringify(name)})) : undefined;
      const swatch = row ? row.querySelector('div[style*="background-color"]') : null;
      const color = swatch ? swatch.style.backgroundColor : '';
      return { done: !!table && ha.visible(table) && (!!row || ha.deepAll('.mdc-data-table__row', page).some(ha.visible) || /any labels/.test((${TEXT})(page))), listed: !!row, color };
    }`,
    `Read ${name} in Labels`,
    10_000,
  );
  await capture(ctx, 'Labels');
  return { listed: seen.data?.listed === true, color: seen.data?.color ?? '' };
}

export const verbs = {
  async createLabel(ctx: VerbContext, body?: { name?: string; color?: string }): Promise<{ created: boolean }> {
    const record = await createLabel(ctx, required(body?.name, 'label name'), body?.color ?? null);
    return { created: record.created === 'true' };
  },

  async labelEntities(ctx: VerbContext, body?: { label?: string; first?: string; second?: string }): Promise<{ labeled: boolean }> {
    const { name } = labelNamed(ctx, required(body?.label, 'label'));
    const first = await labelEntity(ctx, required(body?.first, 'first entity'), name);
    const second = await labelEntity(ctx, required(body?.second, 'second entity'), name);
    return { labeled: first && second };
  },

  async hasLabeledEntities(ctx: VerbContext, body?: { label?: string; first?: string; second?: string }): Promise<{ labeled: boolean }> {
    const stepName = required(body?.label, 'label');
    const { name } = await createLabel(ctx, stepName, null);
    const first = await labelEntity(ctx, required(body?.first, 'first entity'), name);
    const second = await labelEntity(ctx, required(body?.second, 'second entity'), name);
    return { labeled: first && second };
  },

  async labelListed(ctx: VerbContext, body?: { label?: string }): Promise<{ listed: boolean }> {
    const { name } = labelNamed(ctx, required(body?.label, 'label'));
    return { listed: (await labelRow(ctx, name)).listed };
  },

  async labelNotListed(ctx: VerbContext, body?: { label?: string }): Promise<{ absent: boolean }> {
    const { name } = labelNamed(ctx, required(body?.label, 'label'));
    return { absent: !(await labelRow(ctx, name)).listed };
  },

  async labelColor(ctx: VerbContext, body?: { label?: string; color?: string }): Promise<{ listed: boolean; color: string; matches: boolean }> {
    const { name } = labelNamed(ctx, required(body?.label, 'label'));
    const wanted = required(body?.color, 'color').toLowerCase();
    const row = await labelRow(ctx, name);
    // The swatch is painted with HA's named color variable, e.g. var(--blue-color).
    return { ...row, matches: row.color.replace(/\s/g, '') === `var(--${wanted}-color)` };
  },

  async entitiesCarryLabel(ctx: VerbContext, body?: { label?: string; first?: string; second?: string; expect?: string }): Promise<{ first: string[]; second: string[]; matches: boolean }> {
    const { name } = labelNamed(ctx, required(body?.label, 'label'));
    const first = await labelsOn(ctx, required(body?.first, 'first entity'));
    const second = await labelsOn(ctx, required(body?.second, 'second entity'));
    const carry = first.includes(name) && second.includes(name);
    const neither = !first.includes(name) && !second.includes(name);
    return { first, second, matches: body?.expect === 'absent' ? neither : carry };
  },

  async renameLabel(ctx: VerbContext, body?: { old?: string; new?: string }): Promise<{ renamed: boolean }> {
    const oldStep = required(body?.old, 'label');
    const newStep = required(body?.new, 'new label name');
    const record = labelNamed(ctx, oldStep);
    // Keep the per-run tag on the new name, so it stays this scenario's own.
    const name = `${newStep} ${record.name.split(' ').pop()}`;
    await openLabel(ctx, record.name);
    await type(ctx, target(TEXT_INPUT, { within: 'dialog-label-detail' }), name, 'Type the new name');
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-label-detail' }), 'Press Update');
    await dialogClosed(ctx, 'dialog-label-detail');
    rememberLabel(ctx, newStep, { name, id: record.id });
    return { renamed: (await labelRow(ctx, name)).listed };
  },

  async recolorLabel(ctx: VerbContext, body?: { label?: string; color?: string }): Promise<{ saved: boolean }> {
    const { name } = labelNamed(ctx, required(body?.label, 'label'));
    await openLabel(ctx, name);
    await chooseColor(ctx, required(body?.color, 'color'));
    await press(ctx, target('ha-button[slot="primaryAction"]', { within: 'dialog-label-detail' }), 'Press Update');
    const saved = await until(
      ctx,
      `(ha) => ({ done: !ha.deepAll('input', ha.deepAll('dialog-label-detail')[0] ?? document.createElement('div')).some(ha.visible) })`,
      'Wait for the label details to close',
      10_000,
    );
    return { saved: saved.satisfied };
  },

  async deleteLabel(ctx: VerbContext, body?: { label?: string }): Promise<{ confirmed: boolean }> {
    const { name } = labelNamed(ctx, required(body?.label, 'label'));
    await openLabel(ctx, name);
    await press(ctx, target('ha-button', { text: 'Delete', within: 'dialog-label-detail' }), 'Press Delete');
    const confirm = target('ha-button[slot="primaryAction"]', { within: 'dialog-box' });
    const confirmed = await present(ctx, confirm, 'Wait for the delete confirmation', 5_000);
    if (confirmed) await press(ctx, confirm, 'Confirm Delete');
    await dialogClosed(ctx, 'dialog-label-detail');
    return { confirmed };
  },

  // Acting on a label is what Settings > Tools > Actions is for: one action,
  // every entity carrying the label.
  async turnOffLabeled(ctx: VerbContext, body?: { label?: string }): Promise<{ performed: boolean }> {
    const { id } = labelNamed(ctx, required(body?.label, 'label'));
    const { performed } = await performAction(ctx, ['action: homeassistant.turn_off', 'target:', `  label_id: ${id}`, ''].join('\n'), 'Turn off everything with the label');
    return { performed };
  },

  async hasLabel(ctx: VerbContext, body?: { label?: string }): Promise<{ created: boolean }> {
    const record = await createLabel(ctx, required(body?.label, 'label'), null);
    return { created: record.created === 'true' };
  },

  async hasLabeledEntity(ctx: VerbContext, body?: { label?: string; entity?: string }): Promise<{ labeled: boolean }> {
    const { name } = await createLabel(ctx, required(body?.label, 'label'), null);
    return { labeled: await labelEntity(ctx, required(body?.entity, 'entity'), name) };
  },

  // --- Filtering lists by label -------------------------------------------

  // Saved from YAML (it does nothing when run), then labeled from the
  // automation's own entity settings, as a person can from any entity.
  async automationWithLabel(ctx: VerbContext, body?: { name?: string; label?: string }): Promise<{ saved: boolean; labeled: boolean }> {
    const stepName = required(body?.name, 'automation name');
    const { name: label } = labelNamed(ctx, required(body?.label, 'label'));
    const alias = unique(stepName);
    ctx.state.set(`automation:${stepName}`, alias);
    const { saved } = await createAutomationFromYaml(
      ctx,
      [`alias: "${alias}"`, 'triggers: []', 'conditions: []', 'actions:', '  - delay: 0', 'mode: single', ''].join('\n'),
    );
    return { saved, labeled: await labelEntity(ctx, alias, label) };
  },

  async filterEntitiesByLabel(ctx: VerbContext, body?: { label?: string }): Promise<{ filtered: boolean }> {
    const label = labelNamed(ctx, required(body?.label, 'label'));
    await goto(ctx, '/config/entities', 'Open Entities');
    await waitFor(ctx, target('ha-data-table', { within: 'ha-config-entities' }), 'Wait for the entities list', 20_000);
    await tickFilter(ctx, 'ha-filter-labels', 'Labels', 'ha-check-list-item', label.name);
    return { filtered: await labelFilterHolds(ctx, label.id) };
  },

  // An automation is an entity too: its label lists it among the entities.
  async onlyEntities(ctx: VerbContext, body?: { first?: string; second?: string; automation?: string }): Promise<{ names: string[]; only: boolean }> {
    const automation = body?.automation ? [remembered(ctx, `automation:${body.automation}`, 'automation')] : [];
    const want = [required(body?.first, 'first entity'), required(body?.second, 'second entity'), ...automation].sort();
    const seen = await until<{ done: boolean; names: string[] }>(
      ctx,
      `(ha) => { const names = ((${tableRows('ha-config-entities')})(ha) || []).map((r) => r.Entity).sort(); return { done: JSON.stringify(names) === ${JSON.stringify(JSON.stringify(want))}, names }; }`,
      'Read the entities list',
      15_000,
    );
    await capture(ctx, 'The entities list filtered by label');
    return { names: seen.data?.names ?? [], only: seen.satisfied };
  },

  async filterAutomationsByLabel(ctx: VerbContext, body?: { label?: string }): Promise<{ filtered: boolean }> {
    const label = labelNamed(ctx, required(body?.label, 'label'));
    await goto(ctx, '/config/automation/dashboard', 'Open Automations');
    await waitFor(ctx, target('ha-data-table', { within: 'ha-automation-picker' }), 'Wait for the automations list', 20_000);
    await tickFilter(ctx, 'ha-filter-labels', 'Labels', 'ha-check-list-item', label.name);
    return { filtered: await labelFilterHolds(ctx, label.id) };
  },

  async onlyAutomation(ctx: VerbContext, body?: { name?: string }): Promise<{ names: string[]; only: boolean }> {
    const alias = remembered(ctx, `automation:${required(body?.name, 'automation name')}`, 'automation');
    return onlyAutomationListed(ctx, alias);
  },

  async automationsAwayAndBack(ctx: VerbContext): Promise<{ back: boolean }> {
    const back = await awayAndBack(ctx, { href: '/config/scene', landmark: 'ha-scene-dashboard' }, { href: '/config/automation', landmark: 'ha-automation-picker' });
    return { back };
  },

  async automationsStillByLabel(ctx: VerbContext, body?: { label?: string; name?: string }): Promise<{ filtered: boolean; only: boolean }> {
    const label = labelNamed(ctx, required(body?.label, 'label'));
    const alias = remembered(ctx, `automation:${required(body?.name, 'automation name')}`, 'automation');
    const filtered = await labelFilterHolds(ctx, label.id);
    const { only } = await onlyAutomationListed(ctx, alias);
    return { filtered, only };
  },
};

/** The label filter holds exactly this label. */
async function labelFilterHolds(ctx: VerbContext, labelId: string): Promise<boolean> {
  const seen = await until<{ done: boolean }>(
    ctx,
    `(ha) => { const v = ${filterValue('ha-filter-labels')}(ha); return { done: Array.isArray(v) && v.length === 1 && v[0] === ${JSON.stringify(labelId)} }; }`,
    'Wait for the label filter',
    10_000,
  );
  return seen.satisfied;
}

/** The automations list shows this automation and no other. */
async function onlyAutomationListed(ctx: VerbContext, alias: string): Promise<{ names: string[]; only: boolean }> {
  const seen = await until<{ done: boolean; names: string[] }>(
    ctx,
    `(ha) => {
      const names = ((${tableRows('ha-automation-picker')})(ha) || []).map((r) => r.Name);
      return { done: names.length === 1 && names[0].startsWith(${JSON.stringify(alias)}), names };
    }`,
    'Read the automations list',
    15_000,
  );
  await capture(ctx, 'The automations list filtered by label');
  return { names: seen.data?.names ?? [], only: seen.satisfied };
}

export const verbsMeta = {
  createLabel: { title: 'Create a label' },
  labelEntities: { title: 'Label two entities' },
  hasLabeledEntities: { title: 'Label two entities with a new label' },
  labelListed: { title: 'Find the label in Labels' },
  labelNotListed: { title: 'Check the label is gone from Labels' },
  labelColor: { title: "Read the label's color" },
  entitiesCarryLabel: { title: 'Read the labels on two entities' },
  renameLabel: { title: 'Rename the label' },
  recolorLabel: { title: 'Change the label color' },
  deleteLabel: { title: 'Delete the label' },
  turnOffLabeled: { title: 'Turn off everything with the label' },
  hasLabel: { title: 'Create a label' },
  hasLabeledEntity: { title: 'Label an entity with a new label' },
  automationWithLabel: { title: 'Save an automation with a label' },
  filterEntitiesByLabel: { title: 'Filter the entities list by label' },
  onlyEntities: { title: 'Read which entities are listed' },
  filterAutomationsByLabel: { title: 'Filter the automations list by label' },
  onlyAutomation: { title: 'Read which automations are listed' },
  automationsAwayAndBack: { title: 'Leave the automations list and come back' },
  automationsStillByLabel: { title: 'Check the automations list kept its label filter' },
};

#!/usr/bin/env node
// Repository checks: examples.json agrees with the directories on disk, and
// the README table is what `./example list --markdown` prints.
// `node scripts/check.mjs --write` rewrites the README table.
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadMapping, markdownTable, repoRoot, SCRIPTS } from "./example.mjs";

const START = "<!-- examples:start -->";
const END = "<!-- examples:end -->";
const schemaFile = join(dirname(fileURLToPath(import.meta.url)), "..", "examples.schema.json");

/**
 * Validates against the JSON Schema keywords examples.schema.json uses, so the
 * published schema stays the single definition without adding a dependency.
 * Any other keyword is ignored: extend this when the schema grows.
 */
export function validate(value, schema, path = "examples.json") {
  const errors = [];
  if (schema.type === "string") {
    if (typeof value !== "string") return [`${path}: must be a string`];
    if (schema.pattern && !new RegExp(schema.pattern).test(value))
      errors.push(`${path}: "${value}" does not match ${schema.pattern}`);
    return errors;
  }
  if (schema.type === "object") {
    if (value === null || typeof value !== "object" || Array.isArray(value))
      return [`${path}: must be an object`];
    for (const key of schema.required ?? [])
      if (!Object.hasOwn(value, key)) errors.push(`${path}: missing "${key}"`);
    for (const [key, child] of Object.entries(value)) {
      const childPath = `${path}.${key}`;
      if (schema.propertyNames?.pattern && !new RegExp(schema.propertyNames.pattern).test(key))
        errors.push(`${childPath}: name does not match ${schema.propertyNames.pattern}`);
      // hasOwn, so a key such as "constructor" cannot pick up an inherited value.
      const childSchema = Object.hasOwn(schema.properties ?? {}, key)
        ? schema.properties[key]
        : schema.additionalProperties;
      if (childSchema === false) errors.push(`${childPath}: unknown key`);
      else if (childSchema && childSchema !== true)
        errors.push(...validate(child, childSchema, childPath));
    }
  }
  return errors;
}

export function checkMapping(root) {
  const mapping = loadMapping(root);
  const errors = validate(mapping, JSON.parse(readFileSync(schemaFile, "utf8")));
  for (const name of Object.keys(mapping)) {
    const packageFile = join(root, name, "package.json");
    if (!existsSync(packageFile)) {
      errors.push(`${name}: examples.json lists it, but ${name}/package.json does not exist`);
      continue;
    }
    const scripts = JSON.parse(readFileSync(packageFile, "utf8")).scripts ?? {};
    for (const script of SCRIPTS)
      if (typeof scripts[script] !== "string")
        errors.push(`${name}: package.json has no "${script}" script`);
  }
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".") || entry.name === "node_modules")
      continue;
    if (existsSync(join(root, entry.name, "package.json")) && !Object.hasOwn(mapping, entry.name))
      errors.push(`${entry.name}: has a package.json but no entry in examples.json`);
  }
  return errors;
}

/** The README with its generated table replaced, or null without both markers. */
export function withTable(readme, table) {
  const start = readme.indexOf(START);
  const end = readme.indexOf(END);
  if (start === -1 || end < start) return null;
  return `${readme.slice(0, start)}${START}\n${table}\n${readme.slice(end)}`;
}

export function checkReadme(root, { write = false } = {}) {
  const file = join(root, "README.md");
  const readme = readFileSync(file, "utf8");
  const expected = withTable(readme, markdownTable(loadMapping(root)));
  if (expected === null) return [`README.md: missing ${START} … ${END}`];
  if (expected === readme) return [];
  if (!write)
    return ["README.md: examples table is out of date; run `node scripts/check.mjs --write`"];
  writeFileSync(file, expected);
  return [];
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = repoRoot();
  const errors = [
    ...checkMapping(root),
    ...checkReadme(root, { write: process.argv.includes("--write") }),
  ];
  for (const error of errors) console.error(error);
  if (errors.length === 0) console.log("examples.json, example directories and README agree");
  process.exitCode = errors.length === 0 ? 0 : 1;
}

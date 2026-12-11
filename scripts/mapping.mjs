import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

export function mappingErrors(mapping) {
  return validate(mapping, JSON.parse(readFileSync(schemaFile, "utf8")));
}

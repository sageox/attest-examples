---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} moves the garage code of \"{automation}\" into secrets.yaml and points to it with !secret"
---

# Business Action: Use a secret in automations.yaml

secrets.yaml gets a made-up garage code, and the garage automation in
automations.yaml reads its message from it with `!secret`. Automations are
reloaded, as a person does after editing.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-use-secret-in-automations
operations:
  - call:
      surface: web
      module: config-access
      verb: useSecretInAutomations
    assert:
      - expr: '.data.placed == true'
        check: secrets.yaml and automations.yaml were written
      - expr: '.data.reloaded == true'
        check: Home Assistant reloaded automations with the secret in place
```

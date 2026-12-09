---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} moves \"{automation}\" into a file of its own, included from configuration.yaml"
---

# Business Action: Move the automation with the secret into its own file

What the secrets docs advise: the automation that uses `!secret` moves to
automations_secret.yaml, included from configuration.yaml under its own
`automation` key, and automations.yaml keeps only the other one. Automations
are reloaded.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-move-secret-automation
operations:
  - call:
      surface: web
      module: config-access
      verb: moveSecretAutomationToOwnFile
    assert:
      - expr: '.data.placed == true'
        check: the three files were written
      - expr: '.data.reloaded == true'
        check: Home Assistant reloaded automations
```

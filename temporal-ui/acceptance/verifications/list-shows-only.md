---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees only \"{ids}\" listed"
---

# Verification: The list shows exactly these workflows

Reads the Workflow ID of every row once the list has every answer it asked
for. `ids` names them comma-separated, in any order. A workflow with several
runs (one that continued as new) counts once.

**Fails when:** a workflow is missing, or one not named is listed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: list-shows-only
operations:
  - call:
      surface: web
      module: list
      verb: listed
    body:
      expected: $IDS
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.listed == $IDS'
        check: the list to show exactly these workflows
```

---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find the copy under the name \"{copy}\" wherever scripts are picked, not under a generated \"duplicate\" name"
---

# Verification: The copy goes by its own name everywhere

frontend#54558 (broken in 2026.9.4, fixed by frontend#54637): a duplicated script kept an id that did not follow its new name, so pickers showed it under a generated one. Checks the copy's id and entity id are its name's, and that the automation editor offers it by that name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-copy-named-like-it
operations:
  - call:
      surface: web
      module: scripts
      verb: copyNamedLikeIt
    body:
      copy: $COPY
    assert:
      - expr: '.data.idMatchesName == true'
        check: the copy's id follows the name it was given
      - expr: '.data.entityMatchesName == true'
        check: the copy's entity id follows the name it was given
      - expr: '.data.offeredByName == true'
        check: an automation can pick the copy by its name
```

---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees \"{handle}\" listed in the profile search"
---

# Verification: Profile Search lists this profile

Reads the field and the handles listed, once every lookup answer has
reached the browser and been on screen for a second.

**Fails when:** another profile, or none, is listed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: profiles-listed
operations:
  - call:
      surface: web
      module: profiles
      verb: results
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.listed == $HANDLE'
        check: the lookup to list this profile
```

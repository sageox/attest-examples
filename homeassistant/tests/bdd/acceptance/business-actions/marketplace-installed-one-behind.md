---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has installed and set up the community integration \"{repository}\" from the Marketplace"
---

# Business Action: Installed and set up from the Marketplace, one version behind

Opens the repository in the Marketplace (agreeing to the first-run warning if
this account never did), installs the version just before the newest through
Install another version, and finishes the setup Home Assistant opens. Anything
an earlier run left installed is deleted and uninstalled first.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: marketplace-installed-one-behind
operations:
  - call:
      surface: web
      module: marketplace
      verb: clearLeftovers
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.notInstalled == true'
        check: nothing an earlier run installed is left in the way
  - call:
      surface: web
      module: home
      verb: restart
    assert:
      - expr: '.data.cameBack == true'
        check: Home Assistant restarted with no community code loaded
  - call:
      surface: web
      module: marketplace
      verb: installOneBehind
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.setUp == true'
        check: the integration was installed and set up
```

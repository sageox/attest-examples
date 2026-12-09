---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the repository \"{repository}\" in the list of app repositories"
---

# Verification: The app repository is listed

Apps > Repositories lists it after a fresh load.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: apps-app-repository-listed
operations:
  - call:
      surface: web
      module: apps
      verb: repositoryListed
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.listed == true'
        check: the repository is in the list
```

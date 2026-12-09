---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should no longer see the repository \"{repository}\" in the list of app repositories"
---

# Verification: The repository left the list

Apps > Repositories, freshly loaded: no row for the repository.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-repository-gone
operations:
  - call:
      surface: web
      module: config-access
      verb: repositoryGone
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.gone == true'
        check: "the repository is gone from the list"
```

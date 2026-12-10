---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is signed in to Wasteland, where Alice has a profile"
---

# Business Action: Profile Search, with Alice's profile to find

A fresh Wasteland whose profile lookup knows Alice. Signs in as the persona and
opens Profile Search.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-profile-search
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      jobs: []
      profiles: [alice]
    assert:
      - expr: '.status == "completed"'
        check: the fixture started a fresh Wasteland and seeded it
      - expr: '.data.revision != ""'
        check: the fixture names the Wasteland revision it runs
  - call:
      surface: web
      module: fixture
      verb: signIn
    body:
      as: $PERSONA
      page: "/profile"
      shows: 'input[placeholder="Search by handle or name..."]'
      interactive: 'input[placeholder="Search by handle or name..."]'
    assert:
      - expr: '.data.signedIn == true'
        check: the signed-in page opened
      - expr: '.data.ready == true'
        check: the page showed its data and took input
```

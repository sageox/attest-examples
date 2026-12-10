---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is signed in to an empty board"
---

# Business Action: A board with no jobs

A fresh Wasteland with no jobs and no filter. Signs in as the persona and waits
for the board to say it is empty.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-board-empty
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      jobs: []
      profiles: []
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
      page: "/"
      shows: 'h3'
      interactive: 'select[aria-label="Filter by status"]'
    assert:
      - expr: '.data.signedIn == true'
        check: the signed-in page opened
      - expr: '.data.ready == true'
        check: the page showed its data and took input
```

---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is signed in to a board with the open job \"{open}\" and the claimed job \"{claimed}\""
---

# Business Action: A board with an open and a claimed job

A fresh Wasteland with the two jobs. Signs in as the persona and waits for the
board to list them.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-board-open-and-claimed
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      jobs: [{ title: $OPEN, status: open, description: "" }, { title: $CLAIMED, status: claimed, description: "" }]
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
      shows: 'table[aria-label="Wanted items"] tbody tr'
      interactive: 'select[aria-label="Filter by status"]'
    assert:
      - expr: '.data.signedIn == true'
        check: the signed-in page opened
      - expr: '.data.ready == true'
        check: the page showed its data and took input
```

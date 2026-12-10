---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is signed in to a board with the open jobs \"{first}\" and \"{second}\""
---

# Business Action: A board with two open jobs

A fresh Wasteland with the two jobs, the first at a higher priority, so the
board (sorted by priority) lists them in the order named. Signs in as the persona.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-board-two-open
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      jobs: [{ title: $FIRST, status: open, description: "" }, { title: $SECOND, status: open, description: "" }]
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

---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has posted the open job \"{title}\" described as \"{description}\", already merged into the commons"
---

# Business Action: Alice's own open job, merged, open in front of her

A fresh Wasteland with this one job, posted by Alice and merged: it is on
main, in the commons and in every fork, as any job on the shared board is.
Signs in as the persona, who may edit it as its author, and opens the job's
page.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-author-with-merged-job
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      jobs: [{ title: $TITLE, status: open, description: $DESCRIPTION, merged: true }]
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
      page: job
      job: $TITLE
      shows: 'h2'
      interactive: 'h2 ~ button'
    assert:
      - expr: '.data.signedIn == true'
        check: the signed-in page opened
      - expr: '.data.ready == true'
        check: the page showed its data and took input
```

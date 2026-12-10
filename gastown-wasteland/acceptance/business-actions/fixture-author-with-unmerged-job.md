---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has posted the open job \"{title}\" described as \"{description}\", not merged yet"
---

# Business Action: Alice's own open job, not merged yet, open in front of her

A fresh Wasteland with this one job, posted by Alice and not merged. Hosted
Wasteland runs in PR mode, so a post goes to the author's fork branch and is
offered to the commons as a pull request. Until that is merged the job exists
only there: on the branch `wl/alice/<job>` of Alice's fork, with an open pull
request, and not on main anywhere. Signs in as the persona, who may edit it as
its author, and opens the job's page.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-author-with-unmerged-job
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      jobs: [{ title: $TITLE, status: open, description: $DESCRIPTION, merged: false }]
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

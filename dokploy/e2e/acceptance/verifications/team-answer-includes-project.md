---
doc-audience: human
status: draft
aliases:
  verification:
    - "the answer should include the project \"{project}\""
---

# Verification: The answer lists the project

Judges the last answer this persona got from the server.

**Fails when:** the request was not answered (a key that does not work), or
the projects it lists do not include this one.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-answer-includes-project
operations:
  - call:
      surface: web
      module: team
      verb: answerIncludesProject
    body:
      project: $PROJECT
    assert:
      - expr: '.data.answered == true'
        check: the server answered
      - expr: '.data.includes == true'
        check: the answer lists the project
```

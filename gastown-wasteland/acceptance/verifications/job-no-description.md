---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees the job \"{title}\" with no description"
---

# Verification: The job's page shows no description

Reads the description the job's page shows under its title.

**Fails when:** the page still shows a description, such as the one that was cleared.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: job-no-description
operations:
  - call:
      surface: web
      module: job
      verb: description
    body:
      title: $TITLE
    assert:
      - expr: '.data.title == $TITLE'
        check: the job's page is open
      - expr: '.data.description == ""'
        check: no description after clearing it and reloading
```

---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees the job \"{title}\" described as \"{description}\""
---

# Verification: The job's page shows this description

Reads the description the job's page shows under its title.

**Fails when:** the page shows another description, such as the one from before the edit.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: job-described-as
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
      - expr: '.data.description == $DESCRIPTION'
        check: the description saved before the reload
```

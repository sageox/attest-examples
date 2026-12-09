---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should read \"The kitchen light is {state}.\" on the dashboard without the page reloading"
---

# Verification: dashboard-docs-sentence-says

Reads the Markdown card and the page marker: the sentence follows the light and the page is the one that was marked.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-docs-sentence-says
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: sentenceSays
    body:
      state: $STATE
      samePage: true
    assert:
      - expr: '.data.matches == true'
        check: the sentence shows the light's state
      - expr: '.data.samePage == true'
        check: the page was not reloaded to get there
```

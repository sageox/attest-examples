---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should read \"The kitchen light is {state}.\" on the dashboard"
---

# Verification: dashboard-docs-sentence-reads

Reads the Markdown card.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-docs-sentence-reads
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: sentenceSays
    body:
      state: $STATE
    assert:
      - expr: '.data.matches == true'
        check: the sentence shows the light's state
```

---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the script in the HTML block did not run while the card still reads normally"
---

# Verification: dashboard-docs-script-inert

The script left no trace on the page and no script element in the card, while the text around it and the live sentence render.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-docs-script-inert
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: scriptInert
    assert:
      - expr: '.data.ran == false'
        check: the script did not run
      - expr: '.data.scripts == 0'
        check: no script element is left in the card
      - expr: '.data.notes == true'
        check: the text around the script is shown
      - expr: '.data.sentence == true'
        check: the live sentence is shown
```

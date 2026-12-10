---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still see the section \"{heading}\" with the card \"{card}\" on the dashboard \"{title}\""
---

# Verification: The original section is still there

A fresh load of the original dashboard still shows the section.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-section-still-on-dashboard
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: sectionsOn
    body:
      title: $TITLE
      heading: $HEADING
      card: $CARD
    assert:
      - expr: '.data.matching == 1'
        check: copying left the original section in place
```

---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the section \"{heading}\" with the card \"{card}\" on the view \"{view}\" of the dashboard \"{title}\""
---

# Verification: The section is on the other dashboard

A fresh load of the other dashboard shows the section with the same card.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-section-on-other-dashboard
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
        check: the section arrived with its card
```

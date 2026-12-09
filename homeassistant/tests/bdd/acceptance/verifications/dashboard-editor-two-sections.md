---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see two sections \"{heading}\" with the card \"{card}\" on the dashboard \"{title}\""
---

# Verification: Two copies of the section

A fresh load of the dashboard shows the section and its duplicate.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-two-sections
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
      - expr: '.data.matching == 2'
        check: the duplicate is a second, complete section
```

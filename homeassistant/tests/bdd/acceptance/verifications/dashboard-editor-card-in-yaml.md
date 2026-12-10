---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the card \"{card}\" in the YAML"
---

# Verification: The card is in the YAML

The saved YAML names the card.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-card-in-yaml
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: yamlShows
    body:
      text: $CARD
    assert:
      - expr: '.data.shows == true'
        check: the saved YAML has the card by its new name
```

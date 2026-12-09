---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the \"{card}\" card on the Overview"
---

# Business Action: Open a card on the Overview

Finds the card on the Overview dashboard by the name it shows (a summary such
as "Lights", or a device) and clicks it the way a person does. A summary card
leads to its dashboard; a device's card opens its details. A later step
checks where that led, e.g. "Jordan should see Lights".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: common-open-overview-card
operations:
  - call:
      surface: web
      module: home
      verb: openOverviewCard
    body:
      card: $CARD
    assert:
      - expr: '.data.responded == true'
        check: the card responded to the click by leading somewhere or opening its details
```

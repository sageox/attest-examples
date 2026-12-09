---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} steps through a chart with the keyboard"
---

# Business Action: Step through a chart with the keyboard

Opens the dashboard afresh, tabs from the history graph card's History link into
its first chart, and presses the right arrow key three times. Home Assistant
reads out a chart's points (Chart2Music) only to keyboard focus.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-step-through-chart
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: stepThroughChart
    assert:
      - expr: '.data.reading == true'
        check: the chart started reading out its points when the keyboard reached it
```

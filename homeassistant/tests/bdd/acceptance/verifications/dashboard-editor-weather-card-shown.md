---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see a weather forecast card on the dashboard \"{title}\""
---

# Verification: A weather forecast card is on the dashboard

The weather forecast card draws with its temperatures.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-weather-card-shown
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: weatherCardShown
    assert:
      - expr: '.data.shown == true'
        check: the weather forecast card shows a forecast
```

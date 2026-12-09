---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the hourly forecast, not the daily one"
---

# Verification: The hourly forecast shows

The forecast rows are labelled with times of day, not weekdays. home-assistant/frontend#53829 kept showing the daily forecast after Hourly was chosen.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-hourly-not-daily
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: hourlyShown
    assert:
      - expr: '.data.hourly == true'
        check: choosing Hourly shows the hourly forecast
```

---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see one bar split into three parts, with \"{largest}\" the largest"
---

# Verification: One bar in three parts

Reads the distribution card: one part of the bar per sensor, each as wide as its share of the total, and which part is widest.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-distribution-shown
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: distributionShown
    body:
      largest: $LARGEST
    assert:
      - expr: '.data.count == 3'
        check: the bar is split into one part per sensor
      - expr: '.data.largestIsExpected == true'
        check: the appliance drawing the most power has the widest part
```

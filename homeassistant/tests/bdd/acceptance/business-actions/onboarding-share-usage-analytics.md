---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses to share usage analytics"
---

# Business Action: Share usage analytics during onboarding

On the analytics screen of onboarding, turns on "Usage" and leaves the other
choices alone, then continues. Home Assistant turns "Basic analytics" on with
it, as its screen says.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: onboarding-share-usage-analytics
operations:
  - call:
      surface: web
      module: onboarding
      verb: shareUsage
    assert:
      - expr: '.data.usage == true'
        check: the Usage switch showed on before continuing
      - expr: '.data.base == true'
        check: Home Assistant turned Basic analytics on with Usage, as it says it does
```

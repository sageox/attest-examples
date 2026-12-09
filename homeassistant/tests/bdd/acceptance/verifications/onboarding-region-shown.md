---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the country \"{country}\", \"{unit_system}\" units, the currency \"{currency}\" and the device's own time zone in the general settings after onboarding"
---

# Verification: Onboarding set the home's region

Settings > System > General after onboarding: the country of the place
chosen, the units and currency that country uses, and the time zone of the
device onboarding ran on (Home Assistant takes it from the browser).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: onboarding-region-shown
operations:
  - call:
      surface: web
      module: onboarding
      verb: regionShown
    body:
      country: $COUNTRY
      unitSystem: $UNIT_SYSTEM
      currency: $CURRENCY
    assert:
      - expr: '.data.countryMatches == true'
        check: the home's country is the one of the place found
      - expr: '.data.unitSystemMatches == true'
        check: the units are the ones that country uses
      - expr: '.data.currencyMatches == true'
        check: the currency is the one that country uses
      - expr: '.data.timeZoneFromDevice == true'
        check: the time zone is the one of the device onboarding ran on
```

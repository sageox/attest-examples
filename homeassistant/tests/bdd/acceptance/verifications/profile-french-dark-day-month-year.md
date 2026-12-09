---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see Home Assistant in French, in dark mode, with dates as day, month, year"
    - "the language, theme and date format {persona} chose should still apply after the reload"
---

# Verification: French, dark, dates as day, month, year

The page is in French (its language and the sidebar), drawn dark, and the frontend formats this person's dates day, month, year. Reads in place, so it can follow a reload.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: profile-french-dark-day-month-year
operations:
  - call:
      surface: web
      module: profile
      verb: look
    assert:
      - expr: '.data.language == "fr"'
        check: Home Assistant is in French for them
      - expr: '.data.pageLanguage == "fr"'
        check: the page itself is in French
      - expr: '.data.darkMode == true'
        check: the dark theme is applied
      - expr: '.data.darkPage == true'
        check: the page is drawn dark
      - expr: '.data.dateFormat == "DMY"'
        check: dates are formatted day, month, year
```

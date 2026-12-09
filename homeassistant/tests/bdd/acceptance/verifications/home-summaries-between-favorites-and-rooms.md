---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see summaries for lights, climate and security below the favorites and above the rooms"
---

# Verification: Summaries between the favorites and the rooms

Reads where the favorites, summaries and rooms start on the page. On a phone
the Overview puts any favorites first, then the summaries, then the rooms.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-summaries-between-favorites-and-rooms
operations:
  - call:
      surface: web
      module: overview
      verb: overviewLayout
    body:
      summaries: [Lights, Climate, Security]
    assert:
      - expr: '.data.summariesShown == true'
        check: the Lights, Climate and Security summaries are on the page
      - expr: '.data.summariesAboveRooms == true'
        check: the summaries come before the rooms
      - expr: '.data.favoritesAboveSummaries == true'
        check: nothing but the favorites comes before the summaries
```

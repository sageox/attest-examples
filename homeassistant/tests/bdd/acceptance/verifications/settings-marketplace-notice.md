---
doc-audience: human
status: validated
aliases:
  verification:
    - "the new person should be told community projects are not reviewed by Home Assistant, and be unable to continue until they agree"
---

# Verification: The community notice comes first

Each administrator, on their first visit, sees a notice that Marketplace items are community-made and not reviewed by Home Assistant. Continue stays disabled and the Marketplace behind it cannot be used until they agree.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-marketplace-notice
operations:
  - call:
      surface: web
      module: settings
      verb: marketplaceNotice
    assert:
      - expr: '.data.noticeShown == true'
        check: a first-time visitor is shown the community notice
      - expr: '.data.saysNotReviewed == true'
        check: the notice says community items are not reviewed by Home Assistant
      - expr: '.data.continueBlocked == true'
        check: they cannot continue without agreeing
      - expr: '.data.marketplaceUsable == false'
        check: the Marketplace behind the notice cannot be used yet
```

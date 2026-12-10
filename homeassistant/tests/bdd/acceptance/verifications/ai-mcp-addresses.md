---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the addresses to give an AI app, each with a way to copy it"
---

# Verification: Addresses to give an AI app

The card lists the addresses an AI app can use, the main one (/api/mcp) among
them, and each has a Copy URL button.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: ai-mcp-addresses
operations:
  - call:
      surface: web
      module: ai
      verb: addresses
    assert:
      - expr: '.data.mainAddress == true'
        check: the main address for an AI app is shown
      - expr: '.data.allCopyable == true'
        check: every address has a way to copy it
```

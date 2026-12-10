---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be shown the settings of \"{service}\""
---

# Verification: The same request answers for someone allowed

The control for `team-refused-no-settings`: the owner sends the exact request
Casey sent and gets the service back, so Casey's refusal was about Casey.

**Fails when:** the owner is refused too, or the answer is another service:
then the request was wrong and Casey's refusal proves nothing.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-shown-settings
operations:
  - call:
      surface: web
      module: team
      verb: shownSettings
    body:
      service: $SERVICE
    assert:
      - expr: '.data.answered == true'
        check: the server answered the owner
      - expr: '.data.isThatService == true'
        check: the answer is the service that was asked for
```

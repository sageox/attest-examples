---
doc-audience: human
status: validated
aliases:
  verification:
    - "the app \"{service}\" should answer on the generated host"
---

# Verification: The app answers on its generated domain

The same check as "should answer on", on the host Dokploy generated earlier in
the scenario.

**Fails when:** Traefik answers instead of the app, or nothing answers for 90 s,
for example because the generated name embeds an address the browser cannot
reach.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: probe-answers-on-generated
operations:
  - call:
      surface: web
      module: probe
      verb: answersOnGenerated
    body:
      service: $SERVICE
    assert:
      - expr: '.data.answers == true'
        check: a visitor reaches the app on the generated domain
```

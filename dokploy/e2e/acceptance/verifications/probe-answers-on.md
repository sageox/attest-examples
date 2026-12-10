---
doc-audience: human
status: validated
aliases:
  verification:
    - "the app \"{service}\" should answer on \"{host}\""
---

# Verification: The app answers on a domain

Opens the host through the instance's Traefik, the way a visitor would, and
reads what comes back. `<name>.demo.test` is the scenario's own run-unique
sslip.io name (`probe.demo.test` is the probe's seeded domain). It passes once
the app itself answers twice in a row: the probe's `/env.txt`, the
`traefik/whoami` page, or for any other app a 2xx that is not Traefik's own.

**Fails when:** Traefik answers instead of the app ("404 page not found", "Bad
Gateway"), another kind of app answers, or nothing answers at all for 90 s. A
host that no app was ever given is the quickest way to watch it fail.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: probe-answers-on
operations:
  - call:
      surface: web
      module: probe
      verb: answers
    body:
      service: $SERVICE
      host: $HOST
    assert:
      - expr: '.data.answers == true'
        check: a visitor reaches the app on that domain
```

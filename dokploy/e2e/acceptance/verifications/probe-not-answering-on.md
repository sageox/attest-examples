---
doc-audience: human
status: validated
aliases:
  verification:
    - "the app \"{service}\" should not answer on \"{host}\""
---

# Verification: The app no longer answers on a domain

Opens the host through the instance's Traefik and passes only when Traefik
itself answers twice in a row with nothing to give: no route for the host
("404 page not found"), or a route with nothing running behind it ("Bad
Gateway", "Service Unavailable", "Gateway Timeout").

**Fails when:** the app still answers after 90 s, or the request gets no answer
at all (refused, reset, timed out). Silence is not proof the app stopped: it
can mean Traefik or the network is down, so it never counts as a pass. Run it
against a host the app still serves to watch it fail.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: probe-not-answering-on
operations:
  - call:
      surface: web
      module: probe
      verb: silent
    body:
      service: $SERVICE
      host: $HOST
    assert:
      - expr: '.data.silent == true'
        check: Traefik answers for the domain with nothing behind it
```

---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should read the deployment log of \"{service}\" through to its last line"
---

# Verification: The open deployment log reads to its end

Reads the deployment log that is open now, after it stops growing: its first
line, its last line, and whether the last line is in view. The log of a
Docker-image deployment opens with "Initializing deployment" and "Pulling
<image>", and ends with "Pulling image completed".

**Fails when:** the log never shows a line (Dokploy/dokploy#4379: it kept
loading), the last line is cut short of the deployment finishing, or the list
is not scrolled to the end.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: observability-log-read-through
operations:
  - call:
      surface: web
      module: observability
      verb: readThrough
    body:
      service: $SERVICE
    assert:
      - expr: '.data.hasLines == true'
        check: the log shows its lines instead of loading forever
      - expr: '.data.startsWithPull == true'
        check: the log starts at the beginning of the deployment
      - expr: '.data.endsFinished == true'
        check: the last line is the deployment finishing
      - expr: '.data.lastInView == true'
        check: the list shows its last line
```

---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the log of the newest deployment of \"{service}\" end with the deployment finishing"
---

# Verification: The newest deployment's log ends finished

Opens the newest deployment's log, waits until it stops growing, and reads
its first and last lines. A Docker-image deployment opens with "Initializing
deployment" and "Pulling <image>", and ends with "Pulling image completed".

**Fails when:** the log stays empty (it keeps loading), stops before the end,
or ends on anything but the deployment finishing.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: observability-newest-log-finishes
operations:
  - call:
      surface: web
      module: observability
      verb: newestLog
    body:
      service: $SERVICE
    assert:
      - expr: '.data.hasLines == true'
        check: the log shows its lines
      - expr: '.data.startsWithPull == true'
        check: the log starts at the beginning of the deployment
      - expr: '.data.endsFinished == true'
        check: the log ends with the deployment finishing
```

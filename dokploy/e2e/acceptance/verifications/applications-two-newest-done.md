---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the two newest deployments of \"{service}\" marked done, newest first"
---

# Verification: The two newest deployments, newest first

Reads the Deployments tab: the first two rows must both be "done", each of
the scenario's two deploys must have appeared at the top when it started, and
the second row must be the first deploy, pushed down by the second.

**Fails when:** either row is not "done", a new deployment appeared anywhere but
first, or the rows are not the scenario's two deploys in that order.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: applications-two-newest-done
operations:
  - call:
      surface: web
      module: applications
      verb: lastTwoDeployments
    body:
      service: $SERVICE
    assert:
      - expr: '.data.newest == "done"'
        check: the newest deployment finished
      - expr: '.data.previous == "done"'
        check: the one before it finished
      - expr: '.data.bothStartedOnTop == true'
        check: each new deployment showed up first in the list
      - expr: '.data.previousIsFirstDeploy == true'
        check: the second row is the earlier deploy
```

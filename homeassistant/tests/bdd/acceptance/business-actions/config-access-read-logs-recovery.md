---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} reads the logs to find out what went wrong"
---

# Business Action: Read the logs in recovery mode

Where recovery mode's card points: the raw log the card shows on the
dashboard, and Settings > System > Logs (reached by clicking: in recovery
mode a page load of a Settings address lands on the dashboard). What they
say is noted, never judged here: the restore after this step is what brings
the home back, so nothing may stop the scenario before it. A later step
judges it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-read-logs-recovery
operations:
  - call:
      surface: web
      module: config-access
      verb: readLogsForWhatWentWrong
```

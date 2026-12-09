---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the command \"{command}\" among the commands of the \"{tv}\""
---

# Verification: The command is among the TV's commands

The TV's page lists the command, and shows it as the command its remote last sent.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-tv-command-listed
operations:
  - call:
      surface: web
      module: connectivity
      verb: tvCommandListed
    body:
      command: $COMMAND
      tv: $TV
    assert:
      - expr: '.data.listed == true'
        check: the TV's page lists the command
      - expr: '.data.receivedFromRemote == true'
        check: Home Assistant recognized the command from the original remote
```

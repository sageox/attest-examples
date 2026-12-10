---
# Synthetic personas only: invented names, never real people.
# A step's "{persona}" binds to the key. Data a step needs is written in the
# step as a quoted capture, not as persona defaults.
personas:
  - key: riley
  - key: morgan
  - key: jordan
  - key: casey
---

# Personas

| Persona | Who they are | Fixture slot |
|---|---|---|
| **Riley** | Someone who reaches a Dokploy's address without an account. | `fresh`, read-only, or as a stranger on another persona's instance |
| **Morgan** | Just installed Dokploy and creates the first admin. | `onboarding` |
| **Jordan** | Owner of a set-up Dokploy with the demo project. | `ready` |
| **Casey** | A member Jordan invited, without admin rights. | `ready` |

The demo project on every `ready` instance: project "Demo", environment
"production", a Postgres "demo-db", and an application "probe" that serves
its own environment (`/env.txt`) and mounted files (`/files/...`) over HTTP on
its domain. Jordan's and Casey's emails and passwords are generated per run by
`fixture/dokploy.sh` and never appear in the corpus.

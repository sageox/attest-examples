---
# Synthetic personas only. Each signs in as the hosted test server's actor of
# the same name: alice and bob exist there, with fork databases of their own.
personas:
  - key: alice
  - key: bob
---

# Personas

| Persona | Who they are | Signs in as |
|---|---|---|
| **Alice** | Posts jobs on the Wanted Board and edits her own. Also has a profile others look up. | `alice` |
| **Bob** | A contributor: filters, searches and opens the jobs others posted, and looks people up. | `bob` |

Every job a scenario names is posted by Alice. A claimed job is claimed by
Charlie, the test server's third actor, who never signs in.

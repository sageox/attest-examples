---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should land on Home in Jordan's organization"
---

# Verification: The new teammate is in Jordan's organization

**Fails when:** the teammate is not on Home, their active organization is not
the one that invited them, or the organization switcher does not name it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-landed-in-organization
operations:
  - call:
      surface: web
      module: team
      verb: landedInOrganization
    body:
      organizationId: $INVITING_ORGANIZATION_ID
    assert:
      - expr: '.data.onHome == true'
        check: the new teammate is on Home
      - expr: '.data.inThatOrganization == true'
        check: they are in the organization that invited them
      - expr: '.data.nameShown == true'
        check: the organization switcher names it
```

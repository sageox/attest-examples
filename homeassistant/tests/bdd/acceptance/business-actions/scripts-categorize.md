---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the script \"{script}\" in a category named \"{category}\""
---

# Business Action: Put a script in a new category

Editor menu > Assign category, creating the category (tagged per run) from the picker, then Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-categorize
operations:
  - call:
      surface: web
      module: scripts
      verb: categorize
    body:
      script: $SCRIPT
      category: $CATEGORY
    assert:
      - expr: '.data.filed == true'
        check: the script is in the new category
```

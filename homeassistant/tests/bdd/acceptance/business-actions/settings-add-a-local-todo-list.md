---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the Local to-do integration, naming the list \"{list_name}\""
---

# Business Action: Add the Local to-do integration

Adds an integration the way an owner does: Settings > Devices & services > Add integration, search the brand, answer its setup form. Local to-do needs no account or network. The driver appends a short tag to the list name so an earlier run's list can never satisfy the checks.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-add-a-local-todo-list
operations:
  - call:
      surface: web
      module: settings
      verb: addLocalTodoList
    body:
      name: $LIST_NAME
    assert:
      - expr: '.data.confirmedByName == true'
        check: Home Assistant confirmed it set up the list under the name the owner gave
      - expr: '.data.created == true'
        check: finishing the setup took the owner to the integration page
```

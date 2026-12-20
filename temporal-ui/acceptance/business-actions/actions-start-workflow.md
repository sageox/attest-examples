---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts a \"{type}\" workflow \"{id}\" on the task queue \"{queue}\""
---

# Business Action: Start a workflow from the Start Workflow form

Clicks Start Workflow above the list, fills Workflow ID, Task Queue and
Workflow Type, leaves the input empty, and clicks Start Workflow once.

The page answers with a confirmation linking to the new run, or an error
alert; the next step says which was right.

**Fails when:** the page answers neither way, so the click did nothing.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: actions-start-workflow
operations:
  - call:
      surface: web
      module: actions
      verb: start
    body:
      type: $TYPE
      id: $ID
      taskQueue: $QUEUE
    assert:
      - expr: '.status == "completed"'
        check: the form took every field
      - expr: '.data.outcome != "no answer"'
        check: the form to answer the click on Start Workflow
```

---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an area \"{area}\" with the \"{light}\" in it and the \"{hidden_light}\" in it but hidden"
---

# Business Action: Make an area with a visible and a hidden light

Creates the area, puts both lights' devices in it from their device settings and hides the second light's entity.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-area-with-hidden-light
operations:
  - call:
      surface: web
      module: organizing
      verb: areaWithHiddenLight
    body:
      area: $AREA
      light: $LIGHT
      hidden_light: $HIDDEN_LIGHT
    assert:
      - expr: '.data.ready == true'
        check: "a light did not land in the area"
      - expr: '.data.hidden == true'
        check: "the light was not hidden"
```

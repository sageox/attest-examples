---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} gives the person \"{person_name}\" a picture from the file \"{file}\""
---

# Business Action: Give a person a picture

The person's details > the picture drop area > the file chooser, answered with a file from tests/bdd/acceptance/fixtures/; then Crop, wait for the upload, and Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: people-give-a-picture
operations:
  - call:
      surface: web
      module: people
      verb: givePicture
    body:
      name: $PERSON_NAME
      file: $FILE
    assert:
      - expr: '.data.uploaded == true'
        check: the picture uploaded and shows in the form
      - expr: '.data.saved == true'
        check: the person was saved
```

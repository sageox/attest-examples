---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} uploads a new profile picture"
---

# Business Action: Upload their own picture

Profile > Edit profile: Add picture with a synthetic image (tests/bdd/acceptance/fixtures/profile-picture.png), Home Assistant's square crop, then Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profile-upload-picture
operations:
  - call:
      surface: web
      module: profile
      verb: uploadPicture
    assert:
      - expr: '.data.previewed == true'
        check: Home Assistant uploaded the picture and shows it in the dialog
      - expr: '.data.saved == true'
        check: Home Assistant saved the profile
```

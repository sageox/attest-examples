---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a person named \"{person_name}\" who cannot log in yet"
---

# Business Action: A person who cannot log in yet

Settings > People > Add person with only a name: Allow login stays off. The driver appends a short tag to the name.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: people-has-a-person-without-login
operations:
  - call:
      surface: web
      module: people
      verb: hasPersonWithoutLogin
    body:
      name: $PERSON_NAME
    assert:
      - expr: '.data.added == true'
        check: the person is listed in People
```

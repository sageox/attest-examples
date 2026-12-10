---
aliases:
  verification:
    - "{persona} finds \"{text}\" in her file \"{file}\""
---

# A file in Ada's home says something

The verdict on a command Ada ran in her terminal: the file it wrote, read
from the VM's disk, holds exactly the expected text.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: file-says
operations:
  - call: { surface: desktop, module: terminal, verb: fileSays }
    body:
      file: $FILE
      text: $TEXT
    assert:
      - expr: '.data.says == $TEXT'
        check: The file holds the text the command wrote
```

---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see About's links to the documentation, the community forum and the issue tracker"
---

# Verification: About's help links

About links to the documentation (the Home Assistant logo), the community
forum (Help) and the issue tracker (Bug reports), each opening in a new tab.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: about-help-links
operations:
  - call:
      surface: web
      module: about
      verb: links
    assert:
      - expr: '.data.toDocumentation == true'
        check: About links to the Home Assistant documentation
      - expr: '.data.toForum == true'
        check: About links to the community forum
      - expr: '.data.toIssueTracker == true'
        check: About links to the issue tracker
```

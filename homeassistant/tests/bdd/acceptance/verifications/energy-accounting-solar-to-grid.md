---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see {exported} kWh going to the grid through \"{export_name}\" and {imported} kWh coming from it through \"{import_name}\", the export-only connection importing nothing"
---

# Verification: energy-accounting-solar-to-grid

The flow card shows the return and the import; the sources table shows the export-only connection as a pure export (negative) and the main connection's import as measured.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-solar-to-grid
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: gridFlows
    body:
      imported: $IMPORTED
      exported: $EXPORTED
      importName: $IMPORT_NAME
      exportName: $EXPORT_NAME
    assert:
      - expr: '.data.matches == true'
        check: the export or the import is not the flow the connections add up to
```

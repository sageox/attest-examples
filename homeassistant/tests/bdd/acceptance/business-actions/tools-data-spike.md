---
doc-audience: human
status: validated
aliases:
  fast:
    - "the \"{sensor}\" statistics have one spike to 300 °C"
---

# Business Action: A temperature with one bad reading

A container started minutes ago has no history, so the owner makes a sensor
of the scenario's own (a template sensor helper reading 12 °C, named with a
per-run tag). Once the recorder has compiled its first five minutes, the
sensor reads 300 °C for a moment (Tools > States) and 12 °C again; then the
setup waits for that five minutes to be compiled too. The five minutes the
sensor was made in gets no reading of its own, so the setup first waits for
its first full five minutes: up to about fifteen minutes in all. Each stage is its own
verb call, so each fits Attest's per-call budget.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: tools-data-spike
operations:
  - call:
      surface: web
      module: tools-data
      verb: spikeTemperature
    body:
      sensor: $SENSOR
      stage: make
    assert:
      - expr: '.data.done == true'
        check: Home Assistant created the sensor
  - call:
      surface: web
      module: tools-data
      verb: spikeTemperature
    body:
      sensor: $SENSOR
      stage: reading
    assert:
      - expr: '.data.looked == true'
        check: the statistics were looked at for a first reading
  - call:
      surface: web
      module: tools-data
      verb: spikeTemperature
    body:
      sensor: $SENSOR
      stage: reading
    assert:
      - expr: '.data.done == true'
        check: the recorder kept a first reading, from before the spike
  - call:
      surface: web
      module: tools-data
      verb: spikeTemperature
    body:
      sensor: $SENSOR
      stage: spike
    assert:
      - expr: '.data.done == true'
        check: the sensor read 300 °C for a moment, then 12 °C again
  - call:
      surface: web
      module: tools-data
      verb: spikeTemperature
    body:
      sensor: $SENSOR
      stage: second
    assert:
      - expr: '.data.done == true'
        check: the recorder compiled the five minutes with the spike
```

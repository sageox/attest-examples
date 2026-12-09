# Sidecars

Things on the home network the `@sidecar` scenarios need. `scripts/ha.sh up` starts them beside Home Assistant on each project's own Docker network, and `down` removes them.

| Sidecar | Service | What Home Assistant sees | For |
|---|---|---|---|
| MQTT broker | `mosquitto` (`eclipse-mosquitto:2`, `mosquitto.conf`) | a broker at `mosquitto:1883`, anonymous | MQTT, entity ID format |
| HomeKit announcer | `garden-hub` (`mdns_garden_hub.py`) | "Garden hub", an unpaired HomeKit accessory over mDNS | discovery: a device offered for setup |
| DHCP requester | `shed-sensor` (`dhcp_shed_sensor.py`) | `shed-sensor` renewing a lease every 30 s | discovery: a device seen but not matched |
| Port forwarder | `ready-port-8196` (`alpine/socat`) | nothing; a host port (`HA_PORT_ALT`) reaches `ready`'s port 8196 | changing the web server port |
| Outside proxy | `outside-proxy` (`nginx:1.29.3-alpine`, `outside-proxy.conf.template`) | requests from 203.0.113.7 (a documentation address), once its web server settings trust the proxy | a user limited to the home network |

## Mock peers

Stand-ins for hardware and services Home Assistant talks to. Scenarios set Home Assistant up against them through its own UI, as a person would.

Stateful mocks run one copy per `ready` instance, named by its host port (`MOCK_HOMES`): concurrent scenarios never share a network or device.

| Mock | Service (image) | Home Assistant reaches it at | For |
|---|---|---|---|
| Local AI | `ollama` (`ollama/ollama:0.40.15`, model `home-helper` from `ollama/Modelfile`) | Ollama integration, `http://ollama:11434` | AI service, AI-powered assistant |
| Z-Wave home | `zwave` (built from `zwave/`: zwave-js 15.32.1 mock controller + Z-Wave JS Server 3.11.0) | Z-Wave integration, `ws://zwave:<port>` | Connectivity: map, re-interview, remove, lock users |
| Zigbee home | `zigbee` (built from `zigbee/`: zigpy-znp 1.1.1's Z-Stack emulator) | ZHA, radio `socket://zigbee:<port>` | Connectivity: networks, pairing |
| Voice device | `voice-device` (`voice_device.py`, HA image's Python) | Wyoming Protocol, `voice-device:<port>` | voice device with a wake word |
| IR blaster and TV | `ir-blaster` (`ir_blaster.py`, HA image's Python) | ESPHome, `ir-blaster:<port>`; then LG Infrared | infrared commands |
| Voice services | `openwakeword` (`rhasspy/wyoming-openwakeword:2.1.0`), `whisper` (`rhasspy/wyoming-whisper:3.8.1`), `piper` (`rhasspy/wyoming-piper:2.5.2`) | Wyoming, `openwakeword:10400`, `whisper:10300` (Piper only speaks for the device) | wake word, speech-to-text |
| Network speaker | `dlna-renderer` (built from `dlna_renderer/`: gmediarender 0.1 on Debian bookworm, null audio sink) | "Living room speaker", discovered over SSDP; DLNA Digital Media Renderer | playing a file from the media folder on a speaker |
| Mock-hardware page | `mock-control` (`mock_control.py`) | `http://mock-control:8080/files/<name>?mib=N`: a download site of random bytes; host port `HA_PORT_MOCKS` (`HA_PORT_FRESH + 8`) | what a person does to the hardware; a large file for a large backup |

<details>
<summary>The Z-Wave home, the Zigbee home, the voice device</summary>

- **Z-Wave:** controller plus Front door lock (Door Lock, User Credential: users and PIN codes), Hall sensor (21.5 °C, a reporting-interval setting), Kitchen plug, Porch switch (reached only through the Kitchen plug, -88 dBm), Garden light (answers its first interview, then out of range: dead). Transmit reports carry those routes, so HA's map draws them.
- **Z-Wave page actions** (`/zwave/<port>/...`): `reset` (back to the first day: restarts that home's server, HA reconnects), `quiet/<device>` (misses one ping: HA marks it dead until something talks to it), `leave/<device>` (holds its button: the next exclusion removes it), `join` (a new switch waits for the next inclusion), `devices`.
- **Zigbee:** an emulated CC26X2R1 coordinator. `/zigbee/<port>/join` puts a new On/Off light in pairing mode; it joins the next time HA permits joining, with a fresh address. HA probes the radio type for about 45 s when it is set up.
- **Voice device:** an always-streaming Wyoming satellite with no speaker; its assistant must have a wake word and speech-to-text. `/voice/<port>/speak?text=...` has Piper say "Okay Nabu", then the text, into its microphone; it answers once played (`ok: false` when HA is not listening).
- **IR blaster:** an ESPHome device (native API) with an infrared transmitter and receiver, in front of an LG TV. `/ir/<port>/press?button=power` presses the remote at the receiver; `/ir/<port>/tv` says whether the TV is on; `/ir/<port>/tv-off` switches it off at the set.
- The Zigbee emulator comes from zigpy-znp's test suite (GPL-3.0), fetched at image build and pinned by checksum, never committed.

</details>

<details>
<summary>Cost: images, caches, start time</summary>

- Images pulled once per machine: Ollama about 7 GB, Whisper and Piper about 1 GB each; `zwave` and `zigbee` build in about a minute.
- Models and voices download once per machine into volumes that `down` keeps: `ha-attest-ollama-models` (qwen3:1.7b, 1.4 GB), `ha-attest-whisper-models`, `ha-attest-piper-voices`.
- `up` pulls and loads the Ollama model; warm that adds seconds.
- An AI-powered answer takes 1 to 6 minutes on the colima VM's CPU under load; `ollama` is capped at 4 CPUs.

</details>

<details>
<summary>Running without them, and side-by-side projects</summary>

- `@sidecar` scenarios run by default. Against an instance started without the sidecars, set `ATTEST_EXCLUDE_SIDECARS=1`. Scenarios that need the local AI also carry `@ai-service`.
- The two Python announcers run on the Home Assistant image's own Python (it ships the `zeroconf` library), so no extra image is pulled.
- Host ports: the port forwarder (8196 for the default project, `HA_PORT_FRESH + 9` otherwise, or `HA_PORT_ALT`), the outside proxy (`HA_PORT_FRESH + 7`, or `HA_PORT_OUTSIDE`) and the mock page (`HA_PORT_FRESH + 8`, or `HA_PORT_MOCKS`). `attest.server.ts` passes each to ha-ui as session env (`HA_URL_READY_PORT_8196`, `HA_URL_READY_PORT_80`, `HA_URL_FRESH_PORT_8080`), and drivers ask ha-ui `origin` with that port (`originAtPort(ctx, 8196)` in `home.ts`), never building a URL from another port.
- The forwarder and the outside proxy reach the classic `ready` instance only. Their scenarios are `@restart`, so they run one at a time and always hold `ready`; the proxy also says which instance it fronts (`/__attest/proxy`), and the users driver checks it.
- Nothing trusts the outside proxy by default: Home Assistant refuses its requests (400) until a scenario adds it to the trusted proxies, and that scenario removes it again.
- The network speaker is one per project, discovered by every instance; only the media scenario sets it up.
- Every `ready` instance shares the one broker. A device announced with a retained discovery message also appears on any other instance connected to the broker; assert on the instance the scenario holds, never on a device count.

</details>

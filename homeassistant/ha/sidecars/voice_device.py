"""Voice devices for the Home Assistant BDD suite.

One "Voice device" per `ready` Home Assistant instance: a Wyoming satellite
(the protocol Home Assistant's Wyoming integration speaks to voice devices),
listening on that instance's host port inside this container, so a scenario
adds the device at voice-device:<its port> and never shares one.

The device streams its "microphone" to Home Assistant all the time, the way
an always-on satellite does, and Home Assistant listens for the wake word
the person chose for the device's assistant. The microphone hears silence
until someone speaks to the device on the mock-hardware page:

    POST /<home>/speak?text=turn on the kitchen lights

which says "okay nabu" (the wake word) and then the text, both spoken by
Piper (the piper service), into every running connection of that device.
Nothing here is Home Assistant or changes it.

Runs on the Home Assistant image's own Python (wyoming, numpy, aiohttp).
"""

from __future__ import annotations

import asyncio
import logging
import os
from functools import partial

import numpy as np
from aiohttp import web
from wyoming.audio import AudioChunk, AudioStart, AudioStop
from wyoming.client import AsyncTcpClient
from wyoming.error import Error
from wyoming.event import Event
from wyoming.info import Attribution, Describe, Info, Satellite
from wyoming.ping import Ping, Pong
from wyoming.pipeline import PipelineStage, RunPipeline
from wyoming.satellite import PauseSatellite, RunSatellite
from wyoming.server import AsyncEventHandler, AsyncServer
from wyoming.tts import Synthesize, SynthesizeVoice

logging.basicConfig(level=logging.INFO, format="%(asctime)s voice-device %(levelname)s %(message)s")
LOG = logging.getLogger("voice-device")

HOMES = [int(p) for p in os.environ.get("VOICE_DEVICES", "").split(",") if p.strip()]
CONTROL_PORT = int(os.environ.get("CONTROL_PORT", "8080"))
PIPER = os.environ.get("PIPER_URI", "tcp://piper:10200")
PIPER_VOICE = os.environ.get("PIPER_VOICE", "en_US-lessac-medium")
# What the person says first: openWakeWord's "ok_nabu" model.
WAKE_PHRASE = "Okay Nabu."

# The microphone format Home Assistant's pipeline wants: 16 kHz, 16-bit mono.
RATE = 16_000
WIDTH = 2
CHANNELS = 1
# 64 ms per chunk, sent in real time: the wake word engine and the
# end-of-speech detection both expect a live microphone's pace.
CHUNK_SAMPLES = 1_024
CHUNK_SECONDS = CHUNK_SAMPLES / RATE
SILENCE = bytes(CHUNK_SAMPLES * WIDTH)
# Pauses around the speech, in seconds: before the wake word, between it and
# the command (people pause; the pipeline needs the wake word to finish), and
# after (end-of-speech detection waits for about a second of silence).
LEAD_S, GAP_S, TAIL_S = 0.5, 0.8, 2.0
# After Home Assistant reports a pipeline error (say, the device's assistant
# has no speech-to-text yet), ask again after this long, as an always-on
# satellite does: HA itself waits for the satellite rather than retrying, and
# the person may be fixing the assistant meanwhile. Long enough not to flood
# the assistant's debug log with failed runs.
RETRY_S = 3.0
# How long speaking waits for Home Assistant to be listening to the device.
LISTEN_WAIT_S = 30.0


async def synthesize(text: str) -> np.ndarray:
    """Speak `text` with Piper and return it as 16 kHz 16-bit mono samples."""
    client = AsyncTcpClient.from_uri(PIPER)
    await client.connect()
    try:
        await client.write_event(Synthesize(text=text, voice=SynthesizeVoice(name=PIPER_VOICE)).event())
        rate, chunks = RATE, []
        while True:
            event = await asyncio.wait_for(client.read_event(), timeout=30)
            if event is None:
                raise ConnectionError("piper closed the connection")
            if AudioStart.is_type(event.type):
                rate = AudioStart.from_event(event).rate
            elif AudioChunk.is_type(event.type):
                chunks.append(AudioChunk.from_event(event).audio)
            elif AudioStop.is_type(event.type):
                break
    finally:
        await client.disconnect()
    samples = np.frombuffer(b"".join(chunks), dtype=np.int16).astype(np.float32)
    if rate != RATE and len(samples):
        positions = np.arange(0, len(samples), rate / RATE)
        samples = np.interp(positions, np.arange(len(samples)), samples)
    return samples.astype(np.int16)


def silence(seconds: float) -> np.ndarray:
    return np.zeros(int(seconds * RATE), dtype=np.int16)


class Device:
    """One home's voice device: its connections and what its microphone will hear next."""

    def __init__(self, home: int) -> None:
        self.home = home
        self.connections: set[Connection] = set()

    def info(self) -> Info:
        return Info(
            satellite=Satellite(
                name="Voice device",
                description="A voice device on the home network (mock)",
                attribution=Attribution(name="attest-example-homeassistant", url=""),
                installed=True,
                version="1.0.0",
            )
        )

    async def speak(self, text: str) -> dict:
        # Home Assistant (re)connects a satellite a few seconds after it is
        # added or its assistant changes; wait for it to listen, as a person
        # waits for a device to wake up before talking to it.
        deadline = asyncio.get_running_loop().time() + LISTEN_WAIT_S
        while not any(c.streaming for c in self.connections) and asyncio.get_running_loop().time() < deadline:
            await asyncio.sleep(0.5)
        streaming = [c for c in self.connections if c.streaming]
        if not streaming:
            return {"ok": False, "reason": "the voice device is not set up in Home Assistant (nobody is listening)"}
        wake, command = await synthesize(WAKE_PHRASE), await synthesize(text)
        audio = np.concatenate([silence(LEAD_S), wake, silence(GAP_S), command, silence(TAIL_S)]).tobytes()
        done = [connection.say(audio) for connection in streaming]
        await asyncio.gather(*done)
        seconds = round(len(audio) / WIDTH / RATE, 1)
        LOG.info("spoke home=%s text=%r seconds=%s connections=%s", self.home, text, seconds, len(streaming))
        return {"ok": True, "said": f"{WAKE_PHRASE} {text}", "seconds": seconds, "connections": len(streaming)}


class Connection(AsyncEventHandler):
    """Home Assistant's connection to a device: runs the satellite while HA asks it to."""

    def __init__(self, device: Device, *args, **kwargs) -> None:
        super().__init__(*args, **kwargs)
        self.device = device
        self.streaming = False
        self.pending: asyncio.Queue[tuple[bytes, asyncio.Future]] = asyncio.Queue()
        self.task: asyncio.Task | None = None
        device.connections.add(self)
        LOG.info("Home Assistant connected home=%s", device.home)

    async def handle_event(self, event: Event) -> bool:
        if Describe.is_type(event.type):
            await self.write_event(self.device.info().event())
        elif RunSatellite.is_type(event.type):
            if self.task is None:
                self.task = asyncio.create_task(self.stream())
        elif PauseSatellite.is_type(event.type):
            await self.stop_streaming()
        elif Ping.is_type(event.type):
            await self.write_event(Pong(text=Ping.from_event(event).text).event())
        elif Error.is_type(event.type) and self.streaming:
            LOG.info("pipeline error home=%s: %s", self.device.home, Error.from_event(event).text)
            asyncio.get_running_loop().call_later(RETRY_S, lambda: asyncio.ensure_future(self.listen_again()))
        return True

    async def listen_again(self) -> None:
        if self.streaming:
            await self.write_event(LISTEN.event())

    async def disconnect(self) -> None:
        await self.stop_streaming()
        self.device.connections.discard(self)
        LOG.info("Home Assistant disconnected home=%s", self.device.home)

    async def stop_streaming(self) -> None:
        self.streaming = False
        if self.task is not None:
            self.task.cancel()
            self.task = None

    def say(self, audio: bytes) -> asyncio.Future:
        finished = asyncio.get_running_loop().create_future()
        self.pending.put_nowait((audio, finished))
        return finished

    async def stream(self) -> None:
        """An always-on microphone: ask HA to listen for the wake word, then stream."""
        try:
            await self.write_event(LISTEN.event())
            await self.write_event(AudioStart(rate=RATE, width=WIDTH, channels=CHANNELS).event())
            self.streaming = True
            loop = asyncio.get_running_loop()
            next_at = loop.time()
            speech, finished, offset = b"", None, 0
            while True:
                if not speech and not self.pending.empty():
                    speech, finished = self.pending.get_nowait()
                    offset = 0
                if speech:
                    chunk = speech[offset : offset + len(SILENCE)].ljust(len(SILENCE), b"\0")
                    offset += len(SILENCE)
                    if offset >= len(speech):
                        speech = b""
                        if finished and not finished.done():
                            finished.set_result(True)
                else:
                    chunk = SILENCE
                await self.write_event(AudioChunk(rate=RATE, width=WIDTH, channels=CHANNELS, audio=chunk).event())
                next_at += CHUNK_SECONDS
                await asyncio.sleep(max(0.0, next_at - loop.time()))
        except (ConnectionError, asyncio.CancelledError):
            self.streaming = False
            if finished and not finished.done():
                finished.set_result(False)


# Listen for the wake word, then hear the command and carry it out; start
# over after. It ends at the command, not a spoken answer: the device has no
# speaker, so its assistant needs no text-to-speech.
LISTEN = RunPipeline(start_stage=PipelineStage.WAKE, end_stage=PipelineStage.HANDLE, restart_on_end=True)

DEVICES: dict[int, Device] = {}


async def speak(request: web.Request) -> web.Response:
    device = DEVICES.get(int(request.match_info["home"]))
    if device is None:
        return web.json_response({"ok": False, "reason": "no voice device for that port"}, status=404)
    text = request.query.get("text", "").strip()
    if not text:
        return web.json_response({"ok": False, "reason": "say what? (?text=...)"}, status=400)
    try:
        return web.json_response(await device.speak(text))
    except (OSError, asyncio.TimeoutError) as error:
        return web.json_response({"ok": False, "reason": f"could not speak: {error}"}, status=502)


async def state(request: web.Request) -> web.Response:
    device = DEVICES.get(int(request.match_info["home"]))
    if device is None:
        return web.json_response({"ok": False, "reason": "no voice device for that port"}, status=404)
    return web.json_response({"ok": True, "connections": len(device.connections), "streaming": sum(c.streaming for c in device.connections)})


async def healthz(_request: web.Request) -> web.Response:
    return web.json_response({"ok": True, "devices": HOMES})


async def main() -> None:
    servers = []
    for home in HOMES:
        device = DEVICES[home] = Device(home)
        server = AsyncServer.from_uri(f"tcp://0.0.0.0:{home}")
        servers.append(asyncio.create_task(server.run(partial(Connection, device))))
        LOG.info("voice device listening home=%s", home)
    app = web.Application()
    app.add_routes([web.post("/{home}/speak", speak), web.get("/{home}/devices", state), web.get("/healthz", healthz)])
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    await web.TCPSite(runner, "0.0.0.0", CONTROL_PORT).start()
    await asyncio.gather(*servers)


if __name__ == "__main__":
    asyncio.run(main())

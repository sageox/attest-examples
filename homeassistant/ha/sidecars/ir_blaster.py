"""IR blasters for the Home Assistant BDD suite, and the TV in front of each.

One "IR Blaster" per `ready` Home Assistant instance: an ESPHome device with an
infrared transmitter and receiver, speaking ESPHome's native API (plaintext)
on that instance's host port inside this container. Home Assistant adds it
with its own ESPHome integration at ir-blaster:<port>, exactly as it would a
real ESPHome IR proxy, and nothing in Home Assistant changes.

In front of each blaster stands an LG TV with its original remote:

    POST /<home>/press?button=power   the remote's button is pressed, pointed at
                                      the receiver: it hears that NEC frame (the
                                      TV, out of the remote's line, does not)
    POST /<home>/tv-off               someone switches the TV off at the set
    GET  /<home>/tv                   whether the TV is on, from the commands
                                      the transmitter sent it (LG NEC codes)

Runs on the Home Assistant image's own Python: its aioesphomeapi protobufs
and infrared-protocols (the LG codes Home Assistant's LG Infrared uses).
"""

from __future__ import annotations

import asyncio
import logging
import os

from aioesphomeapi import api_pb2 as pb
from aioesphomeapi.core import MESSAGE_TYPE_TO_PROTO
from aiohttp import web
from infrared_protocols.codes.lg.tv import LG_ADDRESS, LGTVCode
from infrared_protocols.commands.nec import NECCommand

logging.basicConfig(level=logging.INFO, format="%(asctime)s ir-blaster %(levelname)s %(message)s")
LOG = logging.getLogger("ir-blaster")

HOMES = [int(p) for p in os.environ.get("IR_BLASTERS", "").split(",") if p.strip()]
CONTROL_PORT = int(os.environ.get("CONTROL_PORT", "8080"))
PROTO_TO_TYPE = {cls: number for number, cls in MESSAGE_TYPE_TO_PROTO.items()}
TRANSMITTER_KEY, RECEIVER_KEY = 1001, 1002
CAP_TRANSMITTER, CAP_RECEIVER = 1 << 0, 1 << 1
# ESPHome API version this mock answers as (what HA 2026.11 negotiates).
API_VERSION = (1, 19)
# What the LG TV does with each code it understands; anything else leaves it as it was.
TV_POWER = {"POWER": None, "POWER_ON": True, "POWER_OFF": False}
# How long a button press waits for Home Assistant to be connected.
CONNECT_WAIT_S = 30.0


def encode_varint(value: int) -> bytes:
    out = bytearray()
    while True:
        byte = value & 0x7F
        value >>= 7
        if value:
            out.append(byte | 0x80)
        else:
            out.append(byte)
            return bytes(out)


async def read_varint(reader: asyncio.StreamReader) -> int:
    shift = result = 0
    while True:
        byte = (await reader.readexactly(1))[0]
        result |= (byte & 0x7F) << shift
        if not byte & 0x80:
            return result
        shift += 7


def lg_code(timings: list[int]) -> str | None:
    """The LG TV code these raw timings carry, if they are one."""
    nec = NECCommand.from_raw_timings(timings)
    if nec is None or nec.address != LG_ADDRESS:
        return None
    try:
        return LGTVCode(nec.command).name
    except ValueError:
        return None


class Blaster:
    """One home's IR blaster, and the TV its transmitter points at."""

    def __init__(self, home: int) -> None:
        self.home = home
        self.connections: set[Connection] = set()
        self.tv_on = False
        self.sent: list[str] = []
        # Stable per home, so Home Assistant keeps the same device across restarts.
        self.mac = f"AA:BB:CC:00:{home >> 8 & 0xFF:02X}:{home & 0xFF:02X}"

    def heard(self, timings: list[int]) -> str | None:
        code = lg_code(timings)
        self.sent.append(code or "unknown")
        if code in TV_POWER:
            wanted = TV_POWER[code]
            self.tv_on = (not self.tv_on) if wanted is None else wanted
        LOG.info("transmitted home=%s code=%s tv_on=%s", self.home, code, self.tv_on)
        return code


class Connection:
    """Home Assistant's ESPHome connection to one blaster."""

    def __init__(self, blaster: Blaster, reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        self.blaster = blaster
        self.reader = reader
        self.writer = writer

    def send(self, message) -> None:
        payload = message.SerializeToString()
        self.writer.write(b"\x00" + encode_varint(len(payload)) + encode_varint(PROTO_TO_TYPE[type(message)]) + payload)

    def handle(self, message) -> bool:
        """Answer one request; False closes the connection."""
        name = type(message).__name__
        if name == "HelloRequest":
            self.send(pb.HelloResponse(api_version_major=API_VERSION[0], api_version_minor=API_VERSION[1], server_info="ir-blaster mock", name="ir-blaster"))
        elif name == "DeviceInfoRequest":
            self.send(
                pb.DeviceInfoResponse(
                    uses_password=False,
                    name="ir-blaster",
                    friendly_name="IR Blaster",
                    mac_address=self.blaster.mac,
                    esphome_version="2026.10.2",
                    compilation_time="Nov  1 2026, 00:00:00",
                    model="host",
                    manufacturer="attest-example-homeassistant",
                    api_encryption_supported=False,
                )
            )
        elif name == "ListEntitiesRequest":
            self.send(pb.ListEntitiesInfraredResponse(object_id="ir_transmitter", key=TRANSMITTER_KEY, name="IR Transmitter", capabilities=CAP_TRANSMITTER))
            self.send(pb.ListEntitiesInfraredResponse(object_id="ir_receiver", key=RECEIVER_KEY, name="IR Receiver", capabilities=CAP_RECEIVER, receiver_frequency=38_000))
            self.send(pb.ListEntitiesDoneResponse())
        elif name == "DeviceCapabilitiesRequest":
            self.send(pb.DeviceCapabilitiesResponse())
        elif name == "PingRequest":
            self.send(pb.PingResponse())
        elif name == "DisconnectRequest":
            self.send(pb.DisconnectResponse())
            return False
        elif name == "InfraredRFTransmitRawTimingsRequest":
            self.blaster.heard(list(message.timings))
            self.send(pb.InfraredRFTransmitCompleteResponse(device_id=message.device_id, key=message.key, success=True))
        # Subscriptions (states, logs, HA states and actions) and time need no reply.
        return True

    async def run(self) -> None:
        self.blaster.connections.add(self)
        LOG.info("Home Assistant connected home=%s", self.blaster.home)
        try:
            while True:
                if (await self.reader.readexactly(1))[0] != 0x00:
                    return  # not the plaintext native API
                length = await read_varint(self.reader)
                message_type = await read_varint(self.reader)
                payload = await self.reader.readexactly(length)
                proto = MESSAGE_TYPE_TO_PROTO.get(message_type)
                if proto is None:
                    continue
                message = proto()
                message.ParseFromString(payload)
                keep_open = self.handle(message)
                await self.writer.drain()
                if not keep_open:
                    return
        except (asyncio.IncompleteReadError, ConnectionResetError):
            pass
        finally:
            self.blaster.connections.discard(self)
            self.writer.close()
            LOG.info("Home Assistant disconnected home=%s", self.blaster.home)


BLASTERS: dict[int, Blaster] = {}


def blaster_for(request: web.Request) -> Blaster | None:
    return BLASTERS.get(int(request.match_info["home"]))


async def press(request: web.Request) -> web.Response:
    blaster = blaster_for(request)
    if blaster is None:
        return web.json_response({"ok": False, "reason": "no IR blaster for that port"}, status=404)
    button = request.query.get("button", "").strip().upper().replace(" ", "_")
    if button not in LGTVCode.__members__:
        return web.json_response({"ok": False, "reason": f"the LG remote has no button {button!r}"}, status=400)
    timings = NECCommand(address=LG_ADDRESS, command=LGTVCode[button].value, modulation=38_000).get_raw_timings()
    # Home Assistant reconnects to an ESPHome device on its own after a
    # restart of either side; give it the time that takes before pressing.
    deadline = asyncio.get_running_loop().time() + CONNECT_WAIT_S
    while not blaster.connections and asyncio.get_running_loop().time() < deadline:
        await asyncio.sleep(0.5)
    for connection in list(blaster.connections):
        connection.send(pb.InfraredRFReceiveEvent(key=RECEIVER_KEY, timings=timings))
        await connection.writer.drain()
    heard_by = len(blaster.connections)
    LOG.info("remote pressed home=%s button=%s heard_by=%s", blaster.home, button, heard_by)
    return web.json_response({"ok": heard_by > 0, "button": button, "heardBy": heard_by})


async def tv(request: web.Request) -> web.Response:
    blaster = blaster_for(request)
    if blaster is None:
        return web.json_response({"ok": False, "reason": "no IR blaster for that port"}, status=404)
    return web.json_response({"ok": True, "on": blaster.tv_on, "received": blaster.sent[-10:]})


async def tv_off(request: web.Request) -> web.Response:
    blaster = blaster_for(request)
    if blaster is None:
        return web.json_response({"ok": False, "reason": "no IR blaster for that port"}, status=404)
    blaster.tv_on = False
    return web.json_response({"ok": True, "on": False})


async def healthz(_request: web.Request) -> web.Response:
    return web.json_response({"ok": True, "blasters": HOMES})


async def main() -> None:
    for home in HOMES:
        blaster = BLASTERS[home] = Blaster(home)
        await asyncio.start_server(lambda r, w, b=blaster: Connection(b, r, w).run(), "0.0.0.0", home)
        LOG.info("IR blaster listening home=%s", home)
    app = web.Application()
    app.add_routes([web.post("/{home}/press", press), web.get("/{home}/tv", tv), web.post("/{home}/tv-off", tv_off), web.get("/healthz", healthz)])
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    await web.TCPSite(runner, "0.0.0.0", CONTROL_PORT).start()
    await asyncio.Event().wait()


if __name__ == "__main__":
    asyncio.run(main())

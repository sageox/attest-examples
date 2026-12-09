"""Mock Zigbee networks for the Home Assistant BDD suite.

One emulated Zigbee coordinator per `ready` Home Assistant instance, which
Home Assistant's own Zigbee integration (ZHA) joins as a network radio at
socket://zigbee:<that instance's host port>, radio type ZNP. The coordinator
is the Z-Stack (ZNP) emulator zigpy-znp ships for its own tests
(tests/conftest.py, fetched at image build); this file adds the devices.

Why one coordinator per instance: the emulator keeps its network in memory,
and pairing or removing a device on a shared one would show up in another
scenario's home. Named by port, like the Z-Wave mock (zwave/networks.mjs).

Devices are On/Off lights. A person puts one in pairing mode (POST
/<home>/join) and the next time Home Assistant opens the network for new
devices it joins, with a fresh address, so every pairing is a new device.
Removing a device in Home Assistant makes it leave the network.

Control API on CONTROL_PORT (reached through mock-control):
    POST /<home>/join     a new light waits in pairing mode
    GET  /<home>/devices  what is on the network
    GET  /healthz
"""

from __future__ import annotations

import asyncio
import importlib.util
import itertools
import logging
import os
import struct
import sys
import types
from dataclasses import dataclass, field

from aiohttp import web

# conftest.py uses pytest only for fixture decorators; stub what it touches.
_pytest = types.ModuleType("pytest")
_pytest.fixture = lambda *a, **k: (a[0] if a and callable(a[0]) else (lambda f: f))
_pytest.fail = lambda msg: logging.getLogger("zigbee-mock").error("emulator: %s", msg)
_pytest.mark = types.SimpleNamespace(filterwarnings=lambda *a, **k: None)
sys.modules["pytest"] = _pytest

_spec = importlib.util.spec_from_file_location("znp_conftest", os.environ.get("ZNP_CONFTEST", "/opt/znp/tests/conftest.py"))
cf = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(cf)

import zigpy.types as zt  # noqa: E402
import zigpy.zdo.types as zdo_t  # noqa: E402
import zigpy_znp.commands as c  # noqa: E402
import zigpy_znp.types as t  # noqa: E402
from zigpy_znp.uart import ZnpMtProtocol  # noqa: E402

logging.basicConfig(level=logging.WARNING, format="%(asctime)s %(name)s %(levelname)s %(message)s")
LOG = logging.getLogger("zigbee-mock")
LOG.setLevel(logging.INFO)

CONTROL_PORT = int(os.environ.get("CONTROL_PORT", "8080"))
HOMES = [int(p) for p in os.environ.get("ZIGBEE_NETWORKS", "").split(",") if p.strip()]
# Seconds after Home Assistant opens the network before the waiting light
# announces itself: long enough that ZHA's "searching" screen is up.
JOIN_DELAY_S = 1.0

ENDPOINT = 1
IN_CLUSTERS = [0x0000, 0x0003, 0x0004, 0x0005, 0x0006]  # basic, identify, groups, scenes, on/off


def _zcl_string(value: str) -> bytes:
    return bytes([len(value)]) + value.encode()


@dataclass
class Light:
    nwk: int
    ieee: t.EUI64
    on: bool = False
    attributes: dict = field(default_factory=dict)

    def __post_init__(self) -> None:
        # (cluster, attribute) -> (ZCL type, encoded value)
        self.attributes = {
            (0x0000, 0x0000): (0x20, b"\x08"),  # ZCL version
            (0x0000, 0x0001): (0x20, b"\x01"),  # application version
            (0x0000, 0x0004): (0x42, _zcl_string("Attest")),  # manufacturer
            (0x0000, 0x0005): (0x42, _zcl_string("Mock light")),  # model
            (0x0000, 0x0007): (0x30, b"\x01"),  # power source: mains
            (0x0000, 0x4000): (0x42, _zcl_string("1.0.0")),  # software build
        }


class Coordinator(cf.ResetLaunchpadCC26X2R1):
    """zigpy-znp's emulated CC26X2R1 coordinator, routing traffic for mock lights."""

    def __init__(self, home: int, *args, **kwargs) -> None:
        super().__init__(*args, **kwargs)
        self.home = home
        self.lights: dict[int, Light] = {}
        self.waiting = 0  # lights in pairing mode
        self._serial = itertools.count(1)

    # --- pairing -------------------------------------------------------------

    @cf.reply_to(c.ZDO.MgmtPermitJoinReq.Req(AddrMode=t.AddrMode.NWK, Dst=0x0000, partial=True))
    @cf.reply_to(c.ZDO.MgmtPermitJoinReq.Req(AddrMode=t.AddrMode.Broadcast, Dst=0xFFFC, partial=True))
    def permit_join(self, request):
        # The emulator only acknowledges; a light waiting in pairing mode
        # joins once the network is open, as a real one would.
        if request.Duration and self.waiting:
            self.waiting -= 1
            asyncio.get_running_loop().call_later(JOIN_DELAY_S, self.join_new_light)
        return [
            c.ZDO.MgmtPermitJoinReq.Rsp(Status=t.Status.SUCCESS),
            c.ZDO.MgmtPermitJoinRsp.Callback(Src=0x0000, Status=t.ZDOStatus.SUCCESS),
        ]

    def join_new_light(self) -> None:
        n = next(self._serial)
        # Unique per home and per pairing: the home port in the address keeps
        # two homes' lights apart in logs; n makes each pairing a new device.
        ieee = t.EUI64.convert(f"00:12:4b:00:{self.home >> 8 & 0xFF:02x}:{self.home & 0xFF:02x}:{n >> 8 & 0xFF:02x}:{n & 0xFF:02x}")
        light = Light(nwk=0x1000 + n, ieee=ieee)
        self.lights[light.nwk] = light
        self.send(c.ZDO.TCDevInd.Callback(SrcNwk=light.nwk, SrcIEEE=light.ieee, ParentNwk=0x0000))
        _names, types_ = zdo_t.CLUSTERS[zdo_t.ZDOCmd.Device_annce]
        self.send(
            c.ZDO.MsgCbIncoming.Callback(
                Src=light.nwk,
                IsBroadcast=t.Bool.true,
                ClusterId=zdo_t.ZDOCmd.Device_annce,
                SecurityUse=0,
                TSN=0x40 + (n & 0x3F),
                MacDst=0xFFFF,
                Data=t.Bytes(zt.serialize([light.nwk, light.ieee, 0x8E], types_)),
            )
        )
        LOG.info("light joined home=%s nwk=0x%04x ieee=%s", self.home, light.nwk, light.ieee)

    # --- ZDO requests addressed to a light ------------------------------------

    def _zdo_reply(self, req, nwk: int, rsp_id: int, values: list):
        _names, types_ = zdo_t.CLUSTERS[rsp_id]
        return [
            c.ZDO.MsgCbIncoming.Callback(
                Src=nwk,
                IsBroadcast=t.Bool.false,
                ClusterId=rsp_id,
                SecurityUse=0,
                TSN=req.Data[0],
                MacDst=0x0000,
                Data=t.Bytes(zt.serialize(values, types_)),
            )
        ]

    def on_zdo_node_desc_req(self, req, NWKAddrOfInterest):
        if NWKAddrOfInterest not in self.lights:
            return super().on_zdo_node_desc_req(req, NWKAddrOfInterest)
        descriptor = zdo_t.NodeDescriptor(
            logical_type=zdo_t.LogicalType.Router,
            complex_descriptor_available=0,
            user_descriptor_available=0,
            reserved=0,
            aps_flags=0,
            frequency_band=zdo_t.NodeDescriptor.FrequencyBand.Freq2400MHz,
            mac_capability_flags=0x8E,
            manufacturer_code=0x1234,
            maximum_buffer_size=82,
            maximum_incoming_transfer_size=82,
            server_mask=0x2C00,
            maximum_outgoing_transfer_size=82,
            descriptor_capability_field=0,
        )
        return self._zdo_reply(req, NWKAddrOfInterest, 0x8002, [zdo_t.Status.SUCCESS, NWKAddrOfInterest, descriptor])

    def on_zdo_active_ep_req(self, req, NWKAddrOfInterest):
        if NWKAddrOfInterest not in self.lights:
            return super().on_zdo_active_ep_req(req, NWKAddrOfInterest)
        return self._zdo_reply(req, NWKAddrOfInterest, 0x8005, [zdo_t.Status.SUCCESS, NWKAddrOfInterest, [ENDPOINT]])

    def on_zdo_simple_desc_req(self, req, NWKAddrOfInterest, EndPoint):
        if NWKAddrOfInterest not in self.lights:
            return super().on_zdo_simple_desc_req(req, NWKAddrOfInterest, EndPoint)
        descriptor = zdo_t.SizePrefixedSimpleDescriptor(
            endpoint=ENDPOINT,
            profile=0x0104,  # Home Automation
            device_type=0x0100,  # On/Off light
            device_version=1,
            input_clusters=IN_CLUSTERS,
            output_clusters=[],
        )
        return self._zdo_reply(req, NWKAddrOfInterest, 0x8004, [zdo_t.Status.SUCCESS, NWKAddrOfInterest, descriptor])

    def _target(self, req) -> int:
        return req.DstAddrModeAddress.address

    def on_zdo_bind_req(self, req, SrcAddress, SrcEndpoint, ClusterID, DstAddress):
        return self._zdo_reply(req, self._target(req), 0x8021, [zdo_t.Status.SUCCESS])

    def on_zdo_unbind_req(self, req, SrcAddress, SrcEndpoint, ClusterID, DstAddress):
        return self._zdo_reply(req, self._target(req), 0x8022, [zdo_t.Status.SUCCESS])

    def on_zdo_mgmt_lqi_req(self, req, StartIndex):
        return self._zdo_reply(req, self._target(req), 0x8031, [zdo_t.Status.NOT_SUPPORTED, None])

    def on_zdo_mgmt_rtg_req(self, req, StartIndex):
        return self._zdo_reply(req, self._target(req), 0x8032, [zdo_t.Status.NOT_SUPPORTED, None])

    def on_zdo_mgmt_leave_req(self, req, DeviceAddress, Options):
        light = self.lights.pop(self._target(req), None)
        if light is None:
            return self._zdo_reply(req, self._target(req), 0x8034, [zdo_t.Status.NOT_SUPPORTED])
        LOG.info("light left home=%s nwk=0x%04x", self.home, light.nwk)
        return self._zdo_reply(req, light.nwk, 0x8034, [zdo_t.Status.SUCCESS]) + [
            c.ZDO.LeaveInd.Callback(NWK=light.nwk, IEEE=light.ieee, Request=t.Bool.false, Remove=t.Bool.false, Rejoin=t.Bool.false)
        ]

    @cf.reply_to(c.ZDO.ExtRouteDisc.Req(partial=True))
    def route_disc(self, req):
        return c.ZDO.ExtRouteDisc.Rsp(Status=t.Status.SUCCESS)

    # --- ZCL to a light ---------------------------------------------------------

    @cf.reply_to(c.AF.DataRequestExt.Req(partial=True))
    def on_zcl_request(self, req):
        if req.DstEndpoint == 0:
            return None  # ZDO: on_zdo_request answers it
        confirm = [
            c.AF.DataRequestExt.Rsp(Status=t.Status.SUCCESS),
            c.AF.DataConfirm.Callback(Status=t.Status.SUCCESS, Endpoint=req.SrcEndpoint, TSN=req.TSN),
        ]
        light = self.lights.get(req.DstAddrModeAddress.address) if req.DstAddrModeAddress.mode == t.AddrMode.NWK else None
        if light is None:
            return confirm
        reply = zcl_reply(light, req.ClusterId, bytes(req.Data))
        if reply is None:
            return confirm
        return confirm + [
            c.AF.IncomingMsg.Callback(
                GroupId=0x0000,
                ClusterId=req.ClusterId,
                SrcAddr=light.nwk,
                SrcEndpoint=req.DstEndpoint,
                DstEndpoint=req.SrcEndpoint,
                WasBroadcast=t.Bool.false,
                LQI=200,
                SecurityUse=t.Bool.false,
                TimeStamp=0,
                TSN=0,
                Data=t.ShortBytes(reply),
                MacSrcAddr=light.nwk,
                MsgResultRadius=0,
            )
        ]


def zcl_reply(light: Light, cluster: int, data: bytes) -> bytes | None:
    """Answer a ZCL frame the way an On/Off light does (ZCL spec 2.4)."""
    control = data[0]
    manufacturer_specific = bool(control & 0x04)
    offset = 3 if manufacturer_specific else 1
    sequence, command = data[offset], data[offset + 1]
    payload = data[offset + 2 :]
    # Server-to-client, disable default response; keep the manufacturer code.
    header = bytes([0x18 | (0x04 if manufacturer_specific else 0)]) + (data[1:3] if manufacturer_specific else b"") + bytes([sequence])
    cluster_specific = control & 0x03
    if not cluster_specific and command == 0x00:  # Read Attributes
        records = b""
        for (attribute,) in struct.iter_unpack("<H", payload[: len(payload) // 2 * 2]):
            if cluster == 0x0006 and attribute == 0x0000:
                records += struct.pack("<HBB", attribute, 0x00, 0x10) + bytes([light.on])
            elif (cluster, attribute) in light.attributes and not manufacturer_specific:
                zcl_type, value = light.attributes[(cluster, attribute)]
                records += struct.pack("<HBB", attribute, 0x00, zcl_type) + value
            else:
                records += struct.pack("<HB", attribute, 0x86)  # UNSUPPORTED_ATTRIBUTE
        return header + b"\x01" + records
    if not cluster_specific and command == 0x06:  # Configure Reporting
        return header + b"\x07\x00"
    if cluster_specific and cluster == 0x0006 and command in (0x00, 0x01, 0x02):  # off, on, toggle
        light.on = {0x00: False, 0x01: True, 0x02: not light.on}[command]
        return header + bytes([0x0B, command, 0x00])  # Default Response: SUCCESS
    if control & 0x10:  # the sender asked for no default response
        return None
    return header + bytes([0x0B, command, 0x81 if not cluster_specific else 0x00])


COORDINATORS: dict[int, Coordinator] = {}


async def start_home(home: int) -> None:
    coordinator = Coordinator(home, cf.config_for_port_path(cf.FAKE_SERIAL_PORT))
    coordinator._uart = None
    COORDINATORS[home] = coordinator

    def connection():
        LOG.info("ZHA connected home=%s", home)
        protocol = ZnpMtProtocol(coordinator)
        coordinator._uart = protocol
        return protocol

    await asyncio.get_running_loop().create_server(connection, "0.0.0.0", home)
    LOG.info("coordinator listening home=%s port=%s", home, home)


async def join(request: web.Request) -> web.Response:
    coordinator = COORDINATORS.get(int(request.match_info["home"]))
    if coordinator is None:
        return web.json_response({"ok": False, "reason": "no Zigbee network for that port"}, status=404)
    coordinator.waiting += 1
    return web.json_response({"ok": True, "waiting": coordinator.waiting, "connected": coordinator._uart is not None})


async def devices(request: web.Request) -> web.Response:
    coordinator = COORDINATORS.get(int(request.match_info["home"]))
    if coordinator is None:
        return web.json_response({"ok": False, "reason": "no Zigbee network for that port"}, status=404)
    lights = [{"ieee": str(light.ieee), "nwk": f"0x{light.nwk:04x}", "on": light.on} for light in coordinator.lights.values()]
    return web.json_response({"ok": True, "devices": lights, "waiting": coordinator.waiting})


async def healthz(_request: web.Request) -> web.Response:
    return web.json_response({"ok": True, "networks": HOMES})


async def main() -> None:
    for home in HOMES:
        await start_home(home)
    app = web.Application()
    app.add_routes([web.post("/{home}/join", join), web.get("/{home}/devices", devices), web.get("/healthz", healthz)])
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    await web.TCPSite(runner, "0.0.0.0", CONTROL_PORT).start()
    LOG.info("control API listening port=%s homes=%s", CONTROL_PORT, HOMES)
    await asyncio.Event().wait()


if __name__ == "__main__":
    asyncio.run(main())

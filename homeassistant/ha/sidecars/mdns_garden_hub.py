# Announces "Garden hub" as an unpaired HomeKit accessory (_hap._tcp) on the
# Docker network, so Home Assistant's zeroconf discovery can find it.
import asyncio
import socket

from zeroconf import IPVersion
from zeroconf.asyncio import AsyncServiceInfo, AsyncZeroconf


async def main() -> None:
    ip = socket.gethostbyname(socket.gethostname())
    info = AsyncServiceInfo(
        "_hap._tcp.local.",
        "Garden hub._hap._tcp.local.",
        addresses=[socket.inet_aton(ip)],
        port=51826,
        properties={"id": "1A:2B:3C:4D:5E:6F", "md": "Garden hub", "c#": "1", "s#": "1", "ff": "0", "ci": "2", "sf": "1", "pv": "1.1"},
        server="garden-hub.local.",
    )
    zc = AsyncZeroconf(ip_version=IPVersion.V4Only)
    await zc.async_register_service(info)
    print(f"announced Garden hub at {ip}", flush=True)
    while True:
        await asyncio.sleep(3600)


asyncio.run(main())

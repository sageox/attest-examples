# Sends a DHCPREQUEST for "shed-sensor" every 30 s, the way a device renewing
# its lease does, so Home Assistant's DHCP watcher (which only reads REQUEST
# packets) records it. Nothing answers; the request itself is the point.
import os
import socket
import struct
import time

HOSTNAME = os.environ.get("DHCP_HOSTNAME", "shed-sensor").encode()
MAC = bytes.fromhex(os.environ.get("DHCP_MAC", "02:42:5e:d0:00:01").replace(":", ""))


def packet(ip: bytes) -> bytes:
    header = struct.pack("!BBBBIHH4s4s4s4s16s64s128s", 1, 1, 6, 0, 0x5EED, 0, 0x8000,
                         b"\0" * 4, b"\0" * 4, b"\0" * 4, b"\0" * 4, MAC.ljust(16, b"\0"), b"\0" * 64, b"\0" * 128)
    options = b"\x63\x82\x53\x63"  # magic cookie
    options += bytes([53, 1, 3])  # DHCPREQUEST
    options += bytes([50, 4]) + ip  # requested address
    options += bytes([12, len(HOSTNAME)]) + HOSTNAME
    options += bytes([61, 7, 1]) + MAC
    options += bytes([55, 4, 1, 3, 6, 15])
    return header + options + b"\xff"


ip = socket.inet_aton(socket.gethostbyname(socket.gethostname()))
sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
sock.bind(("", 68))
while True:
    sock.sendto(packet(ip), ("255.255.255.255", 67))
    print("sent DHCPREQUEST for", HOSTNAME.decode(), flush=True)
    time.sleep(30)

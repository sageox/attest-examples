#!/bin/sh
# Healthy = the device description is served and names this device.
#
# Asks at the container's own address, not 127.0.0.1: libupnp binds its web
# server to the one interface it advertises on, so loopback is refused even
# while the renderer is fully up. `hostname -i` is that address on the
# single network a compose project gives this service.
set -eu

address="$(hostname -i | cut -d' ' -f1)"
curl -fsS --max-time 3 "http://${address}:${DLNA_PORT}/description.xml" \
  | grep -q "<UDN>uuid:${DLNA_UUID}</UDN>"

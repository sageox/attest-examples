#!/bin/sh
# Starts the renderer. Everything that identifies the device comes from the
# DLNA_* variables the Dockerfile sets, so compose can override one without
# repeating the rest.
set -eu

# --gstout-audiopipe takes a gst-launch description, which --gstout-audiosink
# cannot: it only names an element, and a bare fakesink does not wait for the
# clock (sync=false). Measured: an 8 s clip went PLAYING to STOPPED in 0.05 s.
# HA would read `playing`, then `idle` an instant later, and no scenario could
# observe it. sync=true makes the sink render each buffer at its presentation time: the
# transport stays PLAYING for the length of the file and position advances in
# real time, as it would on a speaker.
#
# --mime-filter audio: advertise audio types only. This is a speaker, so HA
# offers it audio and never video, and there is no video sink to configure.
#
# --logfile stdout: container logs; the default is a file nobody reads.
set -- gmediarender \
  --logfile stdout \
  --friendly-name "${DLNA_FRIENDLY_NAME}" \
  --uuid "${DLNA_UUID}" \
  --port "${DLNA_PORT}" \
  --mime-filter audio \
  --gstout-audiopipe 'fakesink sync=true'

# libupnp advertises on the first interface it finds, right with one network.
# A container attached to several should name the one Home Assistant is on.
if [ -n "${DLNA_INTERFACE:-}" ]; then
  set -- "$@" --interface-name "${DLNA_INTERFACE}"
fi

# exec: gmediarender becomes PID 1 and receives docker's SIGTERM itself, so it
# sends its SSDP byebye and stops at once instead of after the kill timeout.
exec "$@"

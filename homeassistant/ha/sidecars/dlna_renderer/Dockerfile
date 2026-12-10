# A DLNA/UPnP Digital Media Renderer ("Living room speaker") for Home Assistant's
# DLNA Digital Media Renderer integration (dlna_dmr). It is a real renderer,
# gmediarender (gmrender-resurrect) on GStreamer, not a scripted stand-in: HA
# discovers it over SSDP, reads its description, sends SetAVTransportURI + Play
# over SOAP and subscribes to its LastChange events, all answered by the same
# code a real speaker runs. Only the sound card is missing: the audio goes to a
# clock-paced null sink (see entrypoint.sh).
#
# Pinned for replay, like the other sidecars: the base by dated tag AND digest,
# gmediarender by exact Debian version, the GStreamer plugin sets by upstream
# series. The plugin sets float within 1.22.0-* on purpose: Debian drops a
# superseded +debXXuN revision from the mirror, so an exact pin would stop
# building the day a security fix lands, while the 1.22.0 series (the decoders
# that matter) never changes under bookworm. The resolved versions are printed
# in the build log and written to /usr/share/dlna-renderer-packages.txt.
FROM debian:bookworm-20261104-slim@sha256:734a72b3d6142a71993b4bc580ca01d8ca687f77a2c422d96a961d3376b179bc

# gstreamer1.0-plugins-base  playbin/decodebin, Ogg + Vorbis + Opus
# gstreamer1.0-plugins-good  WAV (wavparse, what the BDD fixture is), FLAC, MP3 framing
# gstreamer1.0-plugins-ugly  MP3 decoding (mpg123audiodec)
# curl                       the healthcheck; the Debian slim image has no HTTP client
# --no-install-recommends keeps ALSA, PulseAudio and X11 sinks out of the image:
# there is no sound card or display in a container to use them with.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      gmediarender=0.1-1 \
      gstreamer1.0-plugins-base=1.22.0-* \
      gstreamer1.0-plugins-good=1.22.0-* \
      gstreamer1.0-plugins-ugly=1.22.0-* \
      curl \
 && rm -rf /var/lib/apt/lists/* \
 && dpkg-query -W -f='${Package}=${Version}\n' \
      gmediarender libupnp13 libgstreamer1.0-0 \
      gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-plugins-ugly curl \
      | tee /usr/share/dlna-renderer-packages.txt

# Not root: SSDP (1900) is only joined, never bound by a privileged port, and
# the renderer's own port is above 1024. The home directory holds GStreamer's
# plugin registry, which is built on first start.
RUN useradd --system --create-home --home-dir /home/renderer --shell /usr/sbin/nologin renderer
USER renderer

# What Home Assistant shows and keys the device by. The UUID is the UPnP UDN
# (uuid:<this>) and is fixed so every start is the same device: a restart does
# not make HA see a second speaker or lose the one it set up. Synthetic, not a
# real device's identity. Override only to run a second renderer.
ENV DLNA_FRIENDLY_NAME="Living room speaker" \
    DLNA_UUID="39e6bd8d-2877-4e71-a3d9-3fbb1f205162" \
    DLNA_PORT="49494"
EXPOSE 49494

LABEL org.opencontainers.image.title="ha-attest-dlna-renderer" \
      org.opencontainers.image.description="DLNA/UPnP Digital Media Renderer (gmediarender, null audio sink) for Home Assistant BDD fixtures" \
      org.opencontainers.image.licenses="GPL-2.0-or-later"

COPY --chmod=0755 entrypoint.sh healthcheck.sh /usr/local/bin/
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]

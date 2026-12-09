# Mock Zigbee coordinators for Home Assistant's ZHA integration (see zigbee_homes.py).
#
# Pinned to the Home Assistant release whose zigpy-znp (1.1.1) the emulator
# below was written for, not to HA_VERSION: replaying an older Home Assistant
# must not change the mock network it pairs with.
FROM ghcr.io/home-assistant/home-assistant:2026.11.0
# zigpy-znp's Z-Stack emulator lives in its test suite, which the wheel does
# not ship. Fetched at build time, pinned by checksum, and never committed
# here: zigpy-znp is GPL-3.0 (its LICENSE is copied beside it).
ADD --checksum=sha256:0bf15e7e09551e128571314502bd22d511647ac35f78e13c3ac1914850249164 \
    https://github.com/zigpy/zigpy-znp/archive/refs/tags/v1.1.1.tar.gz /tmp/zigpy-znp.tar.gz
# The emulator reads its factory NVRAM images from tests/nvram/ beside it.
RUN mkdir -p /opt/znp \
 && tar -xzf /tmp/zigpy-znp.tar.gz -C /opt/znp --strip-components=1 \
      zigpy-znp-1.1.1/tests/conftest.py zigpy-znp-1.1.1/tests/nvram zigpy-znp-1.1.1/LICENSE \
 && rm /tmp/zigpy-znp.tar.gz \
 && python3 -c "import zigpy_znp; assert zigpy_znp.__version__ == '1.1.1', zigpy_znp.__version__" 2>/dev/null \
    || python3 -c "import importlib.metadata as m; v = m.version('zigpy-znp'); assert v == '1.1.1', v"
COPY zigbee_homes.py /opt/znp/zigbee_homes.py
ENTRYPOINT ["python3", "/opt/znp/zigbee_homes.py"]

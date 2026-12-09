#!/bin/sh
# /shares/nearlyfull is a 100 MiB tmpfs (ha/haos/compose.yaml): fill 90 MiB
# of it, so the share honestly reports itself 90 percent full.
set -eu
mkdir -p /shares/familynas
# Guests write as Samba's guest account; world-writable keeps that working
# whatever uid the account maps to (a 0755 nobody-owned dir refused writes).
chmod 0777 /shares/familynas /shares/nearlyfull
if [ ! -f /shares/nearlyfull/archive.bin ]; then
  head -c 94371840 /dev/zero >/shares/nearlyfull/archive.bin
  chown nobody:nogroup /shares/nearlyfull/archive.bin
fi
exec smbd --foreground --no-process-group --debug-stdout

#!/usr/bin/env node
// TCP relay for the HA OS VM's web port: listens on every interface and
// pipes each connection to QEMU's loopback-only forward. No dependencies.
//
//   relay.mjs <listen-port> <target-port>
//
// Why it exists: the BDD session VM dials the host's LAN address, and the
// macOS application firewall silently drops incoming LAN connections to
// unsigned binaries such as Homebrew's qemu-system-aarch64. QEMU therefore
// listens on 127.0.0.1 only, and this relay (Node, which the firewall
// already lets in) carries the LAN side. It neither reads nor changes the
// traffic.

import { createConnection, createServer } from 'node:net';

const [listenPort, targetPort] = process.argv.slice(2).map(Number);
if (!listenPort || !targetPort) {
  process.stderr.write('usage: relay.mjs <listen-port> <target-port>\n');
  process.exit(64);
}

const server = createServer((client) => {
  const upstream = createConnection({ host: '127.0.0.1', port: targetPort });
  client.pipe(upstream).pipe(client);
  const close = () => {
    client.destroy();
    upstream.destroy();
  };
  client.on('error', close);
  upstream.on('error', close);
});
server.on('error', (error) => {
  process.stderr.write(`relay: failed listen=${listenPort} error=${error.message}\n`);
  process.exit(1);
});
server.listen(listenPort, '0.0.0.0', () => {
  process.stderr.write(`relay: listening listen=0.0.0.0:${listenPort} target=127.0.0.1:${targetPort}\n`);
});

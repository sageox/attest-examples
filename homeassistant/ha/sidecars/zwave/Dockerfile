# Mock Z-Wave networks for Home Assistant's Z-Wave JS integration (see networks.mjs).
# Versions are pinned in package.json + package-lock.json: Z-Wave JS Server
# 3.11.0 speaks schema 51, the one zwave-js-server-python 0.74.0 in Home
# Assistant 2026.11.0 requires.
FROM node:22.23.4-alpine3.23
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY networks.mjs ./
USER node
CMD ["node", "networks.mjs"]

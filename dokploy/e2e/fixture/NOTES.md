# Dokploy fixture: what was measured

Four isolated Dokploy v0.31.4 instances boot in under 5 minutes cold, and the proofs below passed.

## Numbers (Colima default profile, 4 CPUs, 12 GiB, 4 instances at once)

| Measure | Result |
|---|---|
| Cold `up` (empty image cache) | 267 s |
| Warm `up` (cache kept) | 170 s for the two `ready` boots |
| `reset onboarding` (one instance) | 110 s |
| Memory per instance, idle | 0.8 to 1.0 GiB |
| `ready` instance after demo deploy | about 0.95 to 1.0 GiB |

## Proofs

| Proof | Result |
|---|---|
| `/api/health` 200 on every slot, at the LAN IPv4 | passed |
| `fresh` shows "Setup the server" in a real browser at the LAN IPv4 | passed |
| `ready` owner signs in over the API | passed |
| the demo app reaches `done` and answers through its own Traefik port | passed |
| `reset onboarding` brings back a never-set-up instance | passed (used first, then recycled) |
| Two `ready` instances seed and deploy at once, no interference | passed |
| Casey added on both `ready` instances | passed |

## How it is built

- **Isolation:** one privileged `docker:29-dind` per instance, with its own Swarm, `dokploy-network`, Traefik and Dokploy.
- **Install:** the steps of `install.sh` run inside each daemon; Traefik starts only once Dokploy has written `traefik.yml`.
- **Pull-through cache:** one `registry:2` mirror, shared, so four daemons do not each pull from Docker Hub.
- **Ports:** UI 3100 (fresh), 3101 (onboarding), 3110+ (ready); Traefik HTTP is UI + 100. Bound on `0.0.0.0`.
- **State:** `.dokploy/<project>/` holds `instance.json`, `owner.json` and `member.json` for `ready-1` (0600), and `ready-N/` for the others.

## Casey

Works. Jordan invites by email through `organization.inviteMember` with role `member`. Casey signs up with the invitation id in the `x-dokploy-token` header, then accepts it. Casey gets 401 on `user.all`; Jordan gets 200.

## Things to know

- **Origin header:** better-auth rejects sign-up and sign-in without an `Origin`, with 403 `MISSING_OR_NULL_ORIGIN`. Scripts must send one. LAN-IP origins are accepted.
- **Never-set-up probe:** `GET /register` is 200 when nobody has set up Dokploy and 307 afterwards.
- **`down` removes the image cache.** `down --keep-cache` keeps it, so the next `up` is the warm 170 s.
- **`down <name>`:** removes only those instances.
- **Failure tolerance:** `set -e` is off under `|| die`, so the script reports failure through `BOOT_FAILED`.
- **Not run:** `DOKPLOY_IMAGE` with a locally built image (the path exists, untested), and a second `DOKPLOY_PROJECT` side by side.

<details><summary>Open</summary>

- Concurrent first pulls through the mirror worked every time here (3 cold runs).
- `DEFAULT_TRAEFIK_VERSION` mirrors the current `install.sh`; v0.31.4 may have shipped another Traefik.
- Binding `0.0.0.0` makes the never-set-up instance's setup page reachable from the LAN while the fixture runs.
- `instance.json` for `fresh` and `onboarding` entries carries an empty `seed: null`.

</details>

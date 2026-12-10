---
# Synthetic personas only: invented names, never real people.
# A step's "{persona}" binds to the key. Data a step needs (a name, a value)
# is written in the step as a quoted capture, not as persona defaults: the Attest
# release the suite was written on did not bind persona `defaults` at dispatch (see AGENTS.md).
personas:
  - key: riley
  - key: morgan
  - key: jordan
  - key: casey
---

# Personas

| Persona | Who they are | Fixture slot |
|---|---|---|
| **Riley** | A visitor to a Home Assistant nobody has set up yet. Read-only. | `fresh` |
| **Morgan** | Just installed Home Assistant and sets it up. The only persona that completes onboarding. | `onboarding` |
| **Jordan** | Owner of an already set-up Home Assistant with the demo devices. Most scenarios belong to Jordan. | `ready` |
| **Casey** | A household member on Jordan's Home Assistant (listed under People) who can sign in but is not an administrator. | `ready` |
| **Jordan**, on Home Assistant OS | The same owner on a Home Assistant OS machine (a VM), for apps, storage, hardware and OS backups. | `supervised` |

Jordan's display name is "Jordan Example" and Casey's is "Casey Example". Both
usernames and passwords are generated per run by `scripts/ha.sh` and never
appear in the corpus. On Home Assistant OS, `scripts/haos.sh` onboards Jordan
with credentials of its own, kept beside the VM in `.ha/haos/<project>/`.

Every set-up instance also has **Taylor Example**, a household member with
no login whose phone ("Taylor's phone") reports them at home. `scripts/ha.sh
up` seeds Taylor so the Map has someone to show. Taylor is data, not a
persona: no scenario signs in as Taylor, and none moves or edits Taylor.

Casey is one shared account. A scenario that changes Casey's own password,
name or two-factor setting adds its own household member instead.

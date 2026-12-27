# Maworld: architecture and plan

Maworld is a shared 3D world of floating islands. The original racing game, Ghost Route, is an activity inside it, entered through a portal.
This document says what exists, what is added, and why. Status is at the end and is only marked done once it is tested.

## What was here (Phase 0)

| Area | What it is | Reused as |
| --- | --- | --- |
| Client | One page, `src/game.html`: three.js r-min, plain JavaScript, WebGL2, no framework. `build.js` packs it with its libraries into `index.html` | Kept |
| Movement | `step()` in `src/game.html`: 120 Hz, axis-aligned boxes, deterministic. Run, slide, dive, dash, jump, wall-run, wall-slide, wall-jump, coyote time | Kept unchanged for races. The world adds climbing and gliding behind a mode check |
| Physics engine | Jolt (WebAssembly), for ragdolls and loose props only. It never decides anything | Kept, client only |
| Server | Node 22, `ws`, `node:sqlite`. `sim.js` cuts the simulation out of `index.html`, so both sides run the same lines | Kept |
| Race netcode | `room.js` runs everybody's physics from inputs. `makeLink()` does clock sync, prediction, replay after a correction, interpolation and an adaptive input lead | Reused for the world |
| Data | SQLite: players, runs, tallies, friends, notes. The session key is 256 random bits, stored only as a hash | Extended |
| Characters | 13-joint rig, motion capture, cloth, wardrobe, emotes | Reused for every player in the world |

Technical limits found:

1. Course code is one long strip along z. The edge clamp, checkpoints, finish, culling of other players and the level loader all assume it.
2. A player could be in one room only, so queueing for a race would have meant leaving the world.
3. Names were not unique, and a clash inside `hello` would have ended the process.
4. Race snapshots go to everybody at 20 a second. That is fine for 8 players and wrong for 40.
5. The simulation is single-threaded and lives in memory, so one process is the unit of capacity.

## Modules

| Concern | File | Notes |
| --- | --- | --- |
| Shared rules (client and server) | `src/game.html` between `City generator` and `Scene`, plus `src/regions.js` | No DOM in here. Cut out by `sim.js` |
| World content | `src/regions.js` | Data: islands, portals, shrines, spawn. A new region is a new entry |
| World simulation | `world.js` | `World extends Room`: inputs, clock and reconnect are inherited |
| Ghost Route sessions | `room.js` | Knows nothing about the world |
| Identity | `names.js` (rules), `store.js` (uniqueness) | |
| Parties | `party.js` | In memory |
| Persistence | `store.js` | Changes to its shape are numbered in `PRAGMA user_version`; each runs once, whole or not at all |
| Transport, matchmaking, routing of messages | `server.js` | |
| Configuration | `config.js` | Every environment variable, checked at start |
| World presentation and menus | `src/world_page.js` | Packed into the page by `build.js` |

## Decisions

1. **One simulation, two uses.** `World` takes from `Room` the clock (`run`), input handling (`input`) and nothing else. Joining, leaving, ticking, snapshots and closing are its own, because a race ends and a world does not. World-only rules sit behind `net?.mode === 'world'`: no side walls at 13 m, shrines instead of checkpoints, no finish, climbing and gliding. `test/race_print.js` hashes 36 scripted races, and the number is the same as before this work.
2. **A player has a world and a race seat.** `pl.world` and `pl.room` are separate. Inputs go to a live race, otherwise to the world, so you can walk about while you queue or wait in a lobby. You leave the world when the race loads and return to the same spot.
3. **The server simulates; it does not check.** Clients send key presses, never positions, so there is no position to forge. Inputs more than about a second ahead are dropped. Half a second of silence lets go of the keys.
4. **Climbing and gliding need nothing extra on the wire.** Both are worked out each tick from the keys and the existing wall-run grip, so a corrected prediction replays them.
5. **Interest management by distance.** You get players within 70 m 20 times a second, those within 160 m about 7 times, and nobody further. Only changed rows are sent. A row counts as sent only when the socket took it, so a clogged line cannot leave somebody frozen in the wrong place. Each player has their own timeline in the browser; distant ones are shown 0.1 s further back, which is what keeps them smooth.
6. **The clock can move.** After a stall of more than 2 seconds the server shifts its clock rather than racing to catch up, and tells every client, which start again from there.
7. **Names.** The display name has a comparison key: compatibility-normalised, lower case, accents, spaces and punctuation removed, common look-alike letters folded. A unique index on that key settles simultaneous claims. `claim()` in `store.js` is the only writer. The internal id never changes. Players from before keep their name if they were first; others are asked for a new one. Names change at most every 7 days.
8. **Identity.** A random 256-bit key in the browser, stored on the server only as a hash. No email or password. The price: clearing the browser's storage, or another device, means a new player.
9. **Instances.** A region opens another copy when it is full. You land with your party, then with friends, then in the fullest copy with room. Going to somebody's side needs a shared party: joining it is the consent.
10. **Saving.** The last firm ground you stood on is saved when you leave, every 30 seconds, and when the server stops. A saved place is checked against the island before it is used.
11. **SQLite and one process for now.** 40 players running about on one island took 12% of one core and 187 MB, and about 30 kB a second for each player. `World` reaches the outside only through a `hub` object, so worlds can move to other processes when that is no longer enough.
12. **Stopping.** On SIGTERM nothing new starts, places are saved, everybody is told, and running races get `DRAIN_SECONDS` to finish. Races still running then are lost. Browsers reconnect at slightly random times.

## Messages added

| Client to server | Meaning |
| --- | --- |
| `name {name}` | Claim or change a name |
| `world`, `here`, `away` | Ask for the world; the island is built, start sending; leave |
| `greet {pid}`, `friendly {pid}` | Wave to, or befriend, somebody on the same island |
| `invite {pid}`, `accept {pid}`, `quit`, `kick {pid}`, `goto {pid}` | Parties |

| Server to client | Meaning |
| --- | --- |
| `world {region, sum}` | Build this island and check its fingerprint |
| `home {...}` | Everything to start. The same shape as `race`, with its lists empty |
| `w {t, m, ps?, gone?, me?, start?}` | Snapshot. `t` tick and `m` input margin are always there; `ps` changed rows, `gone` seats out of sight, `me` own state when it changed, `start` a moved clock |
| `who`, `out` | Somebody arrived, changed name or clothes; left |
| `named`, `portal`, `party`, `invited`, `greeted`, `lost`, `bye` | Answers and news |

A row in `ps` is `[seat, x cm, y cm, z cm, yaw x100, pose, emote, emote start tick, ticks between updates]`.

## Adding a region

Add an entry to `ISLANDS` in `src/regions.js`, and a portal with `to: 'region:<id>'` in another one. `npm run build`, then `npm test`, which checks that every shrine and portal stands on firm ground and leads somewhere.

## Known limits

- One process on one machine. If it stops, everybody waits for it to come back.
- The word filter is a short English list, and there is no reporting or banning yet (Phase 6).
- The limit on new players per address does nothing behind a proxy unless `TRUST_PROXY` is set.
- Parties live in memory: they survive a dropped line for 5 minutes, but not a restart.
- Which emotes and clothes are unlocked is still decided by the browser (Phase 2).
- 38 other players within 20 m cost the browser about 10 ms of script time a frame on the test machine. Weak computers will feel a full island gathered in one spot.

## Plan and status

| Phase | Content | Status |
| --- | --- | --- |
| 0 | Inspection, this document | Done |
| 1 | Server, networking, identity, two small regions, parties, reconnect, hosting | Done, covered by `test/test_world.js` and `test/test_island.js` |
| 2 | Clothes and unlocks owned by the server, settings in the world, chat, blocking | Next |
| 3 | NPCs, collectables, hearts, punching, enemies, swimming, more regions | Not started |
| 4 | Inventory, crafting, plots, building together | Not started |
| 5 | Ghost Route is already playable from the world, without health or combat. Left: racing as a party in one step, quests, world events | Partly there |
| 6 | Load tests, backups, metrics, moderation tools, CI | Not started |

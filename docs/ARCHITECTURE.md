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
| The endless land: heights, countries, what stands where | `src/land.js` | Shared rules. `makeLand(seed)` is one self-contained function, so a worker thread can run its text |
| Landmarks and floating islands: which, where, what is solid | `src/wonders.js` | Shared rules. `makeWonders()` is also one self-contained function for the worker. To add a kind: an entry in `KINDS`, a place in `HOME`, a layout in `build` |
| How landmarks look | `src/wonder_page.js` | One small builder for each shape in `CARVE`. Decides nothing |
| How the endless land looks | `src/land_page.js` | Ground at three finenesses, instanced trees, rocks and grass, sea, fire, the worker. Decides nothing |
| Numbers, backups elsewhere, word of a report | `ops.js` | Server only. `test/load.js` measures how much one server carries |
| Hearts, punches, creatures, loot, chests, bells, events | `src/life.js` | Shared rules. `openLife(region, env)` runs one island: in `world.js` for everybody, in the page for singleplayer. Never opened for a race |
| Quests and fish | `src/quests.js` | Data, `questOf()` (how far somebody is) and `castAt()` (where a line lands). Shared. `src/life.js` applies them, `src/deeds_page.js` shows them, with the line in the water and a boss's health |
| Materials, recipes, building pieces and where they may stand | `src/items.js` | Data and pure rules, the same on both sides |
| What weapons are and do | `src/weapons.js` | Data, and `wield()`, one tick of holding and swinging. Shared. Hits, shots and damage are in `src/life.js` |
| World simulation | `world.js` | `World extends Room`: inputs, clock and reconnect are inherited |
| Ghost Route sessions | `room.js` | Knows nothing about the world |
| Identity | `names.js` (rules), `doors.js` (passwords), `store.js` (uniqueness, keys) | |
| Parties | `party.js` | In memory |
| Persistence | `store.js` | Changes to its shape are numbered in `PRAGMA user_version`; each runs once, whole or not at all |
| What a player owns | `progress.js` (rules), `store.js` (tables `won`, `saves`) | The catalogue itself is in `src/game.html`, shared through `sim.js` |
| Chat rules | `chat.js` | Length, rate, filter, pauses |
| Moderation | `moderate.js` | Run by the owner on the server's machine. The server notices within 2 seconds |
| Transport, matchmaking, routing of messages | `server.js` | |
| Configuration | `config.js` | Every environment variable, checked at start |
| World presentation and menus | `src/world_page.js` | Packed into the page by `build.js` |
| How creatures and things in flight look | `src/beast_page.js` | Fourteen creatures of 1,100 to 4,700 flat triangles, each with a 64 x 64 texture painted in code. `cowl()` makes a face with a real hollow behind it, `sleeve()` limbs and bodies, `cloak()` and `web()` cloth and wings |
| How life looks, and the singleplayer world | `src/life_page.js` | Models, hearts, dialogue, sounds, and a link object that stands in for the server |
| Controls | `src/keys_page.js` | Every action, its default keys, the page that changes them, and `tell()`, which puts your keys into texts |
| Quality and light | `src/look_page.js` | Levels and single settings, soft shadows, the sky as a light, grain, light through snow and leaves |
| Fingers | `src/touch_page.js` | Stick, buttons, tapping what the screen offers |
| How weapons look, the wheel, the transformation | `src/weapon_page.js` | Models, swings, effects, sounds, the wand's outfit. Nothing in it decides a hit |
| Bag, making and building on the page | `src/craft_page.js` | The bag's three pages, build mode, how pieces and plants look, and the singleplayer versions of paying and storing |

## Decisions

1. **One simulation, two uses.** `World` takes from `Room` the clock (`run`), input handling (`input`) and nothing else. Joining, leaving, ticking, snapshots and closing are its own, because a race ends and a world does not. World-only rules sit behind `net?.mode === 'world'`: no side walls at 13 m, shrines instead of checkpoints, no finish, climbing and gliding. `test/race_print.js` hashes 36 scripted races, and the number is the same as before this work.
2. **A player has a world and a race seat.** `pl.world` and `pl.room` are separate. Inputs go to a live race, otherwise to the world, so you can walk about while you queue or wait in a lobby. You leave the world when the race loads and return to the same spot.
3. **The server simulates; it does not check.** Clients send key presses, never positions, so there is no position to forge. Inputs more than about a second ahead are dropped. Half a second of silence lets go of the keys.
4. **Climbing and gliding need nothing extra on the wire.** Both are worked out each tick from the keys and the existing wall-run grip, so a corrected prediction replays them.
5. **Interest management by distance.** You get players within 70 m 20 times a second, those within 160 m about 7 times, and nobody further. Only changed rows are sent. A row counts as sent only when the socket took it, so a clogged line cannot leave somebody frozen in the wrong place. Each player has their own timeline in the browser; distant ones are shown 0.1 s further back, which is what keeps them smooth.
6. **The clock can move.** After a stall of more than 2 seconds the server shifts its clock rather than racing to catch up, and tells every client, which start again from there.
7. **Names.** The display name has a comparison key: compatibility-normalised, lower case, accents, spaces and punctuation removed, common look-alike letters folded. A unique index on that key settles simultaneous claims. `claim()` in `store.js` is the only writer. The internal id never changes. Players from before keep their name if they were first; others are asked for a new one. Names change at most every 7 days.
8. **Identity.** A random 256-bit key in the browser, stored on the server only as a hash. No email. Without a password (see 59), clearing the browser's storage or another device means a new player.
9. **Instances.** A region opens another copy when it is full. You land with your party, then with friends, then in the fullest copy with room. Going to somebody's side needs a shared party: joining it is the consent.
10. **Saving.** The last firm ground you stood on is saved when you leave, every 30 seconds, and when the server stops. A saved place is checked against the island before it is used.
11. **SQLite and one process for now.** 40 players running about on one island took 12% of one core and 187 MB, and about 30 kB a second for each player. `World` reaches the outside only through a `hub` object, so worlds can move to other processes when that is no longer enough.
12. **Stopping.** On SIGTERM nothing new starts, places are saved, everybody is told, and running races get `DRAIN_SECONDS` to finish. Races still running then are lost. Browsers reconnect at slightly random times.

13. **Unlocks come from races the server ran.** `feats()` is shared code: the page uses it for solo runs, `room.js` for online ones. Nothing a browser says about its own progress is read. Each feat is one row with a unique key, written in the same transaction as the run, so it cannot be given twice. Runs from before are counted by the migration.
14. **Two saves, kept apart.** Singleplayer has its own unlocks, outfits, finds, hearts and place, in the browser (`wardrobe`, `maworld-solo`). Multiplayer has those the server saw you earn, and its outfits hold nothing else. `useSave()` switches the page between them; volume and view settings belong to the device and are shared.
15. **The server's copy of outfits and settings counts**, unless the browser has changes that were never confirmed; those are sent first. Saves are merged for 250 ms and written whole.
16. **Backup and recovery.** One backup a day in `backups` next to the database, seven kept, and a copy before every change of the database's shape. A damaged database is put aside, never deleted, and the newest good backup takes its place. Without one, the server refuses to start rather than begin empty. It also refuses a database from a newer version.
17. **Chat is text only.** It enters the page through `textContent`. In the world it reaches 40 m, in a race everybody in it, and a party anywhere. Blocking works both ways, for chat, waves, invitations, visits and friendship.
18. **Visiting needs both sides.** Only friends who have each added the other, or members of one party, can appear at each other's side.

19. **Singleplayer runs the server's rules in the page.** `soloLink()` has the same shape as `makeLink()`, so drawing, menus and movement do not know the difference. It steps only while you play, so the menu stops time. The server is told nothing about it, and a dropped line does not disturb it.
20. **Combat is decided by the server.** A page sends the punch key and nothing else. The server moves the runner, looks 9 ticks later at what stands within reach and in front, and applies damage, knockback, cooldown (0.42 s) and 1.25 s of safety after a hit. Dash, slide and dive avoid damage. Two players can only hit each other while both stand in a region's `ring`. Falling costs no hearts.
21. **Creatures share the players' snapshots.** They are rows with ids such as `f3`, so distance limits, timelines and lost packets work as they do for players. A creature sleeps when nobody is within 75 m. A shot is told once when it leaves (place, speed, fall) and once when it lands; every page works out the rest, the server alone decides whom it hits.
22. **Loot is shared, treasure is not.** Embers and hearts on the ground go to whoever takes them first. Lights, chests and secret places are found once by each player, one row each in `won`.
23. **The bridge of light is a span of ticks,** not a moment: it starts 0.3 s after the last bell, so every page knows in time and a replayed prediction finds it as it was.
24. **The bag is changed in one place.** `trade(player, cost, gives, made)` in `store.js` takes and gives in one transaction, or does nothing. Gathering, making, building and drinking a tonic all go through it. A page asks for a recipe by its name; costs come from the server's own copy of `src/items.js`. Things made for good (`made`) are rows in `won`, so the wardrobe treats them like any other unlock, and they change looks only.
25. **Buildings are pieces, not terrain.** One row in `pieces` for each piece: site, kind, place in half metres, quarter turn, who. A row is written when a piece is placed and deleted when it goes, and nothing else is ever saved. Every side works out the same solid boxes from it with `boxesOf`.
26. **A piece counts from a tick in the near future,** 0.3 s after the server agrees, like the bridge of light. So every page has it in time, and a replayed prediction finds the island as it was. Solid boxes from pieces carry their own reference (`p12.0`), because places in the list of boxes shift.
27. **Home islands are copies of one region with a host,** opened when somebody goes there and closed when the last one leaves. The owner decides who visits (nobody, friends, everybody) and whether friends may build. A trusted friend may add pieces and take their own away, never the owner's. A visit does not change where you are saved.
28. **The Commons is one shared island** (`one: true`): there is never a second copy, because what stands there belongs to everybody. Only whoever placed a piece, or a friend they trust, can take it away. 500 pieces in all, 60 for each player.
29. **A weapon is part of the input.** The number of the weapon in hand and the attack buttons travel in the same bits as jump and dash, so `wield()` runs at once in the page and again on the server, and the two are compared like any movement. The server takes the weapon out of the input when the player does not own it. Cooldowns, charge, hits, shots and damage are worked out on the server; no message can claim one.
30. **Weapons are earned, never sold, and colours are separate.** `need` uses the same words as clothes, so chests, lights, creatures and crafting unlock them without a new table. A set of colours is a slot in the wardrobe and changes no number. The chosen weapon is remembered in the browser; it is a preference, not a possession.
31. **The transformation is a show, not a state.** `form` tells the others to play it. It protects from nothing, moving or attacking ends it, and the outfit is drawn over the player's own clothes on the same bones. The server lets it happen once each time the wand is taken up after two minutes without it.
32. **The wheel stops nobody else.** Alone, time runs at 15% while it is open. Online the server goes on and only the attack keys are held back.
33. **Ghost Route has no weapons.** `room.js` masks the weapon bits away, and `wield()` runs only where there are hearts.
34. **A key has layers.** Actions belong to the ground, a weapon in hand, or building. Within a layer a key does one thing, and a key that is taken changes places. The upper two may cover only dash, slide, punch, tonic, restart and the emotes, so nobody can lose running or the bag. Keys stay in the browser (`ghost-route-keys`), because they belong to the keyboard and not to the player.
35. **The endless land is a function, not a file.** A cell of 64 m is worked out from the seed and its place, the same on the server and in every browser, so nothing about the land is ever sent. Heights come from a grid of 2 m; the triangles you see are the ones you stand on. It reaches 30 km each way from the start. Online there is one land for everybody (`land` in `src/regions.js`); alone the player picks the seed, and the place is saved with it.
36. **Not drawn is not gone.** Culling decides what is worth drawing this frame. It never touches the lists the rules use: a creature behind you still walks, a chest behind you is still shut. Deleting is something only the rules do, such as when a creature is beaten. In between is sleep: creatures more than 250 m from everybody are put away, with their wounds, and stand there again when somebody comes back.
37. **Chests in the endless land belong to everybody.** There are too many to remember for each player, so what is inside falls out for whoever is there, and the chest fills again after 10 minutes. Nothing that is counted once per player lies in the land.
38. **Snapshots look in a grid.** The world sorts everybody into squares as wide as the distance at which players lose sight of each other, and compares each player only with the nine squares round them.
39. **Snapshots of the world are bytes, everything else is text.** `packSnap()` writes a row for each neighbour in about half the space: 40 players in one place get 18.5 kB/s each instead of 32. A browser says it understands them in `hello` (`bin`); any other still gets text. Races stay text, because at most eight rows hardly matter.
40. **A message costs what it causes.** Key presses take 1 from a budget of 120 a second, whatever touches the database 10. An empty budget closes the line.
41. **A quest is two rows and no state of its own.** `won` holds `quest` (taken on, and a count for creatures) and `done`. Everything else, such as what is in the bag or which boss was beaten, is asked of what is already stored. Handing in is one transaction: what is asked for is taken, what is promised is given, once, or nothing happens.
42. **A quest's weapon is a second way, not the only one.** A `need` can now name alternatives (`made:katana|done:queen`), so nobody who had a weapon lost it, and `done:<id>` works for clothes and emotes too.
43. **The server times the bite.** The page hears of it when it happens and has 1.25 s to answer. Pulling early, late, walking off or punching ends it. A program could answer every bite, but bites come 2 to 7 s apart whatever it does.
44. **A party races on one message.** Only the leader can send `partyrace`. The server makes a private race, seats every member who is not racing, tells them, and starts after 5 s. Leaving the lobby is the way to say no. Being in a party is the consent, as it is for `goto`.
45. **The server waits for keys instead of guessing them.** Each runner has a tick of their own (`s.at`, sent as `mt`). When keys are late, because the server froze, the line hung or the player's machine drew a slow frame, `turn()` in `room.js` holds that runner for up to 60 ticks and then runs the missed ticks with the real keys, in the world as it was (`worldAt`). Before, it ran on with the old keys and players were pulled back by up to 60 m. Nobody gains by waiting: the race clock goes on, and a tick still counts once. After a pause of the whole process, `run()` lets the waiting messages in first. More than 480 ticks behind, a race or an island moves its start and says so (`start`). Browsers bend their two clocks (`K.lead`, `K.behind`), never step them. `test/test_stall.js` freezes the server and makes a player draw in hitches.
46. **What only the owner needs is in `ops.js`, and off until it is set up.** Backups are signed for S3 by hand (Signature Version 4 is 10 lines) instead of through a library. The webhook says that there is a report, not about whom. `/metrics` answers 404 without its key.
47. **One process, on purpose.** 30 players on an island or 5 races of two take about a tenth of a processor each. Players, races and islands only meet in `hub` (`server.js`), so that is where a second process would be split off, once `node test/load.js` shows the need.
48. **The sky you see is the light things get.** `skyLight()` draws the sky with its clouds into a high-range picture, once for each weather, and every surface is lit by it and reflects it. No image file is loaded. The disc of the sun is left out, because the sun is a lamp already.
49. **One mirror a frame.** In a race it serves the wet street or the canal, in the world the sea or the nearest pool below you. Culling then asks both eyes, so a tree above the picture still shows in the water.
50. **Shadows widen with distance.** The shader first looks how far off the thing is that stands in the way, then blurs by that. It replaces a piece of three.js's own shader and stops the page at once if a new version of three.js no longer has that piece.
51. **Heaps of leaves and snow are only to be looked at.** They come from the seed of the cell, so everybody sees the same ones, but no rule knows them.
52. **Quality belongs to the device.** It is kept in this browser and not in the account, so a phone and a computer with the same account each keep their own. Automatic guesses from the graphics card and goes down a level when the game stays under 42 frames a second. It never goes up by itself, because a browser does not say how much room is left.
53. **A finger presses the same actions as a key.** `touch_page.js` only calls `press()` and `DEEDS`, so rules, weapons and the server see no difference. The first touch switches it on, a mouse switches it off.
54. **Every block of 3 by 3 cells has one landmark.** Its cell and its kind follow from the seed. Each kind of country has ten in a fixed order, and neighbours are 3, 4 or 7 places apart in it, so inside one country two alike never stand side by side; one block in sixteen has the ring instead. The first one is always a giant tree in sight of where you arrive.
55. **A landmark stands or floats, never halfway.** On dry, fairly even ground the ground is levelled for it; elsewhere, or by chance, it gets an island whose rock ends above the highest hill of its cell. A winding stair of stones, laid from the top down until the ground is one jump away, leads up. The test makes a runner jump all of them.
56. **Crowns and caps are domes.** Boxes would leave you hovering over a round tree top. `tops` are paraboloids you land on from above and rise through from below; the drawn corners lie on the same curve. Only the endless land has them, so races are untouched.
57. **Landmarks have no textures of their own.** Colours sit in the corners of the triangles; dents, roughness and dirt come from `grain()` in world space, so no texture coordinates are needed and all of them share four materials. About 3,000 triangles close by, about 2,000 far off.
58. **The first landmark of each kind counts as a find,** kept as `wilds:<kind>`. Fifteen rows a player at most, however endless the land. This replaces the last sentence of decision 37.
59. **A password opens the same player elsewhere, and is never the identity.** It is optional, belongs to the name, and is stored as a salted scrypt hash (`doors.js`). What signing in gives is a new key for that device (table `keys`, ten at most). Setting a password ends every other device's key. Wrong tries are counted for the visitor, the name and the address until the hour is over. The price of having no email: a forgotten password can only be replaced from a device that is still signed in.
60. **Hills have a limit, in the endless land only.** Up to a slope of .35 you run freely; then slower with every step uphill; past .9 (42 degrees, where the ground is drawn as bare rock) you slide. `skid` is carried in the prediction: once you slipped, nothing gains height on the hill until you stand again. Hill cliffs can no longer be climbed; walls and landmarks can. Over 99% of the land stays one connected piece on foot.
61. **A blow throws the way it was struck,** not along the line between two bodies, which is sideways when two rush past each other. See `along()` in `life.js`.
62. **How old a place is travels with it.** While the server waits for somebody's keys (45), snapshots say by how many ticks their row is behind (the last number of a row; in the world it shares a number with `every`: `every + 64 * held`). Pages draw everybody from a timeline of their own, let them run on for up to a quarter of a second when news is late, and glide over what was wrong about that. The clock is bent by at most 3%, never stepped. Before, others stood still and then shot forward by up to 5 m. A catch is still judged by what the attacker saw, but the shove only happens if the two really are within 2.5 m.
63. **A crown catches whoever goes into it from outside,** at any speed and also on the way up (`domeInto()`): it compares where you were with where you are. From below you still come up through it.
64. **Rock is a grid of distances, not of blocks.** Every metre says how far it is to the nearest hole (`caves.js`). The surface is where that is zero, so caves are smooth, hold you up like the hills do, and can be dug anywhere. The grid exists only in columns of 16 by 16 m where there is a cave or a hole; everywhere else the ground is still one height, and costs what it did.
65. **Caves come from the seed, holes do not.** A hole is four whole numbers: its middle in quarter metres and its size. The server keeps them (table `digs`), the page alone keeps them in the browser until you switch seeds. They are told by squares of 256 m when somebody comes near. Nobody can dig at a shrine or by the water.
66. **Digging and falling happen at a tick,** a little ahead (`lag`), like building (`land.dig`, `land.fell`). Everybody's rock changes in the same tick, and going back in time to check a run takes the change back too. This is what keeps you from being pulled about at the edge of a fresh hole.
67. **Everything can come down.** Trees, rocks, walls, what stands in caves and whole landmarks have a number (`idOf`), take blows, and fall when they are worn out or when the ground under them has been dug away; so does a piece of rock that hangs on nothing. Where they land they burst into materials. They stand there again later, once nobody is near (`FELL` in `gather.js`). Falling things do not hurt anybody.
68. **The pickaxe and the rod are weapons without a price.** Everybody has both from the start (`tool` in `weapons.js`), and a workbench makes them better, one step after the other (`TOOLS` in `items.js`). The other weapons and bare hands fell things too, only slower; they do not dig.
69. **Under the ground only what can be seen is drawn.** Each lump of 16 m knows which of its sides are joined by open space. Going from the camera's lump through those sides, inside the picture, finds the rest. If no way out is in sight, the trees and the grass above are left out as well. Light down there is worked out once for each corner; only the lamp you carry is live.
70. **An emote for two is an offer and an answer.** The first one holds a waiting pose, an emote like any other, and that is their yes to whoever is close. The other one's `duo` is the second yes. The server checks both, puts the second one in place and pairs them (`duo()` and `part()` in `world.js`). Either ends it at any moment: by walking, by `part`, by leaving. A blocked player cannot answer.
71. **A pair is drawn from one place and by one clock,** the leader's (`duo_page.js`). Each browser knows its own player sooner than the other one, and hands would miss by that difference. On a piggyback ride the server puts the rider where the carrier is, every tick, so a ride goes nowhere the carrier cannot.
72. **Jumping in circles is measured, not copied.** From a video of two friends come the beat (0.519 s), the turning (3.43 s a round), the height of the head through a hop, the lean and the bend of the arms. The feet are mostly outside that picture and are posed. The video itself is not in the project.
73. **How hard the thumb stick is pushed is part of the input,** next to the keys: four bits for how hard, six for which way, and one bit for sprinting. The server runs the same step with them, so nothing about speed is taken from the browser. Races strip the sprint and ignore how hard the stick is pushed: Ghost Route knows one speed.
74. **The world is walked.** 4 m/s, 16 at a sprint, which is what everybody runs at in Ghost Route. A glide keeps the 16 either way, or it would drop like a stone and the islands were built to be glided between. The walk has its own movement (`amble()`): at most 1.8 strides a second, because the captured one at this speed on such short legs is a scuttle.
75. **Alone there is one world, one seed and one save.** Another seed deletes what came from the world: the place, what was built and dug, and the world's part of what was earned (`WORLDLY` in `life_page.js`). The page asks first, unless there is nothing to lose. What was earned in Ghost Route, and the multiplayer save, are left alone.

## Speed and safety: what is used and where

**Culling and deleting are different things.** Culling asks "is it worth drawing now?" and answers again every frame. What is culled keeps its place, its hearts and its plans, and other players may be looking right at it. Deleting takes something out of the world for good, and only a rule may do that: a creature beaten, a piece taken down, a player gone. No drawing code can reach the lists the rules work on.

| Wanted | How it is done |
| --- | --- |
| Frustum and distance culling, animation culling | `cull()` and `unseen()` for the city, `wanted()` for people, cars and creatures: out of view they are neither drawn nor animated. `landFrame()` for the endless land |
| Level of detail | People, cars and buildings near and far; ground of the land at 2, 4 and 8 m; trees and rocks in two shapes |
| Batching, instancing, pooling | `merge()`, `InstancedMesh`; particles, marks, ghosts and dust use fixed pools; grass and trees refill the same buffers |
| Resolution that adapts | `quality` falls when frames take too long |
| Worker | Cells of the land are made ahead in one. Without workers the page makes them itself, a few milliseconds a frame |
| Loading and unloading | Cells are built nearest first and freed behind you; the cache of cells has a limit (`room`) |
| Fixed step, interpolation, no tunnelling | 120 steps a second on both sides, drawn between two steps. Steps that small need no further sub-steps: each axis is tested on its own, against where the runner was before |
| Same result everywhere | `courseSum()` compares what both sides built; `node test/race_print.js` prints a number that must not change |
| Finding what is near | Cells of 64 m in the land (`boxesNear`), a grid for snapshots |
| Sleep | Creatures far from everybody; an island with nobody on it is closed |
| Who hears of what | Players and creatures within 160 m, those beyond 70 m three times less often, only what changed |
| Slow and uneven lines | Clock sync, a delay that adapts (`K.behind`), each neighbour on a timeline of their own. Snapshots are skipped while more than 30 kB wait and sent anew from the latest state; events are never skipped |
| Cheating | The server plays every key press itself, one per tick. Places, speeds, hits, hearts, items, cooldowns and finishes are its own; no message can state them. `cheats()` in `test/test_world.js` tries |
| Requests | Types and ranges checked, 8 kB at most, other sites refused, a content policy for the page, 256-bit keys stored as hashes, one line per player |

Not used, because it would not help here:

- **Quadtree, entity component system.** A runner's whole step, collisions included, takes 2 to 4 microseconds. There is nothing to win, and moving the rules would risk the races everybody has recorded.
- **Dirty rectangles, sprite atlases.** Both are for flat games. Here the camera moves every frame, and there are no sprites.
- **OffscreenCanvas.** Drawing in a worker would mean splitting the page from the rules it shares a scope with: a rewrite, for a gain only where script and not the graphics card is slow.
- **Unreliable messages.** WebSocket has none. Skipping old snapshots does the same job, except when the line itself loses packets.

## Messages added

| Client to server | Meaning |
| --- | --- |
| `name {name}` | Claim or change a name |
| `world`, `here`, `away` | Ask for the world; the island is built, start sending; leave |
| `duo {pid}`, `part` | Say yes to somebody's emote for two; let go |
| `greet {pid}`, `friendly {pid}` | Wave to, or befriend, somebody on the same island |
| `say {text, to}`, `block`, `unblock`, `blocked`, `report {pid, why}` | Chat and dealing with others |
| `save {n, at, fits, prefs}` | Outfits and settings |
| `use {what, i}` | Open chest `i`, ring bell `i`, gather from plant or rock `i`, or `fish` (cast, then pull). The server checks distance and state |
| `form {show}` | The wand's transformation begins. Refused without the wand in hand |
| `craft {id}`, `eat {id}` | Make a recipe, drink a tonic |
| `build {kind, x, y, z, r}`, `unbuild {id}` | Place or take away a piece. The server checks place, cost, distance, limits and permission |
| `visit {pid?}`, `homeset {visit, build}` | Go to a home island, your own without `pid`; who may come and help |
| `quest {id}` | Take a quest on, or hand it in. The server checks who stands where and what is done |
| `partyrace {mode, course}` | The leader takes the party into a race |
| `password {pass}`, `signin {name, pass}`, `signout` | Playing on from any device. Answers: `cloud {ok, why}` or `signed {key, name}` |
| `spawn` | From the endless land back to First Light. Ignored anywhere else |
| `invite {pid}`, `accept {pid}`, `quit`, `kick {pid}`, `goto {pid}` | Parties |

| Server to client | Meaning |
| --- | --- |
| `world {region, sum}` | Build this island and check its fingerprint |
| `home {...}` | Everything to start. The same shape as `race`, with its lists empty |
| `w {t, m, ps?, gone?, me?, start?}` | Snapshot. `t` tick and `m` input margin are always there; `ps` changed rows, `gone` seats out of sight, `me` own state when it changed, `start` a moved clock |
| `who`, `out` | Somebody arrived, changed name or clothes; left |
| `named`, `portal`, `party`, `invited`, `greeted`, `lost`, `bye` | Answers and news |
| `won`, `saves`, `kept {n}` | What you have earned; the server's copy of outfits; a save arrived |
| `hp {hp, why}`, `dodge`, `pow {w, x, y, z}` | Your hearts; a dodge; a hit somewhere near |
| `drop`, `took`, `opened`, `sealed`, `found`, `bells`, `event` | Loot, chests, secrets, the bridge, world events |
| `quest {id, done?}`, `line {by, at?}`, `bite`, `reel {got?, early?, lost?, full?}` | A quest begins or ends; somebody's line goes out or in; yours has a bite; what came of it |
| `partyrace {by, name, mode, course, secs}` | The party races in that many seconds |
| `lid {i, up}` | A chest in the endless land was emptied or is full again |
| `dig`, `digs`, `nodig` | A hole, at a tick; the holes that were here before you came near; why not |
| `fell`, `back` | Something gives way at a tick, and in which direction; it stands there again |
| `node`, `got`, `crafted`, `nocraft` | A plant was used up or is back; what you picked up; how making went |
| `built {p, from}`, `unbuilt {id, to}`, `nobuild {why}` | A piece from this tick on, or until it; why not |
| `myhome`, `claimed` | Your island's settings; it is now yours |
| `duo {id, lead, with}`, `duo` | You are paired with a seat; it is over |
| `said`, `hushed`, `blocked`, `befriended` | Chat and dealing with others |

A row in `ps` is `[seat, x cm, y cm, z cm, yaw x100, pose, emote, emote start tick, (hand, its start tick,) ticks between updates]`. An emote for two reads `hug>12` for the one who leads and `hug<5` for the other, with the partner's seat. `hand` is there for players: the weapon (0 to 10) + 16 x the attack's place in `ATTACKS` (0: none) + 256 while charging + 512 in the wand's outfit. For a creature the pose is its state (`IDLE_` to `GONE` in `src/life.js`) plus 8 for each attack further on in its `moves`, the emote its hearts and the emote's start the moment the state began.

## Adding a region

Add an entry to `ISLANDS` in `src/regions.js`, and a portal with `to: 'region:<id>'` in another one. `npm run build`, then `npm test`, which checks that every shrine and portal stands on firm ground and leads somewhere. `lights`, `chests`, `bells`, `foes`, `people`, `pools` (which can be fished), `ring`, `events` and `secrets` are optional lists, described at the top of the file. Keep the order of `lights` and `chests` once players have found some: they are recorded by position.

A material, a recipe or a building piece is a line in `src/items.js`; `test/test_craft.js` checks that every one of them can be had and paid for. Plants and rocks (`nodes`), workbenches (`stations`) and building ground (`plot`) are fields of a region.

A new creature is a line in `FOES` (`src/life.js`) and a shape in `LOOK` (`src/beast_page.js`); its `move` picks one of the attacks there are (lunge, swoop, slam, shoot, laser, blink, burst). Several attacks in `moves` and `boss: true` make a boss, with its health at the top of the screen. A new event is an entry in `EVENTS`. A new minigame gets a card in the Singleplayer page and in `PAGES.Minigames`.

A new quest is an entry in `QUESTS` (`src/quests.js`, described at its top), for somebody in a region's `people`. A new fish is a line in `FISH` and one in `ITEMS`. `test/test_quests.js` checks that what they name exists.

A new weapon is an entry in `WEAPONS` (`src/weapons.js`, described at its top), a shape in `MODEL`, colours in `CLASSIC` and a way to hold it in `HOLD` (`src/weapon_page.js`). Its attacks name a swing from `SWINGS`. Add it at the end, because players' inputs carry its number. `test/test_weapons.js` checks its balance and tries every attack. At most 15 fit in the four bits.

## Known limits

- Other players' weapons point level: how far up or down somebody aims is not sent. Their shots do fly where they were aimed.
- Online, your own arrow or spell appears when the server answers; the swing and its sound come at once.
- One process on one machine. If it stops, everybody waits for it to come back.
- The word filter is a short English list. It will miss things and other languages. Reports are read by the owner with `moderate.js`; `REPORT_WEBHOOK` tells them that there is one.
- A banned player can come back as a new player, because identity is only a key in the browser. `NEW_PER_HOUR` slows that down.
- Without `BACKUP_URL`, backups lie on the same disk as the database and do not help against a lost disk.
- What was said is kept in memory only, except the last lines of somebody who is reported.
- The limit on new players per address does nothing behind a proxy unless `TRUST_PROXY` is set.
- A punch is judged where things are on the server now, not where the puncher saw them. The reach is generous to make up for it; players with a slow line will still miss fast targets sometimes.
- A piece cannot be placed where a player stands, so somebody can be in the way on purpose. The owner can close the island to visitors; in The Commons, blocking does not help.
- A boss has the same health for one player as for eight.
- Somebody who arrives while a line is in the water does not see that line.
- Islands load whole, with a loading screen. Only the endless land is made while you walk. It cannot be built on, and what was gathered or opened there is forgotten when the server restarts.
- Singleplayer progress lives in the browser only. Clearing its storage deletes it, and it can be edited by whoever owns the browser, which is why it never counts online.
- Parties live in memory: they survive a dropped line for 5 minutes, but not a restart.
- 38 other players within 20 m cost the browser about 10 ms of script time a frame on the test machine. Weak computers will feel a full island gathered in one spot.
- Two sheets of water at different heights cannot both mirror at once: the further one keeps the light of the sky.
- iPhones have no full screen for web pages. Adding the page to the home screen gives one.
- Phones and tablets were tested as emulated ones in Chromium only, and quality levels without a real graphics card.

## Plan and status

| Phase | Content | Status |
| --- | --- | --- |
| 0 | Inspection, this document | Done |
| 1 | Server, networking, identity, two small regions, parties, reconnect, hosting | Done, covered by `test/test_world.js` and `test/test_island.js` |
| 2 | Unlocks and outfits owned by the server, saves, backups, wardrobe and settings in the world, chat, friends' visits, blocking, reports, a fire to meet at | Done, covered by `test/test_players.js` and `test/test_social.js`. Inventory, housing, building and quests get their tables with the phases that use them |
| 3 | Title menu with Singleplayer and Multiplayer, separate saves, hearts, punching, fourteen creatures and a boss's island, swimming, lights, chests, secrets, people, a puzzle, two world events, a sparring ring | Done, covered by `test/test_life.js` and `test/test_solo.js` |
| 4 | Bag, gathering, making, home islands, The Commons | Done, covered by `test/test_craft.js` and `test/test_build.js`. Terrain cannot be dug or shaped |
| 5 | The endless land, racing as a party in one step, eight quests, fishing, two more bosses with a region of their own. Ghost Route is played from the world, without health or combat | Done, covered by `test/test_land.js`, `test/test_wilds.js`, `test/test_quests.js` and `test/test_deeds.js` |
| Weapons | Ten weapons and two tools, the wheel, the wand's transformation, keys and controller | Done, covered by `test/test_weapons.js` and `test/test_arms.js` |
| 6 | `/status` and `/metrics`, freezes counted and logged, daily backups to another place, word of a report, `moderate.js look`, a load test, tests on every push | Done, covered by `test/test_ops.js`. One process still carries everything; see the limits |
| 7 | Landmarks, floating islands and the ways up to them in the endless land | Done, covered by `test/test_wonders.js` |
| 8 | Caves, digging, felling, the pickaxe and the rod | Done, covered by `test/test_caves.js`; looks checked in screenshots |
| Graphics | Sky light, soft shadows, mirrors in the world, grain, light through snow and leaves, light shafts, quality levels | Done, covered by `test/test_touch.js` and looked at in screenshots |
| Emotes for two | Kiss, piggyback ride, jumping in circles, princess hug, in the shared world | Done, covered by `test/test_duo.js`; looks checked in screenshots |
| Phones and tablets | Touch controls and layouts | Done, covered by `test/test_touch.js` |

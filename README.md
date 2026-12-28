# Maworld and Ghost Route

Maworld is a world of floating islands for the browser: run, climb, glide and swim, find lights, chests and secret places, talk to the people there and fend off its creatures. Some of them have quests for you, there are fish in the water, and three bosses to bring down with friends. One gate leads to a land without an end; alone you choose its seed. Under it lie caves, and everybody carries a pickaxe and a fishing rod: rock can be dug anywhere, and trees, walls and whole landmarks come down and burst into materials. A workbench makes both tools better. Explore it alone, or with whoever is there on the website. Ghost Route, the race, is its first minigame.

The title screen has two sides. **Singleplayer** holds the world and the minigames for you alone, saved in your browser. **Multiplayer** holds the shared world, the minigames against others, and friends, saved on the server. Neither changes the other. With a password (Multiplayer, World, Cloud save) the same name can be played from any device.
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it is built, what is done and what comes next.

It plays with keyboard and mouse, a controller, or fingers on a phone or tablet. Settings, Graphics has levels from Low to Ultra for slow and fast devices.

Ghost Route is a 3D parkour racing game. Run through generated cities and floating islands, race recorded ghosts, bottle them, and use them to reach places you otherwise could not. Up to 8 players race live. The music is one piece whose instruments come and go with what you do.

## Run it

Needs Node 22.16 or newer.

```bash
npm install
npm start
```

Open http://localhost:8080. For more players on the same computer, open http://localhost:8080/?as=2, `?as=3` and so on: each is a player of their own.

While working on the code, `npm run dev` builds the page, reads settings from `.env` (copy `.env.example`) and restarts the server when a file changes. After changing something in `src`, run `npm run build` too.

`index.html` also works on its own, opened as a file, with all of singleplayer.

## Host it

The server needs a host that keeps one process running and allows WebSockets. The `Dockerfile` is ready to use.

| Setting | Meaning | Default |
| --- | --- | --- |
| `PORT` | Port to listen on | `8080` |
| `DATA_DIR` | Where players, records and recordings are kept. It must be on permanent storage, or every deploy starts empty | `data`, or `/data` in Docker |
| `MAX_ROOMS` | Races at the same time | `60` |
| `MAX_PLAYERS` | Players connected at once | `200` |
| `WORLD_SIZE`, `MAX_WORLDS` | Players in one copy of an island, and copies of all islands | `40`, `8` |
| `MAX_HOMES` | Home islands open at once. One closes when its last visitor leaves | `60` |
| `NEW_PER_HOUR`, `TRUST_PROXY` | New players per address per hour. See `.env.example` before setting the second | `60`, `0` |
| `DRAIN_SECONDS` | How long a stopping server waits for races to finish | `8` |
| `NODE_ENV` | `development` or `production` | |

A wrong setting stops the server with a message that names it. `/health` answers `ok`, `saved_since` in `/status` is when the database was begun (if that changes with a deploy, `DATA_DIR` is not permanent), and `/status` gives player counts, memory and how long a server tick takes. On a normal stop (SIGTERM) the server saves where everybody is, tells them, and their pages come back by themselves.

**On Render:** `render.yaml` holds the whole setup. In the Render dashboard choose New, then Blueprint, and pick this repository. It uses a paid plan, because free ones cannot keep the records. Every push to `main` deploys again and ends the races being run.

Run a single instance: the world, races and matchmaking live in its memory.

## Look after it

Run these on the server's machine, in the game's folder and with the same `DATA_DIR`. They work while the server runs. A player's code is in each report.

```bash
node moderate.js reports
node moderate.js mute CODE 60
node moderate.js ban CODE 7
node moderate.js rename CODE
node moderate.js settle REPORT_NUMBER
node moderate.js backup
```

`mute` takes minutes and `ban` days; 0 lifts either. The server makes a backup every day in `DATA_DIR/backups` and keeps seven. If the database is damaged, it restores the newest good one by itself. To go back by hand, stop the server, move `ghost-route.db` and any `ghost-route.db-wal` and `-shm` files elsewhere, copy a backup to `ghost-route.db`, and start again.

### Watch it

- `/status` shows players, races, memory, how long a round of work takes (`loop`, in ms) and `freezes`: how often and how long the whole server stood still. Freezes above half a second mean that the plan is too small or shares its processor.
- `BACKUP_URL`, `BACKUP_KEY` and `BACKUP_SECRET` send each day's backup to a private S3 bucket. `REPORT_WEBHOOK` tells a Discord or Slack channel that a player was reported. `METRICS_KEY` opens `/metrics` for Prometheus. `.env.example` describes them.
- `node --no-warnings moderate.js look <code>` shows everything ever reported about a player.
- `node --no-warnings test/load.js 30 5 30` plays with 30 players in the world and 5 races for 30 seconds, and prints what that costs.

## Files

- `src/game.html`: the game itself. Run `npm run build` after changing it, which writes `index.html`.
- `src/regions.js`, `src/life.js`: the islands and what is on them, and the rules for hearts, punches, creatures, treasure and events.
- `src/quests.js`: quests and fish. `src/deeds_page.js`: how they and a boss's health are shown.
- `src/land.js`: the endless land, worked out from its seed. `src/land_page.js`: how it looks. `src/wonders.js`: its 15 kinds of landmark and the floating islands. `src/wonder_page.js`: how those look.
- `src/caves.js`: caves and digging: how hollow the rock is at every metre, worked out from the seed. `src/gather.js`: what the pickaxe does, what falls and what it leaves behind. `src/rock_page.js`: how caves, holes and falling things look.
- `src/items.js`: materials, the two tools and their better versions, recipes and building pieces.
- `src/weapons.js`: what every weapon is and does. `src/weapon_page.js`: how weapons look, move and sound, the weapon wheel, the wand's transformation. `src/keys_page.js`: every control, its default and the page that changes it.
- `src/look_page.js`: quality levels, shadows, sky light and materials. `src/touch_page.js`: touch controls.
- `src/world_page.js`, `src/life_page.js`, `src/beast_page.js`, `src/craft_page.js`: the page's side of the shared world, how life and creatures on it look, how it runs in singleplayer, and the bag and building. All of them are packed into `index.html`.
- `server.js`, `room.js`, `store.js`: website and matchmaking, one race, the database.
- `world.js`, `party.js`, `names.js`, `config.js`, `ops.js`: one copy of an island, parties, the rules for names, settings, backups elsewhere and metrics.
- `progress.js`, `chat.js`, `moderate.js`: what players own and may wear, the rules for chat, the owner's tool for reports.
- `sim.js`: takes the race rules out of `index.html`, so the server and the page run the same code.
- `courses.json`: the online courses. Run `node build_courses.js` after changing the course generator. Add new courses only at the end of its list: records are kept by position.
- `bot.js`: scripted players, for example `node bot.js ws://localhost:8080/ws 3`.

## Tests

`npm test` checks the world, the endless land and its landmarks, hills, caves and digging, passwords, fights and treasure, weapons, making and building, quests and fishing, what players own and say, the online rules, a server that freezes, backups and metrics, without a browser. GitHub runs it on every push, with the menu, a solo run, touch controls and graphics settings in a real browser. The other files in `test/` need Playwright and are run one at a time, such as `node test/test_page.js`. `test/test_arms.js` takes a part to run alone: `solo`, `arms`, `wand`, `keep` or `online`, and `test/test_deeds.js` takes `solo` or `party`.

## Credits

three.js, FastNoiseLite and Jolt Physics, with their licences in `src/lib`. Motion capture: mocap.cs.cmu.edu, created with funding from NSF EIA-0196217.

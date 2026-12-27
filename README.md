# Maworld and Ghost Route

Maworld is a shared world of floating islands for the browser: run, climb and glide with whoever is there, form a party, and walk through a gate of light into Ghost Route, the race. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it is built, what is done and what comes next.

Ghost Route is a 3D parkour racing game. Run through generated cities and floating islands, race recorded ghosts, bottle them, and use them to reach places you otherwise could not. Up to 8 players race live. The music is one piece whose instruments come and go with what you do.

## Run it

Needs Node 22.13 or newer.

```bash
npm install
npm start
```

Open http://localhost:8080. For more players on the same computer, open http://localhost:8080/?as=2, `?as=3` and so on: each is a player of their own.

While working on the code, `npm run dev` builds the page, reads settings from `.env` (copy `.env.example`) and restarts the server when a file changes. After changing something in `src`, run `npm run build` too.

`index.html` also works on its own, opened as a file, without multiplayer.

## Host it

The server needs a host that keeps one process running and allows WebSockets. The `Dockerfile` is ready to use.

| Setting | Meaning | Default |
| --- | --- | --- |
| `PORT` | Port to listen on | `8080` |
| `DATA_DIR` | Where players, records and recordings are kept. Put it on permanent storage | `data`, or `/data` in Docker |
| `MAX_ROOMS` | Races at the same time | `60` |
| `MAX_PLAYERS` | Players connected at once | `200` |
| `WORLD_SIZE`, `MAX_WORLDS` | Players in one copy of an island, and copies of all islands | `40`, `8` |
| `NEW_PER_HOUR`, `TRUST_PROXY` | New players per address per hour. See `.env.example` before setting the second | `60`, `0` |
| `DRAIN_SECONDS` | How long a stopping server waits for races to finish | `8` |
| `NODE_ENV` | `development` or `production` | |

A wrong setting stops the server with a message that names it. `/health` answers `ok`, and `/status` gives player counts, memory and how long a server tick takes. On a normal stop (SIGTERM) the server saves where everybody is, tells them, and their pages come back by themselves.

**On Render:** `render.yaml` holds the whole setup. In the Render dashboard choose New, then Blueprint, and pick this repository. It uses a paid plan, because free ones cannot keep the records. Every push to `main` deploys again and ends the races being run.

Run a single instance: the world, races and matchmaking live in its memory.

## Files

- `src/game.html`: the game itself. Run `npm run build` after changing it, which writes `index.html`.
- `src/regions.js`, `src/world_page.js`: the islands, and the page's side of the shared world. Also packed into `index.html`.
- `server.js`, `room.js`, `store.js`: website and matchmaking, one race, the database.
- `world.js`, `party.js`, `names.js`, `config.js`: one copy of an island, parties, the rules for names, settings.
- `sim.js`: takes the race rules out of `index.html`, so the server and the page run the same code.
- `courses.json`: the online courses. Run `node build_courses.js` after changing the course generator. Add new courses only at the end of its list: records are kept by position.
- `bot.js`: scripted players, for example `node bot.js ws://localhost:8080/ws 3`.

## Tests

`npm test` checks the world and the online rules, without a browser. The other files in `test/` need Playwright and are run one at a time, such as `node test/test_page.js`.

## Credits

three.js, FastNoiseLite and Jolt Physics, with their licences in `src/lib`. Motion capture: mocap.cs.cmu.edu, created with funding from NSF EIA-0196217.

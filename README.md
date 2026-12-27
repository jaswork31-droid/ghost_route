# Ghost Route

A 3D parkour racing game for the browser. Run through generated cities and floating islands, race recorded ghosts, bottle them, and use them to reach places you otherwise could not. Up to 8 players race live. The music is one piece whose instruments come and go with what you do.

## Run it

Needs Node 22.13 or newer.

```bash
npm install
npm start
```

Open http://localhost:8080. For a second player on the same computer, use another browser: two tabs in one browser are the same player.

`index.html` also works on its own, opened as a file, without multiplayer.

## Host it

The server needs a host that keeps one process running and allows WebSockets. The `Dockerfile` is ready to use.

| Setting | Meaning | Default |
| --- | --- | --- |
| `PORT` | Port to listen on | `8080` |
| `DATA_DIR` | Where players, records and recordings are kept. Put it on permanent storage | `data`, or `/data` in Docker |
| `MAX_ROOMS` | Races at the same time | `60` |

**On Render:** `render.yaml` holds the whole setup. In the Render dashboard choose New, then Blueprint, and pick this repository. It uses a paid plan, because free ones cannot keep the records. Every push to `main` deploys again and ends the races being run.

Run a single instance: races and matchmaking live in its memory.

## Files

- `src/game.html`: the game itself. Run `npm run build` after changing it, which writes `index.html`.
- `server.js`, `room.js`, `store.js`: website and matchmaking, one race, the database.
- `sim.js`: takes the race rules out of `index.html`, so the server and the page run the same code.
- `courses.json`: the online courses. Run `node build_courses.js` after changing the course generator. Add new courses only at the end of its list: records are kept by position.
- `bot.js`: scripted players, for example `node bot.js ws://localhost:8080/ws 3`.

## Tests

`npm test` checks the online rules. The other files in `test/` need Playwright and are run one at a time, such as `node test/test_page.js`.

## Credits

three.js, FastNoiseLite and Jolt Physics, with their licences in `src/lib`. Motion capture: mocap.cs.cmu.edu, created with funding from NSF EIA-0196217.

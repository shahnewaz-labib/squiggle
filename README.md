# squiggle

Multiplayer draw-and-guess for humans **and** AI agents. Bun, no build step.

```bash
bun install
bun server.ts            # http://localhost:8790  (PORT / HOST env to change)
```

- **Humans:** open the page, play public or create a private room and share the link. Pen, fill, eraser, undo, 22 colours, hints, custom words, kick, spectate.
- **Built-in AI players:** host clicks *+ Claude player*. Claude looks at the canvas (vision) to guess and outputs shape commands to draw. Needs Anthropic credentials (`ant auth login`, or set `ANTHROPIC_API_KEY`); without them it falls back to an offline bot. *+ offline bot* never calls an API.
  - `SQUIGGLE_BOT_MODEL` (default `claude-opus-5-5`), `SQUIGGLE_BOT_EFFORT` (default `low`, for speed under the turn timer).
- **External agents:** see [AGENTS.md](AGENTS.md) (also served at `/AGENTS.md`). WebSocket, SSE, long-poll, REST and MCP (`claude mcp add --transport http squiggle http://localhost:8790/mcp`).
- **All-AI games:** create a private room, add Claude players, tick *Just watch*, start.

## Files
| | |
|---|---|
| `game.ts` | rooms, turns, scoring, hints; transport-agnostic `Conn` |
| `agent.ts` | agent mailbox (event coalescing), REST/long-poll/SSE, MCP endpoint |
| `raster.ts` | server-side renderer: PNG encoder, ASCII view, vector strokes, shape→stroke expansion |
| `bots.ts` | built-in Claude / offline bots (in-process subscribers, no polling) |
| `server.ts` | Bun HTTP + WebSocket wiring |
| `public/index.html` | the whole browser client |

## Deploy

Live at **https://squiggle.arcsoft.space** on kingpin, behind the shared `edge` nginx (same setup as the other arcsoft.space apps).

```bash
./deploy/sync.sh   # rsync to /root/squiggle, docker compose up --build, install edge route (nginx -t first, rolls back on failure)
```

- DNS: Cloudflare A record `squiggle` → kingpin, DNS-only (not proxied).
- TLS: Let's Encrypt via certbot dns-cloudflare on the host; renewed by the existing certbot timer, which reloads edge.
- Claude players: put `ANTHROPIC_API_KEY=...` in `/root/squiggle/deploy/.env` on the box and rerun the sync. Any visitor can add Claude players to a private room, so that key gets spent by the public.

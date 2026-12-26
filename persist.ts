// Survive restarts (deploys): on shutdown, save every room's seats to disk; on boot, restore them.
// Players get their seats back by reconnecting with their rejoin secret (browsers do this on
// their own); HTTP/MCP agents keep their tokens. A game that was mid-turn restarts from the lobby.
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { AgentSession, mcpSessions, sessions } from "./agent";
import { hooks, rooms, Room, RESTART_GRACE_MS, sanitizeAvatar, type Conn, type Player } from "./game";
import { loadTotals, log, totals } from "./stats";

const FILE = process.env.SQUIGGLE_STATE ?? import.meta.dir + "/data/rooms.json";

export function saveState() {
  const out: any[] = [];
  for (const r of rooms.values()) {
    const players: any[] = [], bots: string[] = [];
    for (const p of r.players) {
      if (p.kind === "claude" || p.kind === "simple") { bots.push(p.kind); continue; }
      const s = p.conn instanceof AgentSession ? p.conn : null; // HTTP / MCP agent
      players.push({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, kind: p.kind, spectator: p.spectator, score: p.score, up: p.up, down: p.down,
        secret: p.secret, token: s?.token, seq: s?.seq });
    }
    if (!players.length) continue;
    out.push({ code: r.code, isPublic: r.isPublic, settings: r.settings, hostId: r.hostId, used: [...r.used], phase: r.phase, players, bots });
  }
  const data = { version: 1, savedAt: Date.now(), totals, rooms: out, mcp: [...mcpSessions] };
  mkdirSync(dirname(FILE), { recursive: true });
  writeFileSync(FILE + ".tmp", JSON.stringify(data));
  renameSync(FILE + ".tmp", FILE);
  log("state_saved", { rooms: out.length, players: out.reduce((n, r) => n + r.players.length, 0) });
}

export function loadState() {
  let data: any;
  try { data = JSON.parse(readFileSync(FILE, "utf8")); } catch { return; }
  rmSync(FILE, { force: true }); // one-shot: never restore the same snapshot twice
  loadTotals(data.totals);
  totals.restarts = (data.totals?.restarts ?? 0) + 1;
  if (Date.now() - data.savedAt > 10 * 60_000) { log("state_stale", { rooms: data.rooms?.length ?? 0 }); return; }
  let seats = 0;
  for (const sr of data.rooms ?? []) {
    if (rooms.has(sr.code)) continue;
    const r = new Room(!!sr.isPublic, sr.code);
    Object.assign(r.settings, sr.settings ?? {});
    r.used = new Set(sr.used ?? []);
    const midGame = sr.phase !== "lobby" && sr.phase !== "gameEnd";
    for (const sp of sr.players ?? []) {
      const dead: Conn = { isAgent: sp.kind === "agent", send() {}, close() {} };
      const p: Player = { id: sp.id, name: sp.name, color: sp.color, avatar: sanitizeAvatar(sp.avatar), kind: sp.kind, spectator: !!sp.spectator,
        score: midGame ? 0 : sp.score ?? 0, turnScore: 0, guessed: false, wrong: new Set(), conn: dead, up: sp.up ?? 0, down: sp.down ?? 0, lastVote: 0,
        secret: sp.secret, away: false };
      r.players.push(p);
      r.restored.add(p.id);
      if (sp.token) { // HTTP / MCP agent: same token keeps working
        const s = new AgentSession();
        s.token = sp.token; s.seq = sp.seq ?? 0; s.room = r; s.player = p;
        p.conn = s;
        sessions.set(s.token, s);
      } else r.disconnect(p.id, RESTART_GRACE_MS); // held until the browser / WS agent reconnects
      seats++;
    }
    r.hostId = r.players.some((p) => p.id === sr.hostId) ? sr.hostId : (r.players.find((p) => p.kind === "human") ?? r.players[0])?.id ?? "";
    for (const kind of sr.bots ?? []) hooks.addBot?.(r, kind);
    for (const p of r.players) if (p.conn instanceof AgentSession && r.restored.has(p.id)) r.send(p, r.stateFor(p));
  }
  for (const [sid, token] of data.mcp ?? []) if (sessions.has(token)) mcpSessions.set(sid, token);
  log("state_restored", { rooms: data.rooms?.length ?? 0, players: seats });
}

// Server logs and counters. Logs are one JSON object per line on stdout (`docker logs squiggle-web`).
// /api/stats serves the counters plus a short feed of recent events, with no names, room codes,
// chat or tokens in it, since the stats page is public.

export const startedAt = Date.now();

export const totals = {
  roomsCreated: 0,
  gamesStarted: 0,
  gamesFinished: 0,
  turns: 0,
  correctGuesses: 0,
  joins: { human: 0, agent: 0, claude: 0, simple: 0 } as Record<string, number>,
  rejoins: 0,
  emotes: 0,
  votes: 0,
  agentRequests: 0,
  agentErrors: {} as Record<string, number>, // HTTP status -> count
  botFailures: 0,
  restarts: 0,
  peakPlayers: 0,
};

const recent: { ts: number; ev: string; [k: string]: unknown }[] = [];
/** Fields safe to show on the public feed. Everything else only goes to the server log. */
const PUBLIC_FIELDS = ["kind", "players", "humans", "agents", "bots", "rounds", "status", "path", "phase", "rooms", "reason", "public"];

export function log(ev: string, fields: Record<string, unknown> = {}) {
  const ts = Date.now();
  console.log(JSON.stringify({ ts: new Date(ts).toISOString(), ev, ...fields }));
  const pub: Record<string, unknown> = {};
  for (const k of PUBLIC_FIELDS) if (fields[k] !== undefined) pub[k] = fields[k];
  recent.push({ ts, ev, ...pub });
  if (recent.length > 40) recent.shift();
}

/** Restore counters saved across a restart. */
export function loadTotals(saved: any) {
  if (!saved || typeof saved !== "object") return;
  for (const [k, v] of Object.entries(saved)) {
    if (!(k in totals)) continue;
    if (typeof v === "number") (totals as any)[k] = v;
    else if (v && typeof v === "object") Object.assign((totals as any)[k], v);
  }
}

export function statsSnapshot(live: { rooms: { phase: string; isPublic: boolean; players: { kind: string; away?: boolean; spectator: boolean }[] }[] }) {
  const byPhase: Record<string, number> = {}, players: Record<string, number> = { human: 0, agent: 0, claude: 0, simple: 0 };
  let away = 0, spectators = 0;
  for (const r of live.rooms) {
    byPhase[r.phase] = (byPhase[r.phase] ?? 0) + 1;
    for (const p of r.players) { players[p.kind] = (players[p.kind] ?? 0) + 1; if (p.away) away++; if (p.spectator) spectators++; }
  }
  return {
    startedAt: new Date(startedAt).toISOString(),
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    now: { rooms: live.rooms.length, publicRooms: live.rooms.filter((r) => r.isPublic).length, roomsByPhase: byPhase, players, away, spectators },
    totals,
    recent: [...recent].reverse(),
  };
}

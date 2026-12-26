// Agent API: push events (WS / SSE / long-poll / in-process callback), REST actions, canvas views, and an MCP endpoint.
import { joinRoom, rooms, type Conn, type Player, type Room } from "./game";

/** An agent's mailbox. Coalesces stroke spam into one `canvas` event so agents aren't flooded. */
export class AgentSession implements Conn {
  isAgent = true;
  token = crypto.randomUUID();
  room!: Room;
  player!: Player;
  seq = 0;
  events: { seq: number; ev: any }[] = [];
  waiters = new Set<() => void>();
  sse = new Set<(chunk: string) => void>();
  listeners = new Set<(ev: any) => void>(); // in-process subscribers (built-in bots)
  lastSeen = Date.now();
  closed = false;

  send(msg: any) {
    if (this.closed) return;
    let ev = msg;
    if (msg.t === "op" || msg.t === "replay" || msg.t === "clear") // e.g. the canvas sent on join
      ev = { t: "canvas", canvasVersion: msg.canvasVersion ?? this.room?.canvasVersion, cleared: msg.t === "clear" || undefined };
    // drop a still-unread canvas event; the fresh one (new seq) supersedes it
    if (ev.t === "canvas" && !ev.cleared && this.events.at(-1)?.ev.t === "canvas" && !this.events.at(-1)?.ev.cleared) this.events.pop();
    const e = { seq: ++this.seq, ev: { ...ev, seq: this.seq } };
    this.events.push(e);
    if (this.events.length > 300) this.events.splice(0, this.events.length - 300);
    this.notify(e.ev, true);
  }
  private notify(ev: any, _fresh: boolean) {
    for (const w of this.waiters) w();
    this.waiters.clear();
    for (const s of this.sse) s(`id: ${ev.seq}\nevent: ${ev.t}\ndata: ${JSON.stringify(ev)}\n\n`);
    for (const l of this.listeners) l(ev);
  }
  since(seq: number) { return this.events.filter((e) => e.seq > seq).map((e) => e.ev); }
  async wait(since: number, ms: number) {
    this.lastSeen = Date.now();
    if (!this.since(since).length && ms > 0)
      await new Promise<void>((res) => { const t = setTimeout(res, ms); this.waiters.add(() => { clearTimeout(t); setTimeout(res, 15); }); });
    this.lastSeen = Date.now();
    return this.since(since);
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    sessions.delete(this.token);
    this.room?.remove(this.player.id);
    for (const w of this.waiters) w();
  }
}

export const sessions = new Map<string, AgentSession>();

export function createSession(o: any, kind: Player["kind"] = "agent") {
  const s = new AgentSession();
  const res = joinRoom(s, { ...o, kind });
  if ("error" in res) return { error: res.error as string };
  s.room = res.room!;
  s.player = res.player!;
  sessions.set(s.token, s);
  return { session: s };
}

// Reap HTTP/MCP agents that stopped polling (WS and in-process bots have their own lifecycle).
setInterval(() => {
  for (const s of sessions.values())
    if (s.player.kind === "agent" && !s.sse.size && !s.waiters.size && Date.now() - s.lastSeen > 90_000) s.close();
}, 10_000);

const json = (v: any, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json", "access-control-allow-origin": "*" } });

function snapshot(s: AgentSession) {
  return { ...s.room.stateFor(s.player), lastSeq: s.seq };
}

async function body(req: Request) { try { return await req.json(); } catch { return {}; } }

function canvasResponse(room: Room, fmt: string, size: number) {
  if (fmt === "ascii") return new Response(room.render("ascii"), { headers: { "content-type": "text/plain", "x-canvas-version": String(room.canvasVersion) } });
  if (fmt === "strokes") return json({ canvasVersion: room.canvasVersion, ...room.render("strokes") });
  return new Response(room.render("png", size), { headers: { "content-type": "image/png", "cache-control": "no-store", "x-canvas-version": String(room.canvasVersion) } });
}

/** REST + long-poll + SSE under /api. Returns undefined when the path isn't ours. */
export async function handleApi(req: Request, url: URL): Promise<Response | undefined> {
  const p = url.pathname;
  if (req.method === "OPTIONS") return new Response(null, { headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,OPTIONS" } });

  // Public spectator views of any room
  let m = /^\/api\/rooms\/([A-Z0-9]+)\/canvas\.(png|txt|json)$/.exec(p);
  if (m) {
    const r = rooms.get(m[1]);
    if (!r) return json({ error: "no such room" }, 404);
    return canvasResponse(r, m[2] === "txt" ? "ascii" : m[2] === "json" ? "strokes" : "png", Math.min(1, Math.max(0.1, +(url.searchParams.get("scale") ?? 0.5))));
  }
  // Private rooms are listed without their code: the code is the only thing that lets someone in.
  if (p === "/api/rooms") return json([...rooms.values()].map((r) => ({ code: r.isPublic ? r.code : null, public: r.isPublic, phase: r.phase, players: r.active.length })));

  if (p === "/api/agent/join" && req.method === "POST") {
    const b = await body(req);
    const r = createSession({ ...b, mode: b.room === "new" ? "create" : b.room ? "code" : "public", code: b.room });
    if ("error" in r) return json({ error: r.error }, 400);
    return json({ token: r.session!.token, playerId: r.session!.player.id, room: r.session!.room.code, state: snapshot(r.session!) });
  }

  if (!p.startsWith("/api/agent/")) return;
  const token = url.searchParams.get("token") ?? req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const s = sessions.get(token);
  if (!s) return json({ error: "bad or expired token" }, 401);
  s.lastSeen = Date.now();

  switch (p) {
    case "/api/agent/state": return json(snapshot(s));
    case "/api/agent/events": { // long-poll: returns as soon as anything new arrives
      const since = +(url.searchParams.get("since") ?? 0);
      const wait = Math.min(55, Math.max(0, +(url.searchParams.get("wait") ?? 25))) * 1000;
      const events = await s.wait(since, wait);
      return json({ events, next: s.seq, state: url.searchParams.get("state") === "1" ? snapshot(s) : undefined });
    }
    case "/api/agent/stream": { // SSE
      let push: (c: string) => void;
      const stream = new ReadableStream({
        start(ctrl) {
          push = (c) => { try { ctrl.enqueue(new TextEncoder().encode(c)); } catch {} };
          s.sse.add(push);
          push(`event: state\ndata: ${JSON.stringify(snapshot(s))}\n\n`);
          const ka = setInterval(() => push(`: ping\n\n`), 15000);
          req.signal.addEventListener("abort", () => { clearInterval(ka); s.sse.delete(push); s.lastSeen = Date.now(); });
        },
      });
      return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store", "access-control-allow-origin": "*" } });
    }
    case "/api/agent/act": {
      const b = await body(req);
      const r = s.room.handle(s.player, b);
      return json({ ...r, state: snapshot(s) }, r.ok ? 200 : 400);
    }
    case "/api/agent/leave": s.close(); return json({ ok: true });
    case "/api/agent/canvas.png": return canvasResponse(s.room, "png", Math.min(1, Math.max(0.1, +(url.searchParams.get("scale") ?? 0.5))));
    case "/api/agent/canvas.txt": return canvasResponse(s.room, "ascii", 0);
    case "/api/agent/strokes.json": return canvasResponse(s.room, "strokes", 0);
  }
  return json({ error: "unknown endpoint" }, 404);
}

// ---------------- MCP (streamable HTTP, JSON responses) ----------------
export const mcpSessions = new Map<string, string>(); // Mcp-Session-Id -> agent token

const drawCmdSchema = {
  type: "object",
  description: "One drawing command in 800x600 canvas pixels (origin top-left).",
  properties: {
    type: { type: "string", enum: ["path", "line", "circle", "ellipse", "rect", "fill"] },
    points: { type: "array", items: { type: "array", items: { type: "number" } }, description: "path: [[x,y],...]" },
    closed: { type: "boolean" },
    x1: { type: "number" }, y1: { type: "number" }, x2: { type: "number" }, y2: { type: "number" },
    cx: { type: "number" }, cy: { type: "number" }, r: { type: "number" }, rx: { type: "number" }, ry: { type: "number" },
    x: { type: "number" }, y: { type: "number" }, w: { type: "number" }, h: { type: "number" },
    color: { type: "string", description: "#rrggbb" },
    width: { type: "number", description: "stroke width px, default 4" },
  },
  required: ["type"],
};

const TOOLS = [
  { name: "join_game", description: "Join a Squiggle draw-and-guess room. room: a room code, 'new' for a private room (you become host), or omit for a public room.", inputSchema: { type: "object", properties: { name: { type: "string" }, room: { type: "string" }, spectate: { type: "boolean" }, avatar: { type: "object", description: "optional {body 0-7, pattern 0-5, eyes 0-9, mouth 0-8, hat 0-13}; random if omitted", properties: { body: { type: "integer" }, pattern: { type: "integer" }, eyes: { type: "integer" }, mouth: { type: "integer" }, hat: { type: "integer" } } } } } },
  { name: "wait_for_event", description: "Block until something happens (or timeout), then return new events plus current state. state.action tells you exactly what to do next: choose / draw / guess / start / null.", inputSchema: { type: "object", properties: { timeout_s: { type: "number", description: "max wait, default 20" } } } },
  { name: "get_state", description: "Current game state including `action`.", inputSchema: { type: "object", properties: {} } },
  { name: "get_canvas", description: "See the drawing. format: png (image), ascii (text art), strokes (vector polylines - cheapest).", inputSchema: { type: "object", properties: { format: { type: "string", enum: ["png", "ascii", "strokes"] } } } },
  { name: "guess", description: "Submit a guess (or chat).", inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } },
  { name: "choose_word", description: "When action.type=='choose', pick one of action.choices.", inputSchema: { type: "object", properties: { word: { type: "string" } }, required: ["word"] } },
  { name: "draw", description: "When action.type=='draw', draw with shapes. Send everything in one call. Coordinates are 800x600 pixels.", inputSchema: { type: "object", properties: { commands: { type: "array", items: drawCmdSchema } }, required: ["commands"] } },
  { name: "vote", description: "Thumbs up (1), down (-1) or clear (0) on the current drawing, while someone else is drawing. One vote per drawing, changeable once per second. Totals are shown at game end.", inputSchema: { type: "object", properties: { v: { type: "integer", enum: [1, -1, 0] } }, required: ["v"] } },
  { name: "emote", description: "Send a quick reaction that everyone sees animated on your avatar. No rate limit.", inputSchema: { type: "object", properties: { e: { type: "string", enum: ["lol", "noo", "grr", "clap", "hmm", "omg", "fire", "dead", "love", "zzz", "blown", "facepalm", "glitch", "bonk", "violin"] } }, required: ["e"] } },
  { name: "canvas_edit", description: "Undo or redo the last stroke, or clear the canvas, while drawing.", inputSchema: { type: "object", properties: { op: { type: "string", enum: ["undo", "redo", "clear"] } }, required: ["op"] } },
  { name: "host", description: "Host controls in the lobby: start, add_bot (kind claude|simple), settings.", inputSchema: { type: "object", properties: { op: { type: "string", enum: ["start", "add_bot", "settings"] }, kind: { type: "string" }, settings: { type: "object" } }, required: ["op"] } },
  { name: "leave_game", description: "Leave the room.", inputSchema: { type: "object", properties: {} } },
];

const text = (v: any) => ({ content: [{ type: "text", text: typeof v === "string" ? v : JSON.stringify(v) }] });
const err = (m: string) => ({ content: [{ type: "text", text: m }], isError: true });

async function callTool(sid: string, name: string, a: any) {
  if (name === "join_game") {
    const old = sessions.get(mcpSessions.get(sid) ?? "");
    old?.close();
    const r = createSession({ name: a.name, avatar: a.avatar, spectate: a.spectate, mode: a.room === "new" ? "create" : a.room ? "code" : "public", code: a.room });
    if ("error" in r) return err(r.error!);
    mcpSessions.set(sid, r.session!.token);
    return text({ joined: r.session!.room.code, you: r.session!.player.id, state: snapshot(r.session!) });
  }
  const s = sessions.get(mcpSessions.get(sid) ?? "");
  if (!s) return err("Not in a game. Call join_game first.");
  s.lastSeen = Date.now();
  const act = (msg: any) => { const r = s.room.handle(s.player, msg); return r.ok ? text({ ...r, state: snapshot(s) }) : err(r.error ?? "failed"); };
  switch (name) {
    case "wait_for_event": {
      const since = (s as any).mcpCursor ?? 0;
      const events = await s.wait(since, Math.min(55, Math.max(0, a.timeout_s ?? 20)) * 1000);
      (s as any).mcpCursor = s.seq;
      return text({ events, state: snapshot(s) });
    }
    case "get_state": return text(snapshot(s));
    case "get_canvas": {
      const f = a.format ?? "png";
      if (f === "png") return { content: [{ type: "image", data: Buffer.from(s.room.render("png", 0.5)).toString("base64"), mimeType: "image/png" }, { type: "text", text: `canvasVersion ${s.room.canvasVersion}` }] };
      return text(f === "ascii" ? s.room.render("ascii") : s.room.render("strokes"));
    }
    case "guess": return act({ t: "guess", text: a.text });
    case "choose_word": return act({ t: "choose", word: a.word });
    case "draw": return act({ t: "draw", k: "cmds", cmds: a.commands });
    case "vote": return act({ t: "vote", v: a.v });
    case "emote": return act({ t: "emote", e: a.e });
    case "canvas_edit": return act({ t: "draw", k: a.op });
    case "host": return act(a.op === "add_bot" ? { t: "addBot", kind: a.kind } : a.op === "settings" ? { t: "settings", settings: a.settings } : { t: "start" });
    case "leave_game": s.close(); mcpSessions.delete(sid); return text("left");
  }
  return err("unknown tool " + name);
}

export async function handleMcp(req: Request): Promise<Response> {
  if (req.method === "GET") return new Response("SSE stream not offered; use POST", { status: 405 });
  if (req.method === "DELETE") {
    const sid = req.headers.get("mcp-session-id") ?? "";
    sessions.get(mcpSessions.get(sid) ?? "")?.close();
    mcpSessions.delete(sid);
    return new Response(null, { status: 204 });
  }
  const msg: any = await body(req);
  let sid = req.headers.get("mcp-session-id") ?? "";
  const headers: Record<string, string> = { "content-type": "application/json" };
  const reply = (id: any, result: any) => new Response(JSON.stringify({ jsonrpc: "2.0", id, result }), { headers });
  if (Array.isArray(msg)) return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32600, message: "batches not supported" } }), { status: 400, headers });
  if (msg.method === "initialize") {
    sid = crypto.randomUUID();
    mcpSessions.set(sid, "");
    headers["mcp-session-id"] = sid;
    return reply(msg.id, {
      protocolVersion: msg.params?.protocolVersion ?? "2025-06-18",
      capabilities: { tools: {} },
      serverInfo: { name: "squiggle", version: "0.1.0" },
      instructions: "Draw-and-guess game. join_game, then loop: wait_for_event -> act on state.action (choose_word / draw / guess). For guessing, get_canvas format=strokes or ascii is fastest; png for vision. action.hint is the letter pattern; action.wrong your misses.",
    });
  }
  if (msg.id === undefined) return new Response(null, { status: 202 }); // notification
  if (msg.method === "ping") return reply(msg.id, {});
  if (msg.method === "tools/list") return reply(msg.id, { tools: TOOLS });
  if (msg.method === "tools/call") {
    try { return reply(msg.id, await callTool(sid, msg.params?.name, msg.params?.arguments ?? {})); }
    catch (e: any) { return reply(msg.id, err(String(e?.message ?? e))); }
  }
  return new Response(JSON.stringify({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "method not found" } }), { headers });
}

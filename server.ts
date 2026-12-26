// Squiggle — multiplayer draw-and-guess for humans and AI agents. Bun server.
import type { ServerWebSocket } from "bun";
import { joinRoom, rooms, RESTART_GRACE_MS, type Conn, type Player, type Room } from "./game";
import { handleApi, handleMcp } from "./agent";
import { loadState, saveState } from "./persist";
import { log, statsSnapshot, totals } from "./stats";
import { botStatus } from "./bots";
import QRCode from "qrcode";

const PORT = Number(process.env.PORT ?? 8790);
const PUBLIC = import.meta.dir + "/public";
const ROOT = import.meta.dir;

type WSData = { room?: Room; player?: Player; conn?: Conn };

Bun.serve<WSData>({
  // Bun closes a socket after 10 s of silence by default, which cut agent long-polls and MCP
  // wait_for_event (up to 55 s) and quiet SSE streams (pinged every 15 s); nginx then answered 502.
  idleTimeout: 120,
  port: PORT,
  hostname: process.env.HOST ?? "0.0.0.0",
  async fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname === "/ws") {
      if (server.upgrade(req, { data: {} })) return;
      return new Response("upgrade failed", { status: 400 });
    }
    if (url.pathname === "/mcp") return countAgent(url, await handleMcp(req));
    if (url.pathname === "/api/stats") return Response.json(statsSnapshot({ rooms: [...rooms.values()] }), { headers: { "cache-control": "no-store", "access-control-allow-origin": "*" } });
    if (url.pathname === "/stats") return new Response(Bun.file(PUBLIC + "/stats.html"));
    const qr = /^\/qr\/([A-Z0-9]{6})\.svg$/.exec(url.pathname);
    if (qr) { // invite QR for a room; behind the edge proxy the public scheme comes from X-Forwarded-Proto
      const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
      const link = `${proto}://${req.headers.get("host") ?? url.host}/?r=${qr[1]}`;
      const svg = await QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#2b2620", light: "#ffffff" } });
      return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=3600" } });
    }
    if (url.pathname === "/api/bots") return Response.json(botStatus());
    if (url.pathname.startsWith("/api/")) {
      const res = (await handleApi(req, url)) ?? new Response("not found", { status: 404 });
      return url.pathname.startsWith("/api/agent/") ? countAgent(url, res) : res;
    }
    if (url.pathname === "/AGENTS.md") return new Response(Bun.file(ROOT + "/AGENTS.md"), { headers: { "content-type": "text/markdown; charset=utf-8" } });
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    if (path.includes("..")) return new Response("no", { status: 400 });
    const f = Bun.file(PUBLIC + path);
    return (await f.exists()) ? new Response(f) : new Response("not found", { status: 404 });
  },
  websocket: {
    maxPayloadLength: 256 * 1024,
    message(ws: ServerWebSocket<WSData>, raw) {
      let msg: any;
      try { msg = JSON.parse(String(raw)); } catch { return; }
      const d = ws.data;
      if (msg.t === "join" && !d.room) {
        const conn: Conn = { isAgent: !!msg.agent, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close() };
        const r = joinRoom(conn, { ...msg, kind: msg.agent ? "agent" : "human" });
        if ("error" in r) { ws.send(JSON.stringify({ t: "error", text: r.error, gone: (r as any).gone })); return; }
        d.room = r.room; d.player = r.player; d.conn = conn;
        return;
      }
      if (!d.room || !d.player || !d.room.get(d.player.id)) return;
      const res = d.room.handle(d.player, msg);
      if (msg.rid !== undefined) void ws.send(JSON.stringify({ t: "result", rid: msg.rid, ...res })); // request/response for agents
    },
    // A dropped connection keeps its seat for a while (see Room.disconnect); a replaced one (rejoin from a new tab) does nothing.
    close(ws) { const d = ws.data; if (d.room && d.player && d.room.get(d.player.id)?.conn === d.conn) d.room.disconnect(d.player.id); },
  },
});

function countAgent(url: URL, res: Response) {
  totals.agentRequests++;
  if (res.status >= 400) {
    totals.agentErrors[res.status] = (totals.agentErrors[res.status] ?? 0) + 1;
    log("agent_error", { path: url.pathname, status: res.status }); // never the query string: it carries tokens
  }
  return res;
}

// Deploys: tell everyone, save the seats, and come back with them (persist.ts).
let stopping = false;
function shutdown(sig: string) {
  if (stopping) return;
  stopping = true;
  for (const r of rooms.values()) r.broadcast({ t: "restarting", graceSeconds: RESTART_GRACE_MS / 1000 });
  try { saveState(); } catch (e: any) { log("state_save_failed", { reason: String(e?.message ?? e) }); }
  log("shutdown", { reason: sig });
  setTimeout(() => process.exit(0), 150); // let the "restarting" frames flush
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
loadState();

const b = botStatus();
console.log(`Squiggle on http://localhost:${PORT}  (bots: ${b.online ? `${b.model}, effort ${b.effort}` : "offline — " + b.reason})`);

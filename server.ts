// Squiggle — multiplayer draw-and-guess for humans and AI agents. Bun server.
import type { ServerWebSocket } from "bun";
import { joinRoom, type Conn, type Player, type Room } from "./game";
import { handleApi, handleMcp } from "./agent";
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
    if (url.pathname === "/mcp") return handleMcp(req);
    const qr = /^\/qr\/([A-Z0-9]{6})\.svg$/.exec(url.pathname);
    if (qr) { // invite QR for a room; behind the edge proxy the public scheme comes from X-Forwarded-Proto
      const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
      const link = `${proto}://${req.headers.get("host") ?? url.host}/?r=${qr[1]}`;
      const svg = await QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#2b2620", light: "#ffffff" } });
      return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=3600" } });
    }
    if (url.pathname === "/api/bots") return Response.json(botStatus());
    if (url.pathname.startsWith("/api/")) return (await handleApi(req, url)) ?? new Response("not found", { status: 404 });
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
        if ("error" in r) { ws.send(JSON.stringify({ t: "error", text: r.error })); return; }
        d.room = r.room; d.player = r.player; d.conn = conn;
        return;
      }
      if (!d.room || !d.player || !d.room.get(d.player.id)) return;
      const res = d.room.handle(d.player, msg);
      if (msg.rid !== undefined) void ws.send(JSON.stringify({ t: "result", rid: msg.rid, ...res })); // request/response for agents
    },
    close(ws) { const d = ws.data; if (d.room && d.player) d.room.remove(d.player.id); },
  },
});

const b = botStatus();
console.log(`Squiggle on http://localhost:${PORT}  (bots: ${b.online ? `${b.model}, effort ${b.effort}` : "offline — " + b.reason})`);

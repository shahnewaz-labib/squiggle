// Built-in AI players. They use the same AgentSession as external agents, subscribed in-process (zero polling latency).
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { hooks, sanitizeAvatar, HAT_ANTENNA, type Room } from "./game";
import { AgentSession, sessions } from "./agent";
import { WORDS } from "./words";
import { log, totals } from "./stats";

const MODEL = process.env.SQUIGGLE_BOT_MODEL ?? "claude-opus-5-5";
const EFFORT = (process.env.SQUIGGLE_BOT_EFFORT ?? "low") as "low" | "medium" | "high";
const NAMES = ["Pixel", "Doodle", "Sketch", "Crayon", "Inky", "Smudge", "Scribble", "Easel", "Charcoal", "Pastel"];

let client: Anthropic | null = null;
let offlineReason = "";
try { client = new Anthropic(); } catch (e: any) { offlineReason = String(e?.message ?? e); }

const GuessSchema = z.object({
  guess: z.string().describe("single best guess, lowercase"),
  confidence: z.number().describe("0..1"),
});
const DrawSchema = z.object({
  commands: z.array(z.object({
    type: z.enum(["path", "line", "circle", "ellipse", "rect", "fill"]),
    points: z.array(z.array(z.number())).optional(),
    closed: z.boolean().optional(),
    x1: z.number().optional(), y1: z.number().optional(), x2: z.number().optional(), y2: z.number().optional(),
    cx: z.number().optional(), cy: z.number().optional(), r: z.number().optional(), rx: z.number().optional(), ry: z.number().optional(),
    x: z.number().optional(), y: z.number().optional(), w: z.number().optional(), h: z.number().optional(),
    color: z.string().optional(), width: z.number().optional(),
  })),
});

async function ask<T>(schema: z.ZodType<T>, content: Anthropic.Beta.BetaContentBlockParam[], system: string): Promise<T | null> {
  if (!client) throw new Error(offlineReason || "no client");
  const res = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system,
    output_config: { effort: EFFORT, format: betaZodOutputFormat(schema) },
    messages: [{ role: "user", content }],
  });
  if (res.stop_reason === "refusal") return null;
  return (res.parsed_output as T) ?? null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rand = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

class Bot {
  s: AgentSession;
  room: Room;
  offline: boolean;
  busy = false;
  dirty = false;
  lastGuessAt = 0;
  turnKey = "";
  acted = new Set<string>();
  simpleTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(room: Room, kind: "claude" | "simple") {
    this.room = room;
    this.offline = kind === "simple" || !client;
    this.s = new AgentSession();
    this.s.room = room;
    const taken = new Set(room.players.map((p) => p.name));
    const base = NAMES.find((n) => !taken.has(n)) ?? "Bot" + Math.floor(Math.random() * 100);
    this.s.player = room.add(this.s, { id: crypto.randomUUID().slice(0, 8), name: base, color: rand(["#3fb8af", "#8e6bd9", "#4a90d9", "#d96bb5", "#f0a030", "#9be564"]), avatar: { ...sanitizeAvatar(null), hat: HAT_ANTENNA }, kind, spectator: false });
    sessions.set(this.s.token, this.s);
    this.s.listeners.add((ev) => this.onEvent(ev));
    const origClose = this.s.close.bind(this.s);
    this.s.close = () => { if (this.simpleTimer) clearTimeout(this.simpleTimer); origClose(); };
  }

  say(text: string) { this.room.guess(this.s.player, text); }

  /** React like a person would, sometimes. */
  react(options: string[], chance: number) {
    if (Math.random() > chance) return;
    setTimeout(() => !this.s.closed && this.room.handle(this.s.player, { t: "emote", e: rand(options) }), 500 + Math.random() * 1500);
  }

  onEvent(ev: any) {
    if (this.s.closed) return;
    const me = this.s.player.id;
    if (ev.t === "chat" && ev.sys && ev.kind === "correct" && ev.id && ev.id !== me) this.react(["clap", "omg", "love", "blown"], 0.25);
    if (ev.t === "hint" && ev.correct) this.react(["lol", "fire"], 0.5);
    if (ev.t === "turnEnd" && ev.word && !ev.results.find((r: any) => r.id === me)?.gained) this.react(["noo", "dead", "hmm", "facepalm", "violin", "glitch"], 0.3);
    if (ev.t === "emote" && ev.id !== me && ev.e === "grr") this.react(["lol", "zzz", "bonk"], 0.3);
    const action = this.room.actionFor(this.s.player);
    if (!action) return;
    const key = `${this.room.round}:${this.room.drawerId}:${this.room.phase}`;
    if (key !== this.turnKey) { this.turnKey = key; this.lastGuessAt = Date.now(); }
    if (action.type === "choose" && !this.acted.has(key)) {
      this.acted.add(key);
      setTimeout(() => this.room.handle(this.s.player, { t: "choose", word: rand(action.choices!) }), 800 + Math.random() * 1200);
    } else if (action.type === "draw" && !this.acted.has(key)) {
      this.acted.add(key);
      this.drawTurn(action.word!);
    } else if (action.type === "guess" && (ev.t === "canvas" || ev.t === "hint" || ev.t === "state")) {
      this.maybeVote(key);
      this.dirty = true;
      this.pump();
    }
  }

  // Bots are mostly encouraging critics: one vote per drawing, once there's something to judge.
  voted = new Set<string>();
  maybeVote(key: string) {
    if (this.voted.has(key) || this.room.ops.length < 30) return;
    this.voted.add(key);
    const r = Math.random();
    const v = r < 0.6 ? 1 : r < 0.75 ? -1 : 0;
    if (v) setTimeout(() => this.room.handle(this.s.player, { t: "vote", v }), 2000 + Math.random() * 6000);
  }

  // ---------------- guessing ----------------
  async pump() {
    if (this.busy) return;
    const a = this.room.actionFor(this.s.player);
    if (a?.type !== "guess" || !this.dirty) return;
    const gap = (this.offline ? 4500 + Math.random() * 4000 : 2500) - (Date.now() - this.lastGuessAt);
    if (gap > 0 || this.room.ops.length < 8) {
      if (!this.simpleTimer) this.simpleTimer = setTimeout(() => { this.simpleTimer = null; this.dirty = true; this.pump(); }, Math.max(gap, 1000));
      return;
    }
    this.busy = true;
    this.dirty = false;
    this.lastGuessAt = Date.now();
    const turn = this.turnKey;
    try {
      const g = this.offline ? this.simpleGuess() : await this.claudeGuess();
      if (g && turn === this.turnKey && this.room.actionFor(this.s.player)?.type === "guess") this.say(g);
    } catch (e: any) {
      this.goOffline(e);
    } finally {
      this.busy = false;
      this.lastGuessAt = Date.now();
      this.dirty = true; // keep trying while the turn lasts
      setTimeout(() => this.pump(), 50);
    }
  }

  simpleGuess() {
    const a = this.room.actionFor(this.s.player) as any;
    // No vision and no word list from the server: a naive guess of the right length (what a human sees: the hint).
    const pool = WORDS.filter((w) => w.length === a.length && !a.wrong.includes(w));
    return pool.length ? rand(pool) : null;
  }

  async claudeGuess() {
    const a = this.room.actionFor(this.s.player) as any;
    const png = Buffer.from(this.room.render("png", 0.5)).toString("base64");
    const secs = Math.round((a.deadline - Date.now()) / 1000);
    const out = await ask(GuessSchema, [
      { type: "image", source: { type: "base64", media_type: "image/png", data: png } },
      { type: "text", text: [
        `Word pattern: "${a.hint}" (${a.length} chars; _ = hidden letter, spaces are real).`,
        a.wrong.length ? `Already guessed wrong (don't repeat): ${a.wrong.join(", ")}` : "",
        `${secs}s left. The drawing may be unfinished.`,
      ].filter(Boolean).join("\n") },
    ], "You are playing a draw-and-guess game. Look at the doodle and give your single best guess for the word. It must match the pattern length.");
    return out?.guess?.trim().toLowerCase() || null;
  }

  // ---------------- drawing ----------------
  async drawTurn(word: string) {
    await sleep(600);
    if (this.offline) return this.simpleDraw();
    try {
      const out = await ask(DrawSchema, [{ type: "text", text: `Draw: "${word}"` }],
        "You are the drawer in a draw-and-guess game. Produce a clear, recognizable doodle of the given word on an 800x600 canvas (origin top-left, white background) " +
        "using the drawing commands. Never write letters, numbers or the word itself. Use 10-40 commands: outline first (dark color, width 4-8), then a few details, " +
        "and optionally `fill` commands at points inside closed outlines to add color (#rrggbb). Center the subject and make it large.");
      if (this.room.actionFor(this.s.player)?.type !== "draw") return;
      if (!out?.commands?.length) return this.simpleDraw();
      this.room.handle(this.s.player, { t: "draw", k: "cmds", cmds: out.commands });
    } catch (e) {
      this.goOffline(e);
      this.simpleDraw();
    }
  }

  simpleDraw() {
    // Offline fallback: an honest scribble so the turn isn't empty.
    const cmds: any[] = [];
    for (let i = 0; i < 6; i++) {
      const cx = 200 + Math.random() * 400, cy = 150 + Math.random() * 300;
      cmds.push(Math.random() < 0.5
        ? { type: "circle", cx, cy, r: 20 + Math.random() * 80, color: "#333333", width: 5 }
        : { type: "path", points: Array.from({ length: 8 }, () => [cx + (Math.random() - 0.5) * 200, cy + (Math.random() - 0.5) * 200]), color: rand(["#e85d4a", "#4a90d9", "#5cb85c"]), width: 6 });
    }
    this.room.handle(this.s.player, { t: "draw", k: "cmds", cmds });
    const p = this.s.player;
    setTimeout(() => this.room.broadcast({ t: "chat", id: p.id, name: p.name, color: p.color, text: "(offline bot — I can't really draw, sorry!)" }), 1500);
  }

  goOffline(e: any) {
    // credential problems are server-wide: stop trying for every bot
    if (e instanceof Anthropic.AuthenticationError || /authentication/i.test(String(e?.message))) { client = null; offlineReason = String(e?.message ?? e).slice(0, 200); }
    if (this.offline) return;
    this.offline = true;
    totals.botFailures++;
    log("bot_offline", { room: this.room.code, reason: String(e?.message ?? e).slice(0, 160) });
    this.room.sys(`${this.s.player.name} couldn't reach Claude and is playing as an offline bot`, "warn");
  }
}

hooks.addBot = (room, kind) => { new Bot(room, kind); };
export const botStatus = () => ({ model: MODEL, effort: EFFORT, online: !!client, reason: offlineReason || undefined });

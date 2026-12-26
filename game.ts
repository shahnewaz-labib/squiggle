// Room / turn logic. Transport-agnostic: every participant is a Conn (browser WS, agent WS, HTTP agent, MCP, bot).
import { WORDS } from "./words";
import { expand, rasterize, toASCII, toPNG, toStrokes, type DrawCmd, type Op } from "./raster";
import { log, totals } from "./stats";

export interface Conn {
  send(msg: any): void;
  close(): void;
  /** Agents get machine-oriented extras: `action` and coalesced canvas events. Never extra game information. */
  isAgent: boolean;
}

export type Phase = "lobby" | "choosing" | "drawing" | "turnEnd" | "gameEnd";
export type Kind = "human" | "agent" | "claude" | "simple";

export interface Player {
  id: string;
  name: string;
  color: string;
  avatar: Avatar;
  kind: Kind;
  spectator: boolean;
  score: number;
  turnScore: number;
  guessed: boolean;
  wrong: Set<string>;
  conn: Conn;
  /** thumbs received on their drawings, revealed at game end */
  up: number;
  down: number;
  lastVote: number;
  /** rejoin secret, sent only to this player: a dropped connection can take the seat back */
  secret: string;
  /** connection lost; the seat is held until `awayUntil` */
  away: boolean;
  awayTimer?: ReturnType<typeof setTimeout>;
}

/** A connection that drops everything: stands in for a player whose connection is gone. */
const deadConn = (isAgent: boolean): Conn => ({ isAgent, send() {}, close() {} });
/** How long a dropped player keeps their seat. */
export const GRACE_MS = 30_000;
export const RESTART_GRACE_MS = 90_000;

/** Quick reactions (the client animates them with the sender's own avatar). */
export const EMOTES = ["lol", "noo", "grr", "clap", "hmm", "omg", "fire", "dead", "love", "zzz", "blown", "facepalm", "glitch", "bonk", "violin"] as const;

/** Parts-based avatar; each field indexes a part list drawn by the client. */
export interface Avatar { body: number; pattern: number; eyes: number; mouth: number; hat: number }
export const AVATAR_PARTS: Avatar = { body: 8, pattern: 6, eyes: 10, mouth: 9, hat: 14 };
export const HAT_ANTENNA = 9;
export function sanitizeAvatar(a: any): Avatar {
  const out = {} as Avatar;
  for (const k of Object.keys(AVATAR_PARTS) as (keyof Avatar)[]) {
    const n = Number(a?.[k]);
    out[k] = Number.isFinite(n) ? Math.abs(Math.floor(n)) % AVATAR_PARTS[k] : Math.floor(Math.random() * AVATAR_PARTS[k]);
  }
  return out;
}

export interface Settings {
  rounds: number;
  drawTime: number;
  maxPlayers: number;
  customWords: string[];
  customOnly: boolean;
  hints: number;
}

export const COLORS = ["#e85d4a", "#f0a030", "#e8c930", "#5cb85c", "#3fb8af", "#4a90d9", "#8e6bd9", "#d96bb5", "#7a5c3e", "#555555", "#ff8fab", "#9be564"];
export const rooms = new Map<string, Room>();
/** Hook so the bots module can register without a circular import. */
export const hooks: { addBot?: (room: Room, kind: "claude" | "simple") => void } = {};

const rid = (n = 6) => Array.from({ length: n }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
export const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();

function lev(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const shuffle = <T>(a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export class Room {
  code: string;
  isPublic: boolean;
  players: Player[] = [];
  hostId = "";
  phase: Phase = "lobby";
  settings: Settings = { rounds: 3, drawTime: 80, maxPlayers: 12, customWords: [], customOnly: false, hints: 2 };
  round = 0;
  queue: string[] = [];
  drawerId = "";
  word = "";
  choices: string[] = [];
  revealed = new Set<number>();
  deadline = 0;
  timers: ReturnType<typeof setTimeout>[] = [];
  ops: Op[] = [];
  canvasVersion = 0;
  used = new Set<string>(); // every word offered in this room, across games
  /** this turn's thumbs on the current drawing: voter id -> +1 / -1 */
  votes = new Map<string, number>();
  private strokeSeq = 1e12;
  private drawQueue: Op[] = [];
  private drawTimer: ReturnType<typeof setInterval> | null = null;
  private renderCache = new Map<string, any>();

  /** players restored after a server restart who haven't been told yet */
  restored = new Set<string>();
  /** this turn's undone strokes, newest last, for redo */
  redoStack: Op[][] = [];

  constructor(isPublic: boolean, code?: string) {
    if (code && !rooms.has(code)) this.code = code;
    else { do this.code = rid(); while (rooms.has(this.code)); totals.roomsCreated++; log("room_create", { room: this.code, public: isPublic }); }
    this.isPublic = isPublic;
    rooms.set(this.code, this);
  }

  get drawer() { return this.players.find((p) => p.id === this.drawerId); }
  get active() { return this.players.filter((p) => !p.spectator); }
  get(id: string) { return this.players.find((p) => p.id === id); }

  send(p: Player, msg: any) { try { p.conn.send(msg); } catch {} }
  broadcast(msg: any, except?: string) { for (const p of this.players) if (p.id !== except) this.send(p, msg); }
  clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; this.stopDrawQueue(); }
  after(ms: number, fn: () => void) { this.timers.push(setTimeout(fn, ms)); }

  publicPlayers() {
    return this.players.map((p) => ({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, kind: p.kind, spectator: p.spectator, score: p.score, guessed: p.guessed, away: p.away || undefined }));
  }

  knowsWord(p: Player) { return p.id === this.drawerId || p.guessed || p.spectator || this.phase === "turnEnd"; }

  hintFor(p: Player | null) {
    if (p && this.knowsWord(p)) return this.word;
    return [...this.word].map((c, i) => (c === " " || c === "-" ? c : this.revealed.has(i) ? c : "_")).join("");
  }

  /** What, if anything, this player is expected to do right now. The key field for agents. */
  actionFor(p: Player) {
    if (p.spectator) return null;
    if (this.phase === "lobby") return p.id === this.hostId ? { type: "start", note: "you are host; send {t:'start'} when ready (needs 2+ players)" } : null;
    if (this.phase === "choosing" && p.id === this.drawerId) return { type: "choose", choices: this.choices, deadline: this.deadline };
    if (this.phase === "drawing" && p.id === this.drawerId) return { type: "draw", word: this.word, deadline: this.deadline };
    if (this.phase === "drawing" && !p.guessed) return { type: "guess", hint: this.hintFor(p), length: this.word.length, wrong: [...p.wrong], deadline: this.deadline };
    return null;
  }

  stateFor(p: Player) {
    return {
      t: "state",
      code: this.code,
      isPublic: this.isPublic,
      you: p.id,
      rejoin: p.secret,
      hostId: this.hostId,
      phase: this.phase,
      settings: { ...this.settings, customWords: this.hostId === p.id ? this.settings.customWords : [] },
      round: this.round,
      drawerId: this.drawerId,
      hint: this.phase === "drawing" || this.phase === "turnEnd" ? this.hintFor(p) : "",
      deadline: this.deadline,
      now: Date.now(),
      canvasVersion: this.canvasVersion,
      votes: this.phase === "drawing" ? { ...this.voteCounts(), mine: this.votes.get(p.id) ?? 0 } : undefined,
      players: this.publicPlayers(),
      choices: this.phase === "choosing" && p.id === this.drawerId ? this.choices : undefined,
      action: p.conn.isAgent ? this.actionFor(p) : undefined,
    };
  }
  syncAll() { for (const p of this.players) this.send(p, this.stateFor(p)); }

  sys(text: string, kind = "info", to?: Player) {
    const m = { t: "chat", sys: true, kind, text };
    to ? this.send(to, m) : this.broadcast(m);
  }

  add(conn: Conn, o: { id: string; name: string; color: string; avatar: Avatar; kind: Kind; spectator: boolean }) {
    const p: Player = { ...o, score: 0, turnScore: 0, guessed: false, wrong: new Set(), conn, up: 0, down: 0, lastVote: 0, secret: crypto.randomUUID(), away: false };
    this.players.push(p);
    totals.joins[p.kind] = (totals.joins[p.kind] ?? 0) + 1;
    let n = 0; for (const r of rooms.values()) n += r.players.length;
    totals.peakPlayers = Math.max(totals.peakPlayers, n);
    log("join", { room: this.code, kind: p.kind, name: p.name, players: this.players.length });
    if (!this.hostId && p.kind !== "claude" && p.kind !== "simple") this.hostId = p.id;
    this.sys(`${p.name} ${p.spectator ? "is watching" : "joined"}`, "join");
    this.syncAll();
    this.send(p, { t: "replay", ops: this.ops, canvasVersion: this.canvasVersion });
    const here = () => this.active.filter((x) => !x.away).length; // don't start a game around players who are reconnecting
    if (this.isPublic && this.phase === "lobby" && here() >= 2) this.after(4000, () => this.phase === "lobby" && here() >= 2 && this.start());
    return p;
  }

  /** Connection lost: hold the seat for `ms`, then remove the player. */
  disconnect(id: string, ms = GRACE_MS) {
    const p = this.get(id);
    if (!p) return;
    if (p.awayTimer) clearTimeout(p.awayTimer);
    const wasAway = p.away;
    p.away = true;
    p.conn = deadConn(p.conn.isAgent);
    p.awayTimer = setTimeout(() => { if (this.get(id)?.away) this.remove(id, "timeout"); }, ms);
    if (!wasAway) {
      log("away", { room: this.code, kind: p.kind, name: p.name });
      this.broadcast({ t: "players", players: this.publicPlayers() });
    }
  }

  /** Give a dropped (or still connected, e.g. a second tab) player's seat to a new connection. */
  reattach(id: string, secret: string, conn: Conn): Player | null {
    const p = this.get(id);
    if (!p || !secret || p.secret !== secret) return null;
    if (p.awayTimer) clearTimeout(p.awayTimer);
    p.awayTimer = undefined;
    const old = p.conn;
    p.conn = conn;
    try { old.close(); } catch {}
    if (p.away) { p.away = false; this.sys(`${p.name} is back`, "join"); }
    if (this.restored.delete(p.id)) this.sys("The server was just updated. You're back in your seat.", "info", p);
    totals.rejoins++;
    log("rejoin", { room: this.code, kind: p.kind, name: p.name });
    this.syncAll();
    this.send(p, { t: "replay", ops: this.ops, canvasVersion: this.canvasVersion });
    return p;
  }

  remove(id: string, reason = "left") {
    const p = this.get(id);
    if (!p) return;
    if (p.awayTimer) clearTimeout(p.awayTimer);
    log("leave", { room: this.code, kind: p.kind, name: p.name, reason });
    this.players = this.players.filter((x) => x.id !== id);
    this.queue = this.queue.filter((x) => x !== id);
    const humans = this.players.filter((x) => x.kind !== "claude" && x.kind !== "simple");
    if (!humans.length) { // only built-in bots left: tear down
      this.clearTimers();
      for (const b of this.players) try { b.conn.close(); } catch {}
      this.players = [];
      rooms.delete(this.code);
      log("room_close", { room: this.code });
      return;
    }
    this.sys(`${p.name} left`, "leave");
    if (this.hostId === id) {
      this.hostId = humans[0].id;
      this.sys(`${humans[0].name} is now the host`);
    }
    if (this.phase !== "lobby" && this.phase !== "gameEnd" && this.active.length < 2) {
      this.sys("Not enough players — back to the lobby", "warn");
      return this.toLobby();
    }
    if (id === this.drawerId && (this.phase === "choosing" || this.phase === "drawing")) {
      this.sys("The drawer left", "warn");
      return this.endTurn();
    }
    if (this.phase === "drawing") this.checkAllGuessed();
    this.syncAll();
  }

  toLobby() {
    this.clearTimers();
    this.phase = "lobby";
    this.drawerId = "";
    this.word = "";
    this.resetCanvas();
    for (const p of this.players) { p.score = 0; p.guessed = false; }
    this.syncAll();
  }

  start() {
    if (this.active.length < 2) return;
    this.clearTimers();
    this.round = 0;
    for (const p of this.players) { p.score = 0; p.up = 0; p.down = 0; }
    totals.gamesStarted++;
    const kinds = this.active.map((p) => p.kind);
    log("game_start", { room: this.code, public: this.isPublic, players: kinds.length, humans: kinds.filter((k) => k === "human").length,
      agents: kinds.filter((k) => k === "agent").length, bots: kinds.filter((k) => k === "claude" || k === "simple").length, rounds: this.settings.rounds });
    this.nextRound();
  }

  nextRound() {
    this.round++;
    if (this.round > this.settings.rounds) return this.endGame();
    this.queue = this.active.map((p) => p.id);
    this.sys(`Round ${this.round} of ${this.settings.rounds}`, "round");
    this.nextTurn();
  }

  pickWords() {
    const pool = this.settings.customOnly && this.settings.customWords.length >= 3
      ? this.settings.customWords
      : [...WORDS, ...this.settings.customWords, ...this.settings.customWords];
    // The room remembers every word it has offered, across games, and only starts
    // recycling once the pool runs out.
    let fresh = [...new Set(pool)].filter((w) => !this.used.has(w));
    if (fresh.length < 3) { for (const w of pool) this.used.delete(w); fresh = [...new Set(pool)]; }
    const picks = shuffle(fresh).slice(0, 3);
    for (const w of picks) this.used.add(w);
    return picks;
  }

  nextTurn() {
    this.clearTimers();
    let next: string | undefined;
    while ((next = this.queue.shift()) && !this.get(next)) {}
    if (!next) return this.nextRound();
    this.drawerId = next;
    this.word = "";
    this.revealed.clear();
    this.resetCanvas();
    for (const p of this.players) { p.guessed = false; p.turnScore = 0; p.wrong.clear(); }
    this.votes.clear();
    this.redoStack = [];
    totals.turns++;
    this.phase = "choosing";
    this.choices = this.pickWords();
    this.deadline = Date.now() + 15000;
    this.syncAll();
    this.after(15000, () => this.choose(this.choices[Math.floor(Math.random() * this.choices.length)]));
  }

  choose(word: string) {
    if (this.phase !== "choosing" || !this.choices.includes(word)) return;
    this.clearTimers();
    this.word = word;
    this.used.add(word);
    this.phase = "drawing";
    const ms = this.settings.drawTime * 1000;
    this.deadline = Date.now() + ms;
    this.sys(`${this.drawer?.name} is drawing now!`, "draw");
    this.syncAll();
    const letters = [...word].map((c, i) => (/[a-z0-9]/i.test(c) ? i : -1)).filter((i) => i >= 0);
    const n = Math.min(this.settings.hints, Math.max(0, letters.length - 2));
    for (let k = 1; k <= n; k++) {
      this.after(ms * (0.45 + (0.45 * k) / (n + 1)), () => {
        const left = letters.filter((i) => !this.revealed.has(i));
        if (!left.length) return;
        this.revealed.add(left[Math.floor(Math.random() * left.length)]);
        for (const p of this.players)
          if (!this.knowsWord(p)) this.send(p, { t: "hint", hint: this.hintFor(p) });
      });
    }
    this.after(ms, () => this.endTurn());
  }

  guess(p: Player, raw: string) {
    const text = raw.slice(0, 100).trim();
    if (!text) return;
    if (this.phase === "drawing" && !this.knowsWord(p)) {
      const g = norm(text), w = norm(this.word);
      if (g === w) {
        p.guessed = true;
        const frac = Math.max(0, (this.deadline - Date.now()) / (this.settings.drawTime * 1000));
        const order = this.players.filter((x) => x.guessed).length;
        const pts = Math.round(50 + 350 * frac + Math.max(0, 100 - (order - 1) * 25));
        p.score += pts;
        p.turnScore = pts;
        const d = this.drawer;
        if (d) { const dp = Math.round(60 + 40 * frac); d.score += dp; d.turnScore += dp; }
        totals.correctGuesses++;
        this.broadcast({ t: "chat", sys: true, kind: "correct", text: `${p.name} guessed the word!`, id: p.id });
        this.send(p, { t: "hint", hint: this.word, correct: true });
        this.broadcast({ t: "players", players: this.publicPlayers() });
        this.checkAllGuessed();
        if (p.conn.isAgent) this.send(p, this.stateFor(p));
        return;
      }
      p.wrong.add(g);
      if (w.length > 3 && lev(g, w) === 1) this.sys(`'${text}' is close!`, "close", p);
      this.broadcast({ t: "chat", id: p.id, name: p.name, color: p.color, text });
      return;
    }
    if (this.phase === "drawing") { // word-knowers chat privately
      for (const q of this.players) if (this.knowsWord(q)) this.send(q, { t: "chat", id: p.id, name: p.name, color: p.color, text, secret: true });
      return;
    }
    this.broadcast({ t: "chat", id: p.id, name: p.name, color: p.color, text });
  }

  checkAllGuessed() {
    if (this.phase !== "drawing") return;
    const guessers = this.active.filter((p) => p.id !== this.drawerId);
    if (guessers.length && guessers.every((p) => p.guessed)) { this.sys("Everyone got it!", "correct"); this.endTurn(); }
  }

  endTurn() {
    this.clearTimers();
    this.flushDrawQueue();
    this.phase = "turnEnd";
    this.deadline = Date.now() + 5000;
    if (this.word) this.sys(`The word was "${this.word}"`, "reveal");
    const tally = this.voteCounts();
    const d = this.drawer;
    if (d && this.word) { d.up += tally.up; d.down += tally.down; }
    this.votes.clear();
    this.broadcast({
      t: "turnEnd",
      word: this.word,
      votes: tally,
      results: this.active.map((p) => ({ id: p.id, name: p.name, color: p.color, gained: p.turnScore, drawer: p.id === this.drawerId })),
    });
    this.syncAll();
    this.after(5000, () => this.nextTurn());
  }

  endGame() {
    this.clearTimers();
    this.phase = "gameEnd";
    this.drawerId = "";
    this.word = "";
    this.deadline = Date.now() + 12000;
    const ranking = [...this.active].sort((a, b) => b.score - a.score).map((p) => ({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, kind: p.kind, score: p.score, up: p.up, down: p.down }));
    this.broadcast({ t: "gameEnd", ranking });
    totals.gamesFinished++;
    log("game_end", { room: this.code, public: this.isPublic, players: ranking.length, rounds: this.settings.rounds });
    this.syncAll();
    this.after(12000, () => {
      this.toLobby();
      if (this.isPublic && this.active.length >= 2) this.after(5000, () => this.phase === "lobby" && this.start());
    });
  }

  // ---------- thumbs ----------
  voteCounts() {
    let up = 0, down = 0;
    for (const v of this.votes.values()) v > 0 ? up++ : down++;
    return { up, down };
  }

  vote(p: Player, raw: any) {
    if (this.phase !== "drawing") return { ok: false, error: "you can only vote while someone is drawing" };
    if (p.id === this.drawerId) return { ok: false, error: "you can't vote on your own drawing" };
    const now = Date.now();
    if (now - p.lastVote < 1000) return { ok: false, error: "slow down: one vote change per second" };
    p.lastVote = now;
    const v = Math.sign(Number(raw) || 0);
    const prev = this.votes.get(p.id) ?? 0;
    if (v === prev) return { ok: true, ...this.voteCounts() };
    v ? this.votes.set(p.id, v) : this.votes.delete(p.id);
    const counts = this.voteCounts();
    totals.votes++;
    this.broadcast({ t: "votes", ...counts, by: p.id, v });
    if (v) this.sys(`${p.name} ${v > 0 ? "liked" : "didn't like"} the drawing`, v > 0 ? "like" : "dislike");
    return { ok: true, ...counts };
  }

  // ---------- canvas ----------
  private bump() { this.canvasVersion++; this.renderCache.clear(); }
  resetCanvas() {
    this.stopDrawQueue(); this.ops = []; this.bump();
    this.redoStack = [];
    this.cancelSettle();
    this.broadcastCanvas({ t: "clear", canvasVersion: this.canvasVersion });
    this.toAgents({ t: "canvas", canvasVersion: this.canvasVersion, cleared: true });
  }

  /* Agents don't get every mouse-move segment: they get one `canvas` event once the drawer has
     paused for SETTLE_MS, so they look once per meaningful change instead of restarting their
     thinking on every twitch. During nonstop drawing one still goes out every SETTLE_MAX_MS. */
  static SETTLE_MS = 1000;
  static SETTLE_MAX_MS = 5000;
  private settleTimer: ReturnType<typeof setTimeout> | null = null;
  private settleSince = 0;
  private toAgents(msg: any) { for (const p of this.players) if (p.conn.isAgent && p.id !== this.drawerId) this.send(p, msg); }
  private cancelSettle() { if (this.settleTimer) clearTimeout(this.settleTimer); this.settleTimer = null; this.settleSince = 0; }
  private settle() {
    this.cancelSettle();
    this.toAgents({ t: "canvas", canvasVersion: this.canvasVersion, ops: this.ops.length, settled: true });
  }
  /** Humans get canvas messages live; agents get a debounced `canvas` event. */
  private broadcastCanvas(msg: any, except?: string) {
    for (const p of this.players) if (p.id !== except && !p.conn.isAgent) this.send(p, msg);
    if (msg.t === "clear") return;
    const now = Date.now();
    if (!this.settleSince) this.settleSince = now;
    if (this.settleTimer) clearTimeout(this.settleTimer);
    const wait = Math.min(Room.SETTLE_MS, Math.max(0, this.settleSince + Room.SETTLE_MAX_MS - now));
    this.settleTimer = setTimeout(() => this.settle(), wait);
  }

  private pushOp(op: Op, from?: string) {
    if (this.ops.length > 60000) return;
    this.ops.push(op);
    this.bump();
    this.broadcastCanvas({ t: "op", op, canvasVersion: this.canvasVersion }, from);
  }

  /** Agent drawings are animated so humans watch them appear (and other agents see progressive canvases). */
  private enqueue(ops: Op[]) {
    this.drawQueue.push(...ops);
    if (this.drawTimer) return;
    this.drawTimer = setInterval(() => {
      for (let i = 0; i < 4 && this.drawQueue.length; i++) this.pushOp(this.drawQueue.shift()!);
      if (!this.drawQueue.length) this.stopDrawQueue();
    }, 16);
  }
  private flushDrawQueue() { while (this.drawQueue.length) this.pushOp(this.drawQueue.shift()!); this.stopDrawQueue(); }
  private stopDrawQueue() { if (this.drawTimer) clearInterval(this.drawTimer); this.drawTimer = null; this.drawQueue = []; }

  render(fmt: "png" | "ascii" | "strokes", size = 0.5): any {
    const key = fmt + size;
    if (!this.renderCache.has(key)) {
      const v = fmt === "png" ? toPNG(rasterize(this.ops, size)) : fmt === "ascii" ? toASCII(this.ops) : toStrokes(this.ops);
      this.renderCache.set(key, v);
    }
    return this.renderCache.get(key);
  }

  draw(p: Player, msg: any) {
    if (this.phase !== "drawing" || p.id !== this.drawerId) return { ok: false, error: "not your turn to draw" };
    switch (msg.k) {
      case "l": case "f": {
        const op: Op = msg.k === "l"
          ? { k: "l", s: msg.s | 0, a: +msg.a, b: +msg.b, c: +msg.c, d: +msg.d, col: String(msg.col).slice(0, 9), w: Math.min(60, Math.max(1, +msg.w)) }
          : { k: "f", s: msg.s | 0, a: +msg.a, b: +msg.b, col: String(msg.col).slice(0, 9) };
        if (op.s !== this.ops.at(-1)?.s) this.redoStack = []; // a new stroke ends the redo chain
        this.pushOp(op, p.id);
        return { ok: true };
      }
      case "cmds": { // high-level: [{type:'circle',...}, ...] in 800x600 space
        const ops = expand(Array.isArray(msg.cmds) ? (msg.cmds as DrawCmd[]) : [], () => this.strokeSeq++);
        if (ops.length) this.redoStack = [];
        msg.animate === false ? ops.forEach((o) => this.pushOp(o)) : this.enqueue(ops);
        return { ok: true, ops: ops.length };
      }
      case "undo": {
        const last = this.ops.at(-1);
        if (!last) return { ok: true };
        this.redoStack.push(this.ops.filter((o) => o.s === last.s));
        if (this.redoStack.length > 50) this.redoStack.shift();
        this.ops = this.ops.filter((o) => o.s !== last.s);
        this.bump();
        this.broadcastCanvas({ t: "replay", ops: this.ops, canvasVersion: this.canvasVersion });
        return { ok: true };
      }
      case "redo": {
        const stroke = this.redoStack.pop();
        if (!stroke) return { ok: true, nothing: true };
        this.ops.push(...stroke);
        this.bump();
        this.broadcastCanvas({ t: "replay", ops: this.ops, canvasVersion: this.canvasVersion });
        return { ok: true };
      }
      case "clear": this.resetCanvas(); return { ok: true };
    }
    return { ok: false, error: "unknown draw kind" };
  }

  /** Single entry point for every action, from every transport. Returns a result for request/response transports. */
  handle(p: Player, msg: any): { ok: boolean; error?: string; [k: string]: any } {
    switch (msg.t) {
      case "chat": case "guess": this.guess(p, String(msg.text ?? "")); return { ok: true, correct: p.guessed };
      case "draw": return this.draw(p, msg);
      case "vote": return this.vote(p, msg.v);
      case "emote": {
        const e = String(msg.e);
        if (!(EMOTES as readonly string[]).includes(e)) return { ok: false, error: "emote must be one of " + EMOTES.join(", ") };
        totals.emotes++;
        this.broadcast({ t: "emote", id: p.id, e });
        return { ok: true };
      }
      case "choose":
        if (p.id !== this.drawerId || this.phase !== "choosing") return { ok: false, error: "not choosing" };
        if (!this.choices.includes(String(msg.word))) return { ok: false, error: "word must be one of " + this.choices.join(", ") };
        this.choose(String(msg.word));
        return { ok: true };
      case "settings": {
        if (p.id !== this.hostId || this.phase !== "lobby" || this.isPublic) return { ok: false, error: "only the host, in the lobby" };
        const s = msg.settings ?? {};
        const S = this.settings;
        S.rounds = Math.min(10, Math.max(1, s.rounds | 0 || S.rounds));
        S.drawTime = Math.min(240, Math.max(20, s.drawTime | 0 || S.drawTime));
        S.maxPlayers = Math.min(20, Math.max(2, s.maxPlayers | 0 || S.maxPlayers));
        if (s.hints !== undefined) S.hints = Math.min(5, Math.max(0, s.hints | 0));
        if (s.customOnly !== undefined) S.customOnly = !!s.customOnly;
        if (s.customWords !== undefined)
          S.customWords = (Array.isArray(s.customWords) ? s.customWords : String(s.customWords).split(","))
            .map((w: any) => String(w).trim().toLowerCase().slice(0, 30)).filter((w: string) => w.length >= 2).slice(0, 500);
        this.syncAll();
        return { ok: true, settings: S };
      }
      case "start":
        if (p.id !== this.hostId || this.phase !== "lobby") return { ok: false, error: "only the host, in the lobby" };
        if (this.active.length < 2) { this.sys("Need at least 2 players to start", "warn", p); return { ok: false, error: "need 2+ players" }; }
        this.start();
        return { ok: true };
      case "addBot":
        if (p.id !== this.hostId || this.isPublic) return { ok: false, error: "only the host of a private room" };
        if (this.players.length >= this.settings.maxPlayers + 10) return { ok: false, error: "room full" };
        hooks.addBot?.(this, msg.kind === "simple" ? "simple" : "claude");
        return { ok: true };
      case "kick": {
        if (p.id !== this.hostId || msg.id === p.id) return { ok: false, error: "only the host" };
        const k = this.get(msg.id);
        if (!k) return { ok: false, error: "no such player" };
        this.send(k, { t: "kicked" });
        this.remove(k.id);
        try { k.conn.close(); } catch {}
        return { ok: true };
      }
      case "spectate": {
        if (this.phase !== "lobby") return { ok: false, error: "switch between playing/watching in the lobby" };
        p.spectator = !!msg.on;
        this.syncAll();
        return { ok: true };
      }
      case "state": this.send(p, this.stateFor(p)); return { ok: true };
    }
    return { ok: false, error: "unknown message type " + msg.t };
  }
}

export function findPublicRoom() {
  for (const r of rooms.values()) if (r.isPublic && r.active.length < r.settings.maxPlayers && r.phase !== "gameEnd") return r;
  return new Room(true);
}

/** Shared join logic for all transports. */
export function joinRoom(conn: Conn, o: { name?: any; color?: any; avatar?: any; mode?: any; code?: any; spectate?: any; kind?: Kind; rejoin?: any }) {
  if (o.rejoin && typeof o.rejoin === "object") { // take a held seat back; if it's gone, join the same room afresh
    const r = rooms.get(String(o.rejoin.code ?? "").toUpperCase());
    if (!r) return { error: "That room is gone (the game may have ended)", gone: true };
    const p = r.reattach(String(o.rejoin.id ?? ""), String(o.rejoin.secret ?? ""), conn);
    if (p) return { room: r, player: p, rejoined: true };
    o = { ...o, mode: "code", code: r.code };
  }
  const name = String(o.name ?? "").trim().slice(0, 20) || "Doodler" + Math.floor(Math.random() * 1000);
  const color = COLORS.includes(o.color) ? o.color : COLORS[Math.floor(Math.random() * COLORS.length)];
  const avatar = sanitizeAvatar(o.avatar);
  let r: Room | undefined;
  if (o.mode === "create") r = new Room(false);
  else if (o.mode === "code" || o.code) {
    r = rooms.get(String(o.code ?? "").toUpperCase());
    if (!r) return { error: "Room not found" };
    if (!o.spectate && r.active.length >= r.settings.maxPlayers) return { error: "Room is full" };
  } else r = findPublicRoom();
  const p = r.add(conn, { id: crypto.randomUUID().slice(0, 8), name, color, avatar, kind: o.kind ?? "human", spectator: !!o.spectate });
  return { room: r, player: p };
}

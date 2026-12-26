// Server-side canvas renderer: turns the stroke log into PNG / ASCII / vector JSON so agents can "see".
// Pure TypeScript, no native deps.
import { deflateSync } from "node:zlib";

export const W = 800, H = 600;

export type Op =
  | { k: "l"; s: number; a: number; b: number; c: number; d: number; col: string; w: number }
  | { k: "f"; s: number; a: number; b: number; col: string };

function hex(col: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(col) ?? /^#?([0-9a-f]{3})$/i.exec(col);
  if (!m) return [0, 0, 0];
  let h = m[1];
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function rasterize(ops: Op[], scale = 0.5) {
  const w = Math.round(W * scale), h = Math.round(H * scale);
  const px = new Uint8Array(w * h * 3).fill(255);

  const disc = (cx: number, cy: number, r: number, [R, G, B]: number[]) => {
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r2 + 0.25) { const i = (y * w + x) * 3; px[i] = R; px[i + 1] = G; px[i + 2] = B; }
      }
  };

  const fill = (sx: number, sy: number, rgb: number[]) => {
    sx = Math.floor(sx); sy = Math.floor(sy);
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;
    const i0 = (sy * w + sx) * 3;
    const t = [px[i0], px[i0 + 1], px[i0 + 2]];
    if (t[0] === rgb[0] && t[1] === rgb[1] && t[2] === rgb[2]) return;
    const match = (x: number, y: number) => {
      const i = (y * w + x) * 3;
      return Math.abs(px[i] - t[0]) + Math.abs(px[i + 1] - t[1]) + Math.abs(px[i + 2] - t[2]) < 60;
    };
    const set = (x: number, y: number) => { const i = (y * w + x) * 3; px[i] = rgb[0]; px[i + 1] = rgb[1]; px[i + 2] = rgb[2]; };
    const stack = [sx, sy];
    while (stack.length) {
      const y = stack.pop()!, x0 = stack.pop()!;
      let x = x0;
      while (x > 0 && match(x - 1, y)) x--;
      let up = false, down = false;
      for (; x < w && match(x, y); x++) {
        set(x, y);
        if (y > 0) { const m = match(x, y - 1); if (m && !up) stack.push(x, y - 1); up = m; }
        if (y < h - 1) { const m = match(x, y + 1); if (m && !down) stack.push(x, y + 1); down = m; }
      }
    }
  };

  for (const op of ops) {
    const rgb = hex(op.col);
    if (op.k === "l") {
      const r = Math.max(0.6, (op.w / 2) * scale);
      const ax = op.a * scale, ay = op.b * scale, bx = op.c * scale, by = op.d * scale;
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.max(1, Math.ceil(len / Math.max(0.5, r * 0.5)));
      for (let i = 0; i <= steps; i++) disc(ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps, r, rgb);
    } else fill(op.a * scale, op.b * scale, rgb);
  }
  return { w, h, px };
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf: Uint8Array) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

function chunk(type: string, data: Uint8Array) {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

export function toPNG({ w, h, px }: ReturnType<typeof rasterize>) {
  const raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; raw.set(px.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1); }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  const sig = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [sig, chunk("IHDR", ihdr), chunk("IDAT", new Uint8Array(deflateSync(raw))), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** Text rendering for agents without vision: ink density per cell. */
export function toASCII(ops: Op[], cols = 80, rows = 30) {
  const r = rasterize(ops, 0.5);
  const ramp = " .:-=+*#%@";
  const lines: string[] = [];
  const cw = r.w / cols, ch = r.h / rows;
  for (let j = 0; j < rows; j++) {
    let line = "";
    for (let i = 0; i < cols; i++) {
      let ink = 0, n = 0;
      for (let y = Math.floor(j * ch); y < Math.floor((j + 1) * ch); y++)
        for (let x = Math.floor(i * cw); x < Math.floor((i + 1) * cw); x++) {
          const k = (y * r.w + x) * 3;
          ink += 765 - (r.px[k] + r.px[k + 1] + r.px[k + 2]); n++;
        }
      const v = n ? ink / n / 765 : 0;
      line += ramp[Math.min(ramp.length - 1, Math.round(v * 2.5 * (ramp.length - 1)))];
    }
    lines.push(line.replace(/\s+$/, ""));
  }
  return lines.join("\n");
}

/** Vector summary: strokes as simplified polylines in 800x600 space. Cheap for an LLM to read. */
export function toStrokes(ops: Op[]) {
  const strokes: { color: string; width: number; points: number[][] }[] = [];
  const fills: { x: number; y: number; color: string }[] = [];
  let cur: (typeof strokes)[number] | null = null, curId = NaN;
  for (const op of ops) {
    if (op.k === "f") { fills.push({ x: Math.round(op.a), y: Math.round(op.b), color: op.col }); cur = null; continue; }
    if (!cur || op.s !== curId) {
      cur = { color: op.col, width: op.w, points: [[Math.round(op.a), Math.round(op.b)]] };
      curId = op.s;
      strokes.push(cur);
    }
    const last = cur.points.at(-1)!;
    if (Math.round(op.a) !== last[0] || Math.round(op.b) !== last[1]) cur.points.push([Math.round(op.a), Math.round(op.b)]);
    cur.points.push([Math.round(op.c), Math.round(op.d)]);
  }
  for (const s of strokes) s.points = simplify(s.points, 2.5);
  return { width: W, height: H, strokes, fills };
}

function simplify(pts: number[][], eps: number): number[][] {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts.at(-1)!;
  const L = Math.hypot(bx - ax, by - ay);
  let best = 0, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    // closed loop (start == end): measure distance from the start point instead of a degenerate line
    const d = L < 1e-6 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L;
    if (d > best) { best = d; idx = i; }
  }
  if (best <= eps) return [pts[0], pts.at(-1)!];
  return [...simplify(pts.slice(0, idx + 1), eps).slice(0, -1), ...simplify(pts.slice(idx), eps)];
}

/** Expand high-level agent drawing commands into line/fill ops. */
export type DrawCmd =
  | { type: "path"; points: number[][]; color?: string; width?: number; closed?: boolean }
  | { type: "line"; x1: number; y1: number; x2: number; y2: number; color?: string; width?: number }
  | { type: "circle"; cx: number; cy: number; r: number; color?: string; width?: number }
  | { type: "ellipse"; cx: number; cy: number; rx: number; ry: number; color?: string; width?: number }
  | { type: "rect"; x: number; y: number; w: number; h: number; color?: string; width?: number }
  | { type: "fill"; x: number; y: number; color?: string };

const clampX = (v: any) => Math.min(W, Math.max(0, +v || 0));
const clampY = (v: any) => Math.min(H, Math.max(0, +v || 0));
const okCol = (c: any) => (typeof c === "string" && /^#[0-9a-f]{3,6}$/i.test(c) ? c : "#000000");

export function expand(cmds: DrawCmd[], nextStroke: () => number): Op[] {
  const out: Op[] = [];
  const poly = (pts: number[][], col: string, w: number, closed = false) => {
    const s = nextStroke();
    const p = pts.slice(0, 500).map(([x, y]) => [clampX(x), clampY(y)]);
    if (closed && p.length > 2) p.push(p[0]);
    if (p.length === 1) p.push([p[0][0] + 0.1, p[0][1]]);
    for (let i = 1; i < p.length; i++) out.push({ k: "l", s, a: p[i - 1][0], b: p[i - 1][1], c: p[i][0], d: p[i][1], col, w });
  };
  const ell = (cx: number, cy: number, rx: number, ry: number) =>
    Array.from({ length: 40 }, (_, i) => [cx + rx * Math.cos((i / 40) * 2 * Math.PI), cy + ry * Math.sin((i / 40) * 2 * Math.PI)]);
  for (const c of cmds.slice(0, 300) as any[]) {
    const col = okCol(c.color), w = Math.min(60, Math.max(1, +c.width || 4));
    switch (c.type) {
      case "path": if (Array.isArray(c.points) && c.points.length) poly(c.points.filter((p: any) => Array.isArray(p)), col, w, !!c.closed); break;
      case "line": poly([[c.x1, c.y1], [c.x2, c.y2]], col, w); break;
      case "circle": poly(ell(+c.cx, +c.cy, +c.r, +c.r), col, w, true); break;
      case "ellipse": poly(ell(+c.cx, +c.cy, +c.rx, +c.ry), col, w, true); break;
      case "rect": poly([[c.x, c.y], [+c.x + +c.w, c.y], [+c.x + +c.w, +c.y + +c.h], [c.x, +c.y + +c.h]], col, w, true); break;
      case "fill": out.push({ k: "f", s: nextStroke(), a: clampX(c.x), b: clampY(c.y), col }); break;
    }
  }
  return out;
}

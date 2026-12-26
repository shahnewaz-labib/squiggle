// Squiggle avatars: parts-based, animated SVG critters. 12 colours × 8 bodies × 6 patterns × 10 eyes × 9 mouths × 14 hats.
// Part counts must match AVATAR_PARTS in game.ts; colours must match COLORS there.
(() => {
  const INK = "#2b2620";
  const COLORS = ["#e85d4a", "#f0a030", "#e8c930", "#5cb85c", "#3fb8af", "#4a90d9", "#8e6bd9", "#d96bb5", "#7a5c3e", "#555555", "#ff8fab", "#9be564"];
  const PARTS = { body: 8, pattern: 6, eyes: 10, mouth: 9, hat: 14 };
  const NAMES = {
    body: ["blob", "ball", "box", "ghost", "cat", "egg", "bean", "spiky"],
    pattern: ["plain", "spots", "stripes", "belly", "blush", "freckles"],
    eyes: ["dots", "googly", "sleepy", "happy", "cyclops", "three", "dizzy", "shades", "hearts", "stars"],
    mouth: ["smile", "ooh", "meh", "smirk", "tongue", "grin", "fangs", "wobbly", "moustache"],
    hat: ["none", "party", "top hat", "beanie", "propeller", "cowboy", "wizard", "halo", "horns", "antenna", "flower", "bow", "headphones", "chef"],
  };

  const spiky = () => {
    let d = "";
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 21 : 27.5;
      d += (i ? "L" : "M") + (32 + r * Math.cos(a)).toFixed(1) + " " + (35 + r * Math.sin(a)).toFixed(1);
    }
    return d + "Z";
  };
  const BODIES = [
    "M32 8c15 0 26 10 26 26s-10 26-26 26S6 50 6 34 17 8 32 8z",
    "M32 9a25 25 0 1 1 0 50a25 25 0 1 1 0-50z",
    "M24 10h16c9 0 16 7 16 16v16c0 9-7 16-16 16H24c-9 0-16-7-16-16V26c0-9 7-16 16-16z",
    "M8 34a24 24 0 0 1 48 0v24l-8-5-8 5-8-5-8 5-8-5-8 5z",
    "M10 30L12 6l14 8q6-2 12 0l14-8 2 24A23 23 0 1 1 10 30z",
    "M32 7c13 0 22 15 22 29s-9 23-22 23-22-9-22-23S19 7 32 7z",
    "M32 6c12 0 20 8 20 20v12c0 12-9 20-20 20S12 50 12 38V26C12 14 20 6 32 6z",
    spiky(),
  ];
  const HEAD_TOP = [8, 9, 10, 10, 9, 7, 6, 8]; // y of the top of each body, for seating hats

  const PATTERNS = [
    () => "",
    () => `<g fill="#fff" opacity=".32"><circle cx="20" cy="22" r="4"/><circle cx="43" cy="49" r="5"/><circle cx="47" cy="25" r="3"/><circle cx="17" cy="47" r="3.5"/><circle cx="31" cy="55" r="2.5"/></g>`,
    () => `<g fill="#000" opacity=".13"><rect x="0" y="16" width="64" height="5"/><rect x="0" y="28" width="64" height="5"/><rect x="0" y="40" width="64" height="5"/><rect x="0" y="52" width="64" height="5"/></g>`,
    () => `<ellipse cx="32" cy="51" rx="15" ry="11" fill="#fff" opacity=".38"/>`,
    () => `<g fill="#ff5c8a" opacity=".45"><circle cx="16" cy="40" r="4.5"/><circle cx="48" cy="40" r="4.5"/></g>`,
    () => `<g fill="${INK}" opacity=".35"><circle cx="15" cy="38" r="1"/><circle cx="19" cy="40" r="1"/><circle cx="16" cy="42" r="1"/><circle cx="49" cy="38" r="1"/><circle cx="45" cy="40" r="1"/><circle cx="48" cy="42" r="1"/></g>`,
  ];

  const heart = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -1.5c-1.5-3.5-7-2.5-6 1.5.5 2 3 4 6 6.5 3-2.5 5.5-4.5 6-6.5 1-4-4.5-5-6-1.5z" fill="#ff3b6b" stroke="${INK}" stroke-width="1"/>`;
  const star = (x, y, r = 5) => {
    let d = "";
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; d += (i ? "L" : "M") + (x + rr * Math.cos(a)).toFixed(1) + " " + (y + rr * Math.sin(a)).toFixed(1); }
    return `<path d="${d}Z" fill="#ffd23f" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`;
  };
  const S = `stroke="${INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"`;

  const EYES = [
    () => `<g class="eyes" fill="${INK}"><circle cx="24" cy="30" r="3"/><circle cx="40" cy="30" r="3"/></g>`,
    () => `<g class="eyes"><circle cx="24" cy="29" r="6.5" fill="#fff" stroke="${INK}" stroke-width="1.6"/><circle cx="40" cy="29" r="6.5" fill="#fff" stroke="${INK}" stroke-width="1.6"/><g class="pupils" fill="${INK}"><circle cx="25" cy="30" r="3"/><circle cx="41" cy="30" r="3"/></g></g>`,
    () => `<g class="eyes"><path d="M19 31h10M35 31h10" ${S} fill="none"/></g>`,
    () => `<g class="eyes"><path d="M19 32q5-6 10 0M35 32q5-6 10 0" ${S} fill="none"/></g>`,
    () => `<g class="eyes"><circle cx="32" cy="28" r="9.5" fill="#fff" stroke="${INK}" stroke-width="1.8"/><g class="pupils"><circle cx="33" cy="29" r="4.5" fill="${INK}"/><circle cx="34.5" cy="27.5" r="1.3" fill="#fff"/></g></g>`,
    () => `<g class="eyes" fill="${INK}"><circle cx="22" cy="31" r="2.6"/><circle cx="32" cy="25" r="2.6"/><circle cx="42" cy="31" r="2.6"/></g>`,
    () => `<g class="eyes"><path d="M20 26l8 8M28 26l-8 8M36 26l8 8M44 26l-8 8" ${S}/></g>`,
    () => `<g><rect x="15" y="25" width="14" height="9" rx="3" fill="${INK}"/><rect x="35" y="25" width="14" height="9" rx="3" fill="${INK}"/><path d="M29 28h6" ${S}/><path d="M18 27.5l4 0M38 27.5l4 0" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".7"/></g>`,
    () => `<g class="eyes throb">${heart(24, 30, 0.9)}${heart(40, 30, 0.9)}</g>`,
    () => `<g class="eyes twinkle">${star(24, 30, 5.5)}${star(40, 30, 5.5)}</g>`,
  ];

  const MOUTHS = [
    () => `<path d="M24 41q8 7 16 0" ${S} fill="none"/>`,
    () => `<ellipse cx="32" cy="44" rx="4" ry="4.5" fill="${INK}"/>`,
    () => `<path d="M26 43h12" ${S}/>`,
    () => `<path d="M25 42q8 4 15-3" ${S} fill="none"/>`,
    () => `<path d="M33 43q1 7 5 6.5t2-6.5z" fill="#ff7aa2" stroke="${INK}" stroke-width="1.5"/><path d="M24 41q8 7 16 0" ${S} fill="none"/>`,
    () => `<path d="M22 39h20q0 10-10 10t-10-10z" fill="#fff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M22.5 42.5h19M28 39v8M32 39v9.5M36 39v8" stroke="${INK}" stroke-width="1"/>`,
    () => `<path d="M24 41q8 6 16 0" ${S} fill="none"/><path d="M26.5 42.5l1.5 4 1.5-3.2zM34.5 43.3l1.5 3.2 1.5-4z" fill="#fff" stroke="${INK}" stroke-width="1"/>`,
    () => `<path d="M21 43q2.5-3 5 0t5 0t5 0t5 0" ${S} fill="none"/>`,
    () => `<path d="M32 39c-3-3-10-3-13 2 3-1 6 0 8 1.5 2 1 4 .5 5-.8 1 1.3 3 1.8 5 .8 2-1.5 5-2.5 8-1.5-3-5-10-5-13-2z" fill="#5b3a1e" stroke="${INK}" stroke-width="1"/><path d="M29 46h6" ${S}/>`,
  ];

  // Hats are drawn relative to the head top (dy shifts them onto each body).
  const HATS = [
    () => "",
    () => `<path d="M22 12L32 -9 42 12z" fill="#ff5d8f" ${S}/><path d="M26.5 3l9 0M24 8l15 0" stroke="#ffe066" stroke-width="2.5"/><circle cx="32" cy="-9" r="3.2" fill="#ffe066" stroke="${INK}" stroke-width="1.5"/>`,
    () => `<rect x="15" y="8" width="34" height="5" rx="2.5" fill="${INK}"/><rect x="21" y="-11" width="22" height="21" rx="2" fill="${INK}"/><rect x="21" y="3" width="22" height="3.5" fill="#e85d4a"/>`,
    () => `<path d="M13 15a19 15 0 0 1 38 0z" fill="#4a90d9" ${S}/><rect x="12" y="11" width="40" height="7" rx="3.5" fill="#3471b8" stroke="${INK}" stroke-width="2"/><circle cx="32" cy="-1" r="4.5" fill="#fff" stroke="${INK}" stroke-width="1.8"/>`,
    () => `<path d="M17 14a15 11 0 0 1 30 0z" fill="#e85d4a" ${S}/><path d="M32 3v11" stroke="#ffe066" stroke-width="3"/><path d="M47 14h7" ${S}/><path d="M32 3v-6" ${S}/><g class="prop"><ellipse cx="25" cy="-4" rx="7.5" ry="2.2" fill="#4a90d9" stroke="${INK}" stroke-width="1.3"/><ellipse cx="39" cy="-4" rx="7.5" ry="2.2" fill="#ffe066" stroke="${INK}" stroke-width="1.3"/></g><circle cx="32" cy="-4" r="1.8" fill="${INK}"/>`,
    () => `<ellipse cx="32" cy="11" rx="25" ry="4.5" fill="#a0642d" ${S}/><path d="M20 11C20-3 26 1 32-1s12-2 12 12z" fill="#a0642d" ${S}/><path d="M20.5 7h23" stroke="#5b3a1e" stroke-width="2.5"/>`,
    () => `<ellipse cx="32" cy="12" rx="21" ry="4" fill="#6c4ab6" ${S}/><path d="M19 12L36-14l9 26z" fill="#8e6bd9" ${S}/>${star(33, 0, 3.5)}${star(40, 7, 2.2)}`,
    () => `<ellipse class="halo" cx="32" cy="-4" rx="14" ry="4" fill="none" stroke="#ffd23f" stroke-width="3.5"/>`,
    () => `<path d="M18 15C13 7 14 0 18-4c1 6 4 11 7 14z" fill="#e8402a" ${S}/><path d="M46 15c5-8 4-15 0-19-1 6-4 11-7 14z" fill="#e8402a" ${S}/>`,
    () => `<path d="M32 10V-4" ${S}/><circle class="ant" cx="32" cy="-6.5" r="4.2" fill="#ff3b3b" stroke="${INK}" stroke-width="1.8"/>`,
    () => `<g transform="translate(46 9)"><g fill="#ff8fab" stroke="${INK}" stroke-width="1.2"><circle cx="0" cy="-5" r="3.6"/><circle cx="4.8" cy="-1.5" r="3.6"/><circle cx="3" cy="4" r="3.6"/><circle cx="-3" cy="4" r="3.6"/><circle cx="-4.8" cy="-1.5" r="3.6"/></g><circle r="2.8" fill="#ffd23f" stroke="${INK}" stroke-width="1.2"/></g>`,
    () => `<g transform="translate(20 9) rotate(-15)"><path d="M0 0l-9-6v12zM0 0l9-6v12z" fill="#e85d4a" ${S}/><circle r="2.8" fill="#c43a2a" stroke="${INK}" stroke-width="1.5"/></g>`,
    () => `<path d="M9 33a23 23 0 0 1 46 0" fill="none" stroke="${INK}" stroke-width="4"/><rect x="3" y="26" width="9" height="15" rx="4" fill="#555" stroke="${INK}" stroke-width="2"/><rect x="52" y="26" width="9" height="15" rx="4" fill="#555" stroke="${INK}" stroke-width="2"/>`,
    () => `<rect x="20" y="5" width="24" height="9" rx="1.5" fill="#fff" stroke="${INK}" stroke-width="2"/><g fill="#fff" stroke="${INK}" stroke-width="2"><circle cx="23" cy="1" r="7"/><circle cx="41" cy="1" r="7"/><circle cx="32" cy="-3" r="8.5"/></g><path d="M20 6h24" stroke="#fff" stroke-width="3"/>`,
  ];

  let seq = 0;
  const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  const clamp = (a, k) => ((Number(a?.[k]) | 0) % PARTS[k] + PARTS[k]) % PARTS[k];

  /** p: {color, avatar:{body,pattern,eyes,mouth,hat}, id}; mood: "" | "happy" | "drawing" | "dance" */
  // Props that reactions add on top of the avatar.
  const PROPS = {
    hand: (c) => `<g class="prop-hand"><path d="M12 31c-2-6 3-10 9-10h22c6 0 10 4 9 9-1 4-4 6-8 6H20c-4 0-7-2-8-5z" fill="${c}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M25 22v9M33 22v9M41 22.5v8.5" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" opacity=".55"/></g>`,
    hammer: () => `<g class="prop-hammer"><rect x="44" y="-14" width="5" height="30" rx="2" fill="#c98a4b" stroke="${INK}" stroke-width="2" transform="rotate(35 46 16)"/>
      <rect x="30" y="-18" width="26" height="13" rx="4" fill="#ff6b8a" stroke="${INK}" stroke-width="2.2" transform="rotate(35 46 16)"/>
      <rect x="30" y="-18" width="6" height="13" rx="2" fill="#fff" opacity=".5" transform="rotate(35 46 16)"/></g>`,
    violin: () => `<g class="prop-violin"><g transform="rotate(-35 50 46)"><path d="M50 30c-5 0-6 4-4 7-3 2-3 6 0 8-2 3-1 7 4 7s6-4 4-7c3-2 3-6 0-8 2-3 1-7-4-7z" fill="#b5652b" stroke="${INK}" stroke-width="1.8"/>
      <rect x="48.8" y="16" width="2.4" height="15" fill="#3a2a1a"/><path d="M48 40h4M48 44h4" stroke="${INK}" stroke-width="1"/></g>
      <path class="bow" d="M36 34l30 14" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/></g>`,
  };

  function render(p, size = 40, mood = "", over = null) {
    const a = { ...(p.avatar || {}), ...(over || {}) };
    const b = clamp(a, "body"), pat = clamp(a, "pattern"), e = clamp(a, "eyes"), m = clamp(a, "mouth"), h = clamp(a, "hat");
    const id = "av" + ++seq, hs = hash(p.id ?? p.name ?? seq);
    const dy = HEAD_TOP[b] - 9;
    const hat = `<g class="hat"><g transform="translate(0 ${dy})">${HATS[h]()}</g></g>`;
    const prop = over?.prop && PROPS[over.prop] ? PROPS[over.prop](p.color || "#ccc") : "";
    const style = `--d:-${(hs % 2600) / 1000}s;--d2:-${(hs % 4500) / 1000}s;--d3:-${(hs % 6000) / 1000}s`;
    return `<svg class="av ${mood}" style="${style}" width="${size}" height="${Math.round(size * 82 / 76)}" viewBox="-6 -14 76 82" aria-hidden="true">
<ellipse cx="32" cy="63" rx="17" ry="3.2" fill="#000" opacity=".12" class="shadow"/>
<g class="bobber">
  <clipPath id="${id}"><path d="${BODIES[b]}"/></clipPath>
  <path d="${BODIES[b]}" fill="${p.color || "#ccc"}"/>
  <g clip-path="url(#${id})">${PATTERNS[pat]()}<ellipse cx="22" cy="18" rx="9" ry="5" fill="#fff" opacity=".22" transform="rotate(-25 22 18)"/></g>
  <path d="${BODIES[b]}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
  ${EYES[e]()}${MOUTHS[m]()}
  ${hat}${prop}
</g></svg>`;
  }

  const random = () => Object.fromEntries(Object.keys(PARTS).map((k) => [k, Math.floor(Math.random() * PARTS[k])]));
  window.Avatar = { render, random, PARTS, NAMES, COLORS };
})();

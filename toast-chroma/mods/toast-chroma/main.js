// herdr-agent-toast v1.4.0 · toast-chroma
//
// Chroma toast: every agent is a creature that grows with the tasks it
// finishes. A finished task is a cleared quest worth XP for the agent that sent
// it. A creature has ten forms of five levels each (LV 50 is the last); the
// first levels of its 3rd, 5th and 7th form (LV 11, 21, 31) each open a skill,
// and LV 5 opens its two items. A cleared quest is a fight: a mob comes in, is
// hit and falls apart, and 1 fight in 20 it drops an item the creature has not
// found yet. A skill is not a notification: it plays on the card of a cleared
// quest, as dots that fly from the creature to the mob. Only found items can
// be worn, and an item changes nothing but the creature's look. A golden quest
// fights a golden mob, a combo as many mobs as its count (three at the most),
// and a quest that brings a new form ends with the creature turning into it.
// An agent that needs you is a boss: it stands on that card, redder the longer
// it waits, and retreats once the agent is answered; the agent's next cleared
// quest fights it. A creature falls on its agent's GAME OVER card and gets up
// on the next quest that agent clears. The longer an agent works on a quest
// the higher the tier of the quest's mob: another color, and more XP when the
// quest is cleared. The lane shows that time over the agent while it works.
//
// One mod, two jobs:
// - The layout's "toast" mod. Herdr opens a copy for every notification with
//   props {title, body, level, icon, action, timeout, overlay}. That copy adds
//   a card to the shared queue, adds XP for a cleared quest, and closes.
// - A floating block (edge top, align end). That copy draws the queue, under it
//   a lane with a small creature for every agent that is open, and on a key
//   the party and the gear in place of the cards.
//
// core.js tells the agent and the kind and keeps the queue; creatures.js says
// where each form sits in the PNG sheets next to it; this file draws and keeps
// the XP. Commands, each run as `herdr-app do toast-chroma.<command>`:
// - `demo` posts three sample cards.
// - `pick` numbers the cards and opens one from the keyboard (createPicker in core.js).
// - `menu` takes the keyboard for one key: P shows the party, E the gear.
//   Bind it in keys.json, e.g. "cmd-shift-j": "toast-chroma.menu", then press
//   that key, let go, and press P or E. `party` and `gear` open them directly.
// - `preview` shows a card of a creature at its last form, a different agent
//   and the next scene each time: a dropped item, a golden mob, a combo, a new
//   form, a boss, a boss that has waited and retreats, a beaten boss, a fall,
//   a rise, a mob of a higher tier. It earns nothing.

import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, run, theme, fonts, notify, nextCommand, shared, setShared, agents, focused, settings } from "herdr";
import { AGENTS, cardOf, lineOf, createQueue, createPicker } from "./core.js";
import { CREATURES } from "./creatures.js";

const KEEP = 3;
// How long a card of `preview` shows. A card of the queue has no end time.
const PREVIEW_MS = 10000;
// Card width in px. A floating block can set its own, for a narrow spot such
// as a sidebar, and can leave the lane out:
// "content": { "mod": "toast-chroma", "props": { "width": 228, "lane": false } }.
const WIDTH = 360;
const MIN_WIDTH = 200;
const SHADOW = 4;
const MONO = ["JetBrains Mono", "SF Mono", "Menlo", "Cascadia Mono", "Consolas", "DejaVu Sans Mono"];
// The sheets, from Herdr's config folder.
const ART = "mods/toast-chroma/";
// The creature of an agent that has none of its own.
const FALLBACK = "Grok";

// XP is kept per agent in shared state, so it survives restarts:
// { Claude: 1250, Codex: 300 }. A cleared quest is worth XP_PER_CLEAR, or more
// by its tier (TIERS), and XP_PER_LEVEL makes a level. A form has
// LEVELS_PER_FORM levels, and the count stops at LAST_LEVEL.
const XP_KEY = "toast-chroma.xp";
const XP_PER_CLEAR = 50;
const XP_PER_LEVEL = 500;
const LEVELS_PER_FORM = 5;
const LAST_LEVEL = 50;
const SEGMENTS = 10;
// Clears by the same agent within COMBO_MS make a combo: each step adds
// COMBO_BONUS XP, up to COMBO_MAX. { Claude: { at, count } }.
const COMBO_KEY = "toast-chroma.combo";
const COMBO_MS = 120000;
const COMBO_BONUS = 10;
const COMBO_MAX = 50;
// 1 in GOLDEN_ODDS cleared quests is golden and worth GOLDEN_TIMES the XP.
const GOLDEN_ODDS = 50;
const GOLDEN_TIMES = 3;
// The forms (0 to 9) that open a skill each, and the level that opens the items.
const SKILL_FORMS = [2, 4, 6];
const GEAR_LEVEL = 5;
// The item each agent wears, by id: { Claude: "ember-core" }.
const GEAR_KEY = "toast-chroma.gear";
// The items each agent has found, by id: { Claude: ["ember-core"] }. A cleared
// quest drops one the agent lacks DROP_ODDS of the time.
const BAG_KEY = "toast-chroma.bag";
const DROP_ODDS = 0.05;
// What an agent carries to its next cleared quest: a boss to fight (it needed
// you) and a fall to get up from (it sent an error). { Claude: { boss: true, down: true } }.
const PENDING_KEY = "toast-chroma.pending";
// The status of each open agent and when it last changed, by terminal address,
// with its quest: the ms it had worked on it before `at` (`worked`) and the
// mob it fights (`mob`).
// { t1a: { status: "working", at: 1796869393856, worked: 95000, mob: 1 } }.
const SINCE_KEY = "toast-chroma.since";
const PARTY_MAX = 6;

// A skill on a card: DOTS dots wait at the creature for WAIT_MS, fly for
// FLY_MS (each DOT_DELAY later than the one before) the way of their skill.
// A card older than FRESH_MS when first drawn (Herdr restarted) plays nothing.
const DOTS = 14;
const WAIT_MS = 120;
const FLY_MS = 650;
const DOT_DELAY = 20;
// Then they fly on to the mob in STRIKE_MS, each STRIKE_DELAY after the one
// before, and go out as they land (IMPACT_MS).
const STRIKE_MS = 220;
const STRIKE_DELAY = 10;
const IMPACT_MS = 120;
// When the dots have flown their skill's way and turn to the mob.
const SHAPED_MS = WAIT_MS + FLY_MS + DOTS * DOT_DELAY;
const FRESH_MS = 3000;
// The fight on a card of a cleared quest, over the card's text: the beats, and
// the ms after the card is first drawn at which each one starts. The mob comes
// in, is hit, is gone (its pieces burst out, a dropped item pops up and flies
// to the creature), and the text is back. On a card that plays a skill the mob
// is hit when the first dot lands, and the beats after it move as much.
const FIGHT = { enter: 1, hit: 2, gone: 3, burst: 4, fly: 5, over: 6 };
const BEATS = [60, 760, 1200, 1260, 1900, 2300];
// A boss on the card of an agent that needs you is not hit: it comes in,
// stands, fades, and the text is back. The ms of each.
const INTRO = [60, 1100, 1300];
// After that a small boss stays over the creature. Its color, shade and light
// go RAGE of the way to RED over RAGE_MS of waiting, and once its agent is
// answered it slides away and fades in RETREAT_MS.
const RED = [255, 77, 90];
const RAGE = 0.6;
const RAGE_MS = 600000;
const RETREAT_MS = 400;
// A quest that brings a new form: after the fight the old form blinks under
// EVO_DOTS bright dots, the new form shows as the dots fly out, and the text
// is back. The ms of each after the fight.
const EVO_DOTS = 12;
const EVO = [0, 700, 1150];
const EVO_OUT_MS = 450;
const FLICKER = { from: 0.15, to: 1, period: 110 };
// A fallen creature stands SINK squares lower and dimmed. It falls FALL_MS
// after its GAME OVER card is drawn; on its next cleared quest it gets up
// first (RISE_MS), and the skill and the fight start after that.
const SINK = 4;
const DIM = 0.45;
const FALL_MS = 300;
const RISE_MS = 500;
// A mob is drawn MOB_PX px a square on a stage at least STAGE px high. A combo
// brings a mob for each step, MOB_MAX at the most, MOB_GAP squares apart.
const MOB_PX = 2;
const STAGE = 40;
const MOB_MAX = 3;
const MOB_GAP = 4;
// How far the creature itself moves while its skill plays, in squares [right, down].
const POSE = { dash: [8, -2], slam: [0, -6], ward: [0, 1], eruption: [0, -4], other: [1, -2] };
// Motion: the bar of a level-up blinks, an agent that needs you shakes, a
// working one bobs.
const BLINK = { from: 0.3, to: 1, period: 500 };
const SHAKE = { from: -1, to: 1, period: 360 };
const BOB = { from: -1, to: 1, period: 600 };

// Words on the cards. Change them here.
const LABEL = {
  needs: "BOSS APPEARED!",
  done: "QUEST CLEAR!",
  up: "LEVEL UP!",
  evolved: "EVOLVED!",
  golden: "GOLDEN QUEST!",
  defeated: "BOSS DEFEATED!",
  retreated: "BOSS FLED!",
  error: "GAME OVER",
  warning: "DANGER AHEAD",
  info: "NEW MESSAGE",
  open: "click to open",
  skill: "NEW SKILL",
  loot: "LOOT",
  missing: "NOT FOUND",
  fallback: "Herdr",
};

// What each kind looks like. Colors are theme names, so light and dark
// themes both work: blocked and done are the agent status colors.
// Two glyphs alternate every `ms`; one glyph stays still.
const KIND = {
  needs: { glyph: ["☠", " "], ms: 400, tone: "blocked" },
  done: { glyph: ["★", "☆"], ms: 300, tone: "done" },
  error: { glyph: ["✕"], tone: "ansi1" },
  warning: { glyph: ["▲", "△"], ms: 300, tone: "ansi3" },
  info: { glyph: ["✦", "✧"], ms: 300, tone: "accent" },
};

// The mark over a creature in the lane, by agent status, and the word for it
// in the creature's label; the order they stand in.
const MARK = {
  blocked: { frames: ["!", " "], ms: 400, word: "needs you" },
  done: { frames: ["★"], word: "done" },
  working: { frames: [".", "..", "..."], ms: 300, word: "working" },
  idle: { frames: ["z", "zZ", "zZz"], ms: 700, word: "idle" },
};
const ORDER = { blocked: 0, working: 1, done: 2, idle: 3 };

// The four item shapes, mirrored like the creatures. "#" is the dark rim, "+"
// the item's color, "*" its shine.
const SHAPES = {
  plate: [".###..", "#####.", "#+*###", "#+++##", ".####.", "..##.."],
  core: ["...#...", "..#+#..", ".#+*+#.", "#+***+#", ".#+*+#.", "..#+#..", "...#..."],
  crest: ["..#....", ".###...", ".#+*#..", ".##+*#.", "..##+##", "...####", ".....##"],
  ring: ["..###..", ".##+##.", "##...##", "##...##", "##...##", ".##+##.", "..###.."],
};

// The mobs a cleared quest fights. m, n and l are the mob's color, its shade
// and its light; w and k the white and the dark of its eyes; s and S a stem.
const MOB_TONES = { w: "#F4F1EA", k: "#120F16" };
const MOBS = [
  {
    name: "SLIME",
    tones: { m: "#6CCB5F", n: "#3E8A3A", l: "#B6F0A8" },
    px: [
      "......mmmm......",
      "....mmllmmmm....",
      "...mllmmmmmmm...",
      "..mlmmmmmmmmmn..",
      "..mmmwkmmwkmmn..",
      ".mmmmwkmmwkmmmn.",
      ".mmmmmmmmmmmmmn.",
      ".mmmmmkkkkmmmmn.",
      "mmmmmmmmmmmmmmnn",
      "mmmmmmmmmmmmmnnn",
      ".nnnnnnnnnnnnnn.",
    ],
  },
  {
    name: "BAT",
    tones: { m: "#8E6CCB", n: "#5A3F8C", l: "#C3B0EA" },
    px: [
      "n................n",
      "nn......m..m....nn",
      "nnn.....mmmm...nnn",
      "nnnn...mmmmmm.nnnn",
      "nnnnn.mwmmmwmnnnnn",
      ".nnnnnmkmmmkmnnnn.",
      "..nnnnmmmmmmmnnn..",
      "...nnnmmwmwmmnn...",
      ".....n.mmmmm.n....",
      "........m.m.......",
    ],
  },
  {
    name: "MUSHROOM",
    tones: { m: "#E5484D", n: "#A8323A", l: "#F4F1EA", s: "#F2E6D0", S: "#C9B99A" },
    px: [
      ".....mmmmmm.....",
      "...mmllmmmmmm...",
      "..mmllmmmmllmm..",
      ".mmmmmmmmmllmmm.",
      ".mmllmmmmmmmmmm.",
      "mmmmmmmmmmmllmmm",
      ".nnnnnnnnnnnnnn.",
      "....ssssssss....",
      "....skssssks....",
      "....skssssks....",
      "....ssssssss....",
      "...ssssssssss...",
      "...SSSS..SSSS...",
    ],
  },
];

// A golden quest's mob: its color, shade and light in gold.
const GOLD = { m: "#F2C94C", n: "#B8860B", l: "#FFF3B0" };
// The tier of a quest's mob, by how long its agent worked on it (`from`, in
// ms): the XP the quest is worth, and from the second tier on the mob's
// color, shade and light.
const TIERS = [
  { from: 0, xp: XP_PER_CLEAR },
  { from: 120000, xp: 100, tones: { m: "#4DA6FF", n: "#2A6CB8", l: "#BFE1FF" } },
  { from: 600000, xp: 150, tones: { m: "#E667E0", n: "#9A3A99", l: "#F8C8F5" } },
  { from: 1800000, xp: 250, tones: { m: "#FF7A2E", n: "#B84A12", l: "#FFD3A8" } },
];
// The boss: it stands on the card of an agent that needs you, and that agent's
// next cleared quest fights it. h and H are its horns, r the red of its eyes.
const BOSS = {
  name: "WARDEN",
  tones: { m: "#D9D2C1", n: "#8C8473", l: "#F8F4E9", r: "#FF4D5A", h: "#6E5BA8", H: "#463772" },
  px: [
    "h..................h",
    "hh................hh",
    "hHh...mmmmmmmm...hHh",
    ".hHhmmllmmmmmmmmhHh.",
    "..hmmllmmmmmmmmmmh..",
    "..mmlmmmmmmmmmmmmn..",
    "..mmmmmmmmmmmmmmmn..",
    "..mkkkkkmmmmkkkkkn..",
    "..mkrrkkmmmmkkrrkn..",
    "..mkrrkkmmmmkkrrkn..",
    "..mmkkkmmkkmmkkkmn..",
    "...mmmmmkkkkmmmmn...",
    "....mmmmmmmmmmmn....",
    "....mkmkmkmkmkmn....",
    "....mmmmmmmmmmnn....",
    ".....nnnnnnnnnn.....",
  ],
};

// Posted by `herdr-app do toast-chroma.demo`, shown top to bottom. The first
// two have the titles and levels Herdr itself uses.
const DEMO = [
  { title: "Claude Code needs you", body: "Approve edit to app.ts", level: "error", icon: "icons/claude.svg" },
  { title: "Codex finished", body: "All tests passed", level: "info", icon: "icons/codex.svg" },
  { title: "Gemini", body: "Rate limit reached", level: "error", icon: "icons/gemini.svg" },
];

const queue = createQueue("toast-chroma.queue", KEEP);

const objOf = (v) => (v && typeof v === "object" && !Array.isArray(v) ? { ...v } : {});
const xpOf = (v) => Math.max(0, Number(v) || 0);
const creatureOf = (name) => CREATURES[name] ?? CREATURES[FALLBACK];
const colorOf = (name) => AGENTS.find((g) => g.name === name)?.color ?? null;

// Where an XP total stands: the form (`stage`, 0 to 9), the `level` (1 to 50)
// and how far into that level it is (`part`, 0 to 1).
const rankOf = (xp) => {
  const level = Math.min(LAST_LEVEL, Math.floor(xp / XP_PER_LEVEL) + 1);
  return { stage: Math.floor((level - 1) / LEVELS_PER_FORM), level, part: Math.min(1, (xp - (level - 1) * XP_PER_LEVEL) / XP_PER_LEVEL) };
};
const firstLevel = (stage) => stage * LEVELS_PER_FORM + 1;

// Every agent with XP, best first.
const roster = () =>
  Object.entries(objOf(shared(XP_KEY)))
    .map(([name, v]) => ({ name, xp: xpOf(v) }))
    .filter((x) => x.xp > 0)
    .sort((a, b) => b.xp - a.xp)
    .map((x) => ({ ...x, c: creatureOf(x.name), rank: rankOf(x.xp), color: colorOf(x.name) }));

// The ids of the items an agent has found.
const foundOf = (name) => {
  const ids = objOf(shared(BAG_KEY))[name];
  return Array.isArray(ids) ? ids : [];
};
// The id of the item an agent wears: one it has found, once its level has opened the items.
const wornOf = (name, rank) => {
  const id = objOf(shared(GEAR_KEY))[name];
  return rank.level >= GEAR_LEVEL && foundOf(name).includes(id) ? id : null;
};

// Which agent a terminal runs, as core.js tells it for a notification.
const nameOf = (a) => {
  const ids = [a.app, a.program?.key].filter(Boolean).map((s) => s.toLowerCase());
  return AGENTS.find((g) => g.names.some((n) => ids.includes(n)))?.name ?? a.program?.name ?? "";
};

// "#D97757" toward [r, g, b] by t (0 to 1), as a hex color.
const mix = (hex, to, t) =>
  `#${[1, 3, 5].map((k, i) => Math.round(parseInt(hex.slice(k, k + 2), 16) * (1 - t) + to[i] * t).toString(16).padStart(2, "0")).join("")}`;

// A time in the three letters a mark has room for: nothing under a minute,
// then "4m", "3h", "2d".
const agoOf = (ms) => (ms < 60000 ? "" : ms < 3600000 ? `${Math.floor(ms / 60000)}m` : ms < 86400000 ? `${Math.floor(ms / 3600000)}h` : `${Math.floor(ms / 86400000)}d`);

const anyMob = () => Math.floor(Math.random() * MOBS.length);
// How long the agent of entry `s` of SINCE_KEY has worked on its quest, in ms.
const workedOf = (s, now) => (Number(s?.worked) || 0) + (s?.status === "working" ? Math.max(0, now - Number(s.at)) : 0);
// The tier of that much work, as an index of TIERS.
const tierOf = (ms) => TIERS.reduce((k, tier, i) => (ms >= tier.from ? i : k), 0);
// The entry of an agent whose status turned to `status`, after its entry
// `prev`. Work that starts is a new quest with a new mob, unless it goes on
// after a question (`blocked`): then the time and the mob carry on. A question
// or an end right after `idle` or `done` is a new quest too: its work was
// shorter than the time between two looks. A status that turns to `idle` with
// no `done` seen before it is taken as a quest that ended while you watched:
// Herdr posts no "finished" for it, so its time is dropped and does not pay
// for a later quest.
const turnOf = (prev, status, now) => {
  const fresh = prev?.status !== "blocked" && (status === "working" || (status !== "idle" && prev?.status !== "working"));
  const watched = status === "idle" && prev?.status !== "done";
  return { status, at: now, worked: fresh || watched ? 0 : workedOf(prev, now), mob: fresh ? anyMob() : (prev?.mob ?? anyMob()) };
};

// Whether the boss of card `n` has retreated: its agent is open and no longer
// waits for you. Not in the card's first FRESH_MS, in case the card is drawn
// before the status shows. A card of `preview` says when itself (`away`).
const retreatedOf = (n, now) => {
  if (n.kind !== "needs") return false;
  if (n.sample) return now >= n.away;
  const term = n.action?.args?.terminal;
  const a = term ? agents().find((x) => x.address === term) : null;
  return Boolean(a) && a.status !== "blocked" && now - Number(n.at) > FRESH_MS;
};

// One form cut out of its creature's sheet: a window of the form's size over
// the whole sheet, moved so the form shows. `sq` is the px of one square.
const figure = (c, [x, y, w, h], sq) =>
  div()
    .relative()
    .flex_none()
    .w(w * sq)
    .h(h * sq)
    .overflow_hidden()
    .child(image(`${ART}${c.sheet}`).absolute().left(-x * sq).top(-y * sq).w(c.size[0] * sq).h(c.size[1] * sq));

// Rows of squares drawn as blocks: a run of the same color in a row is one
// block. `tone`: the color of each letter; "." is empty.
const blocks = (rows, tone, sq) => {
  const out = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      let end = x + 1;
      while (end < row.length && row[end] === row[x]) end++;
      if (row[x] !== ".") out.push(div().absolute().left(x * sq).top(y * sq).w((end - x) * sq).h(sq).bg(tone[row[x]]));
      x = end;
    }
  });
  return div().relative().flex_none().w(rows[0].length * sq).h(rows.length * sq).children(out);
};

const icon = (item, sq) =>
  blocks(SHAPES[item.shape] ?? SHAPES.core, { "#": mix(item.color, [14, 18, 34], 0.68), "+": item.color, "*": mix(item.color, [255, 255, 245], 0.62) }, sq);

// A form at card size, wearing the item with id `wear` on that item's pin.
const body = (c, form, sq, wear) => {
  const [, , w, h] = form.box;
  const el = div().relative().flex_none().w(w * sq).h(h * sq).child(figure(c, form.box, sq));
  const k = c.items.findIndex((it) => it.id === wear);
  if (k < 0) return el;
  const [px, py] = form.pins[k];
  const wide = (SHAPES[c.items[k].shape] ?? SHAPES.core)[0].length;
  return el.child(
    div()
      .absolute()
      .left(Math.round(px - (wide - 1) / 2) * sq)
      .top((py - 3) * sq)
      .child(icon(c.items[k], sq)),
  );
};

// Where each dot of a skill starts and ends, in squares from the top left of a
// creature `w` by `h` that faces right: [[x, y], [x, y]].
const dotsOf = (cue, w, h) => {
  const cx = w / 2;
  const cy = h * 0.59;
  const foot = h - 2;
  return Array.from({ length: DOTS }, (_, i) => {
    const t = i / (DOTS - 1);
    const turn = (Math.PI * 2 * i) / DOTS;
    // A trail left behind the lunge, in four bands.
    if (cue === "dash") return [[cx, cy], [w * 0.45 * (1 - t), h * (0.3 + (i % 4) * 0.14)]];
    // Five lanes that spread as they go.
    if (cue === "fan") {
      const lane = (i % 5) - 2;
      const far = Math.floor(i / 5) / 2;
      return [[w - 4, cy], [w + 4 + far * 30 - Math.abs(lane) * 2, cy + lane * (2 + far * 5)]];
    }
    if (cue === "wave") return [[w - 4, cy], [w + 2 + t * 38, cy + Math.sin(t * 9) * (2 + t * 6)]];
    // An arc in front of the creature.
    if (cue === "ward") {
      const a = (t - 0.5) * 2.4;
      return [[cx, cy], [cx + Math.cos(a) * (w * 0.5 + 5), cy + Math.sin(a) * h * 0.42]];
    }
    // A ring around it, each dot a part of a turn on.
    if (cue === "orbit") {
      const at = (a) => [cx + Math.cos(a) * (w * 0.5 + 4), h * 0.5 + Math.sin(a) * h * 0.4];
      return [at(turn), at(turn + 1.2)];
    }
    // A ring that opens along the ground.
    if (cue === "slam") return [[cx, foot], [Math.max(-6, cx + Math.cos(turn) * (w * 0.5 + 12)), foot + Math.sin(turn) * 3]];
    // Eruption: seven rays that rise from the feet, a tall and a short dot each.
    const ray = (i % 7) - 3;
    return [[cx + ray * w * 0.06, foot], [cx + ray * w * 0.14, foot - h * (i < 7 ? 0.9 : 0.5) + Math.abs(ray) * 2]];
  });
};

export default class ToastChroma extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.isToast = Boolean(p.overlay) && typeof p.title === "string";
    if (this.isToast) {
      const card = cardOf(p, 0);
      const now = Date.now();
      let earned = {};
      const pending = objOf(shared(PENDING_KEY));
      const mine = objOf(pending[card.name]);
      // Only an agent's cleared quest earns: the XP is that agent's.
      if (card.kind === "done" && card.name) {
        const all = objOf(shared(XP_KEY));
        const combos = objOf(shared(COMBO_KEY));
        const last = combos[card.name];
        const combo = last && now - Number(last.at) <= COMBO_MS ? (Number(last.count) || 1) + 1 : 1;
        const golden = Math.random() < 1 / GOLDEN_ODDS;
        // How long the agent worked on the quest makes its tier, and the tier
        // its XP. That work is paid now: the next quest counts from here.
        const term = card.action?.args?.terminal;
        const since = objOf(shared(SINCE_KEY));
        const s = term ? since[term] : null;
        const tier = s ? tierOf(workedOf(s, now)) : 0;
        if (s) setShared(SINCE_KEY, { ...since, [term]: { ...s, at: s.status === "working" ? now : s.at, worked: 0 } });
        const gain = (TIERS[tier].xp + Math.min((combo - 1) * COMBO_BONUS, COMBO_MAX)) * (golden ? GOLDEN_TIMES : 1);
        const before = rankOf(xpOf(all[card.name]));
        const xp = xpOf(all[card.name]) + gain;
        const after = rankOf(xp);
        setShared(XP_KEY, { ...all, [card.name]: xp });
        // Only combos still running are kept.
        const running = Object.entries(combos).filter(([, c]) => now - Number(c?.at) <= COMBO_MS);
        setShared(COMBO_KEY, { ...Object.fromEntries(running), [card.name]: { at: now, count: combo } });
        const step = after.stage > before.stage ? "evolved" : after.level > before.level ? "up" : "";
        // The skill this card plays: the one this form just opened, else any open one.
        const open = SKILL_FORMS.filter((s) => s <= after.stage).length;
        const fresh = step === "evolved" && SKILL_FORMS.includes(after.stage);
        const skill = open > 0 ? { ...creatureOf(card.name).skills[fresh ? open - 1 : Math.floor(Math.random() * open)], fresh } : null;
        // The mob of its fight, and now and then an item this agent has not found yet.
        const found = foundOf(card.name);
        const left = creatureOf(card.name).items.filter((it) => !found.includes(it.id));
        const loot = left.length > 0 && Math.random() < DROP_ODDS ? left[Math.floor(Math.random() * left.length)].id : null;
        if (loot) setShared(BAG_KEY, { ...objOf(shared(BAG_KEY)), [card.name]: [...found, loot] });
        // What the agent carried here: the boss this quest fights, the fall it gets up from.
        if (mine.boss || mine.down) {
          delete pending[card.name];
          setShared(PENDING_KEY, pending);
        }
        earned = { xp, gain, combo, golden, step, skill, loot, mob: s?.mob ?? anyMob(), tier, was: before.stage, boss: Boolean(mine.boss), rose: Boolean(mine.down) };
      } else if (card.name && (card.kind === "needs" || card.kind === "error")) {
        // An agent that needs you leaves a boss for its next cleared quest, an error a fall.
        const key = card.kind === "needs" ? "boss" : "down";
        if (!mine[key]) setShared(PENDING_KEY, { ...pending, [card.name]: { ...mine, [key]: true } });
      }
      // A cleared quest keeps the XP total of the moment it arrived, what it
      // gained, the skill it plays, the mob it fights and its tier, the item
      // that dropped, the form it had before (`was`), and whether it fights a
      // boss and gets up from a fall. No end time: a card stays until it is
      // clicked.
      queue.push({ ...card, ...earned, at: now, until: 0 });
      closeOverlay(p.overlay);
      return;
    }
    const w = Number(p.width);
    this.width = Number.isFinite(w) && w > 0 ? Math.max(w, MIN_WIDTH) : WIDTH;
    this.showLane = p.lane !== false;
    const installed = fonts();
    this.mono = MONO.find((f) => installed.includes(f)) ?? null;
    this.after = (ms, f) => cx.timer.after(ms, f);
    // Cards of `preview`, drawn over the queue and never saved.
    this.samples = [];
    this.turn = 0;
    // How far each card's scenes have played: card id to { phase, beat, evo, down }
    // (phase: 0 waiting, 1 flying, 2 striking, 3 over; beat: see FIGHT; evo: 0
    // the old form, 1 it blinks, 2 the new form and the dots fly out, 3 over;
    // down: the creature has fallen).
    this.fx = new Map();
    // What shows in place of the cards: null, "menu", "party" or "gear"; in the gear,
    // the agent `sel` of the roster. `back` is the pane the keyboard came from.
    this.view = null;
    this.viewAt = 0;
    this.sel = 0;
    this.back = null;
    this.seen = "";
    // `pick`: numbers on the cards, and the keyboard picks one. The menu uses
    // the same focus handle.
    this.picker = createPicker(cx, () => this.cards(), (n) => this.open(n));
    // Once a second: drop the previews that expired, note when an agent's
    // status changed, and draw again when the lane or a boss has something
    // new to show (a status, a time, a retreat), or the menu, the party or the
    // gear lost the keyboard (a click elsewhere closes it, so the cards are
    // back).
    cx.timer.every(1000, (cx) => {
      const now = Date.now();
      let stale = false;
      const live = this.samples.filter((n) => n.until > now);
      if (live.length !== this.samples.length) {
        this.samples = live;
        stale = true;
      }
      const cards = this.cards();
      const ids = new Set(cards.map((n) => n.id));
      for (const id of this.fx.keys()) if (!ids.has(id)) this.fx.delete(id);
      // Written only when a status changed or an agent closed.
      const list = agents();
      const since = objOf(shared(SINCE_KEY));
      let moved = false;
      for (const a of list) {
        if (since[a.address]?.status === a.status) continue;
        since[a.address] = turnOf(since[a.address], a.status, now);
        moved = true;
      }
      for (const address of Object.keys(since)) {
        if (list.some((a) => a.address === address)) continue;
        delete since[address];
        moved = true;
      }
      if (moved) setShared(SINCE_KEY, since);
      // What the lane tells of an agent besides its status.
      const told = (a) => {
        const s = since[a.address];
        if (a.status === "blocked") return agoOf(now - Number(s.at));
        return a.status === "working" ? agoOf(workedOf(s, now)) : "";
      };
      const seen = [
        ...(this.showLane ? list.map((a) => `${a.address}:${a.status}:${told(a)}`) : []),
        ...cards.filter((n) => n.kind === "needs").map((n) => `${n.id}:${retreatedOf(n, now)}:${agoOf(now - Number(n.at))}`),
      ].join(" ");
      if (seen !== this.seen) {
        this.seen = seen;
        stale = true;
      }
      if (this.view && now - this.viewAt > 500 && !this.picker.handle.is_focused()) {
        this.view = null;
        stale = true;
      }
      if (stale) cx.notify();
    });
    // cx.notify() also ends this loop when a newer build of the file replaces it.
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        cx.notify();
        if (c === "demo") for (const n of [...DEMO].reverse()) notify(n);
        if (c === "pick") {
          this.view = null;
          this.picker.pick();
        }
        if (c === "menu") this.show(this.view ? null : "menu");
        if (c === "party" || c === "gear") this.show(this.view === c ? null : c);
        if (c === "preview") this.preview();
      }
    });
  }

  cards() {
    return [...this.samples, ...queue.cards()];
  }

  // What a click on a card does; picking a card from the keyboard does the same.
  open(n) {
    if (n.sample) {
      this.samples = this.samples.filter((s) => s.id !== n.id);
      return;
    }
    // Removed first: a card that stays must not survive a click that fails.
    queue.remove(n.id);
    if (n.action?.name) run(n.action.name, n.action.args ?? {});
  }

  // Shows the menu, the party or the gear and takes the keyboard, or with
  // null closes it and gives the keyboard back to the pane it came from
  // (unless a click elsewhere has taken it since).
  show(view) {
    const handle = this.picker.handle;
    if (!view) {
      if (this.view && handle.is_focused()) {
        if (this.back?.terminal) run("pane.focus", { terminal: this.back.terminal });
        else if (this.back?.pane) run("pane.focus", { pane: this.back.pane });
      }
      this.view = null;
      return;
    }
    if (!this.view) {
      const f = focused();
      this.back = f ? { terminal: f.terminal, pane: f.pane } : null;
    }
    this.picker.on = false;
    this.view = view;
    this.viewAt = Date.now();
    handle.focus();
    // Again once it is drawn: with no card and no lane there was nothing to focus yet.
    this.after(60, (cx) => {
      if (this.view) handle.focus();
      cx.notify();
    });
  }

  // Keys while the menu, the party or the gear shows; otherwise the picker's.
  key(e, cx) {
    if (!this.view) return this.picker.key(e, cx);
    const m = e.modifiers ?? {};
    const k = String(e.key ?? "").toLowerCase();
    // Chords are let through, so the menu key itself still works. P and E in
    // the menu count with the menu key's modifiers still held.
    if (m.control || m.alt || (m.platform && !(this.view === "menu" && (k === "p" || k === "e")))) return;
    const list = roster();
    if (k === "p" && this.view !== "party") this.show("party");
    else if (k === "e" && this.view !== "gear") this.show("gear");
    else if (this.view === "gear" && list.length > 0 && (k === "left" || k === "right")) this.sel = (this.sel + (k === "left" ? list.length - 1 : 1)) % list.length;
    else if (this.view === "gear" && (k === "1" || k === "2")) this.wear(list[this.sel % Math.max(1, list.length)], Number(k) - 1);
    else this.show(null);
    cx.stop_propagation();
    cx.notify();
  }

  // Puts item `i` (0 or 1) on an agent of the roster, or takes it off when worn.
  // Nothing happens with an item the agent has not found.
  wear(who, i) {
    if (!who || who.rank.level < GEAR_LEVEL) return;
    const all = objOf(shared(GEAR_KEY));
    const id = who.c.items[i].id;
    if (!foundOf(who.name).includes(id)) return;
    setShared(GEAR_KEY, { ...all, [who.name]: all[who.name] === id ? null : id });
  }

  // `preview`: a card of the next agent at its last form, and the next scene:
  // a cleared quest whose mob drops the item the creature wears, a golden
  // one, a combo, one that brings the last form, a boss, a boss that has
  // waited 12 minutes and retreats 4 s later, a quest that fights it, a fall,
  // a quest the creature gets up on, and a quest whose mob has a higher tier
  // (the next of them each round).
  preview() {
    const names = Object.keys(CREATURES);
    const name = names[this.turn % names.length];
    const c = CREATURES[name];
    const k = this.turn % c.skills.length;
    const mob = this.turn % MOBS.length;
    const turn = this.turn;
    this.turn += 1;
    const wear = c.items[this.turn % c.items.length].id;
    const now = Date.now();
    const last = c.forms.length - 1;
    const tier = 1 + (turn % (TIERS.length - 1));
    const quest = { kind: "done", title: `${name} finished`, gain: XP_PER_CLEAR, combo: 1, step: "", skill: { ...c.skills[k], fresh: false }, mob };
    const scenes = [
      { ...quest, loot: wear },
      { ...quest, golden: true, gain: XP_PER_CLEAR * GOLDEN_TIMES },
      { ...quest, combo: MOB_MAX, gain: XP_PER_CLEAR + (MOB_MAX - 1) * COMBO_BONUS },
      { ...quest, step: "evolved", was: last - 1, xp: (firstLevel(last) - 1) * XP_PER_LEVEL },
      { kind: "needs", title: `${name} needs you` },
      { kind: "needs", title: `${name} needs you`, at: now - 720000, away: now + 4000 },
      { ...quest, boss: true },
      { kind: "error", title: name },
      { ...quest, rose: true },
      { ...quest, tier, gain: TIERS[tier].xp },
    ];
    const card = {
      id: `sample-${now}`,
      sample: true,
      name,
      color: c.color,
      body: "A preview: nothing is earned",
      xp: LAST_LEVEL * XP_PER_LEVEL,
      wear,
      at: now,
      until: now + PREVIEW_MS,
      ...scenes[turn % scenes.length],
    };
    this.samples = [card, ...this.samples].slice(0, KEEP);
  }

  // How far the scenes of card `n` (a card of an agent) have played. The
  // first time a fresh card is drawn their steps are put on timers, as
  // [ms, value]; each one draws again. An old card shows how its scenes end.
  playOf(n) {
    let f = this.fx.get(n.id);
    if (!f) {
      const fresh = Date.now() - Number(n.at) <= FRESH_MS;
      const fight = fresh && n.kind === "done" && n.mob != null;
      const intro = fresh && n.kind === "needs";
      const evolves = fight && n.step === "evolved" && Boolean(creatureOf(n.name).forms[n.was]);
      f = {
        phase: fight && n.skill ? 0 : 3,
        beat: fight || intro ? 0 : FIGHT.over,
        evo: evolves ? 0 : 3,
        down: n.kind === "error" ? !fresh : fight && Boolean(n.rose),
      };
      this.fx.set(n.id, f);
      const play = (key, steps) =>
        steps.forEach(([ms, v]) =>
          this.after(ms, (cx) => {
            f[key] = v;
            cx.notify();
          }),
        );
      // A fallen creature gets up before its skill and its fight start.
      const wait = fight && f.down ? RISE_MS : 0;
      const late = wait + (f.phase === 0 ? SHAPED_MS + STRIKE_MS - BEATS[FIGHT.hit - 1] : 0);
      // The new form comes when the fight is done, and the text after that.
      const turn = (n.loot ? BEATS[FIGHT.over - 1] : BEATS[FIGHT.fly - 1]) + late;
      const end = evolves ? turn + EVO[2] + 150 : BEATS[FIGHT.over - 1] + late;
      if (n.kind === "error" && fresh) play("down", [[FALL_MS, true]]);
      if (wait) play("down", [[60, false]]);
      if (f.phase === 0) play("phase", [WAIT_MS, SHAPED_MS, SHAPED_MS + STRIKE_MS + DOTS * STRIKE_DELAY + IMPACT_MS].map((ms, i) => [wait + ms, i + 1]));
      if (fight) play("beat", BEATS.map((ms, i) => [i === FIGHT.over - 1 ? end : i < FIGHT.hit - 1 ? wait + ms : ms + late, i + 1]));
      if (intro) play("beat", [[INTRO[0], FIGHT.enter], [INTRO[1], FIGHT.gone], [INTRO[2], FIGHT.over]]);
      if (evolves) play("evo", EVO.map((ms, i) => [turn + ms, i + 1]));
    }
    return f;
  }

  // Where the fight of card `n` is drawn, in px: a stage `wide` by `H` over
  // the card's text, as high as the creature at the least (`w` by `h` squares
  // is the room the creature takes), and on it `count` mobs, each `mw` by
  // `mh` and `pitch` from the one before, the first `rest` from the left,
  // their feet at `ground`: the line the creature stands on (the stage is
  // centered on the creature), or `drop` under it when the boss is too tall
  // for that. The boss comes alone, a mob in the color of its tier, a golden
  // quest's mob in gold.
  stageOf(n, [w, h], sq) {
    const boss = Boolean(n.boss) || n.kind === "needs";
    const mob = boss ? BOSS : MOBS[(Number(n.mob) || 0) % MOBS.length];
    const px = MOB_PX * sq;
    const wide = this.width - 32 - w * sq;
    const mw = mob.px[0].length * px;
    const mh = mob.px.length * px;
    const pitch = mw + MOB_GAP * sq;
    // As many mobs as the combo counts, and no more than fit.
    const count = boss ? 1 : Math.max(1, Math.min(Number(n.combo) || 1, MOB_MAX, Math.floor((wide - 2 * sq + MOB_GAP * sq) / pitch)));
    const H = Math.max(STAGE * sq, h * sq);
    const line = (H + h * sq) / 2;
    // The boss and its HP bar (7 squares) stay on the stage.
    const ground = boss ? Math.max(line, mh + 7 * sq) : line;
    const tones = { ...MOB_TONES, ...mob.tones, ...(boss ? {} : TIERS[Number(n.tier) || 0]?.tones), ...(n.golden ? GOLD : {}) };
    return { mob, tones, px, wide, mw, mh, pitch, count, H, ground, drop: ground - line, rest: Math.max(0, wide - (count - 1) * pitch - mw - 2 * sq) };
  }

  // The fight of a cleared quest, drawn over the card's text: the mobs come in
  // from the right, each under its HP bar, blink when they are hit, and burst
  // into four pieces each; the item that dropped pops up and flies to the
  // creature. On the card of an agent that needs you (`intro`) the boss comes
  // in, stands and fades. Native motion moves left, top, width and opacity.
  arena(t, n, c, room, beat, sq) {
    const F = FIGHT;
    const { mob, tones, px, wide, mw, mh, pitch, count, H, ground, rest } = this.stageOf(n, room, sq);
    const intro = n.kind === "needs";
    const each = Array.from({ length: count }, (_, k) => k);
    const mid = rest + ((count - 1) * pitch + mw) / 2;
    const midY = ground - mh / 2;
    const red = t.ansi1 ?? "#E5484D";
    const item = c.items.find((it) => it.id === n.loot);
    const stage = div()
      .relative()
      .flex_none()
      .w(wide)
      .h(H)
      .when(beat < F.gone || intro, (el) =>
        el.children(
          each.map((k) => {
            const drawn = blocks(mob.px, tones, px);
            return v_flex()
              .id(`toast-chroma-mob-${n.id}-${k}`)
              .absolute()
              .top(ground - mh - 7 * sq)
              .left((beat < F.enter ? wide + 8 * sq : beat === F.hit ? rest + 4 * sq : rest) + k * pitch)
              .opacity(beat < F.gone ? 1 : 0)
              .transition("left", { duration: 180, easing: "ease-out" })
              .transition("opacity", { duration: 200 })
              .items_center()
              .gap(3 * sq)
              .child(
                div()
                  .w(30 * sq)
                  .h(4 * sq)
                  .bg(t.selection)
                  .child(div().id(`toast-chroma-hp-${n.id}-${k}`).h(4 * sq).w(beat < F.hit || intro ? 30 * sq : 0).bg(red).transition("width", { duration: 300 })),
              )
              .child(beat === F.hit ? div().relative().flex_none().child(drawn).loop("opacity", { from: 0.2, to: 1, period: 140 }) : drawn);
          }),
        ),
      )
      .when(beat >= F.gone && !intro, (el) =>
        el.children(
          each.flatMap((k) =>
            [[-14, -10], [12, -14], [-18, 4], [16, 2]].map(([dx, dy], i) =>
              div()
                .id(`toast-chroma-shard-${n.id}-${k}-${i}`)
                .absolute()
                .left(rest + k * pitch + mw / 2 - 2 * sq + (beat >= F.burst ? dx * sq : 0))
                .top(midY - 2 * sq + (beat >= F.burst ? dy * sq : 0))
                .w(4 * sq)
                .h(4 * sq)
                .bg(tones.m)
                .opacity(beat >= F.burst ? 0 : 1)
                .transition("left", { duration: 300 })
                .transition("top", { duration: 300 })
                .transition("opacity", { duration: 300 }),
            ),
          ),
        ),
      )
      .when(Boolean(item) && beat >= F.gone, (el) =>
        el.child(
          div()
            .id(`toast-chroma-loot-${n.id}`)
            .absolute()
            .left(beat >= F.fly ? -16 * sq : mid - 7 * sq)
            .top(beat >= F.burst ? ground - 36 * sq : ground - 18 * sq)
            .opacity(beat >= F.fly ? 0 : 1)
            .transition("left", { duration: 400, easing: "ease-in" })
            .transition("top", { duration: 300, easing: "ease-out" })
            .transition("opacity", { duration: 400 })
            .child(icon(item, 2 * sq)),
        ),
      );
    return v_flex().absolute().top(0).left(0).right(0).bottom(0).justify_center().overflow_hidden().child(stage);
  }

  // The creature of a card: its body, which leans into its skill (with no
  // skill it lunges at the mob when it hits), and the skill's dots. The motion
  // is Herdr's own: the dots are drawn at their start, then at the end of their
  // skill's way, then on the mob, and `transition` moves them. A fallen
  // creature stands lower and dimmed. On a quest that brought `form` the
  // creature has the room of both forms (`room`, in squares), stands in the
  // middle of it on its lower edge, and shows the form it had (`old`) until
  // the fight is done; then it blinks and `form` shows.
  actor(n, c, form, old, room, sq, wear) {
    const { phase, beat, evo, down } = this.playOf(n);
    const shown = evo < 2 && old ? old : form;
    const [, , w, h] = shown.box;
    const [rw, rh] = room;
    const side = Math.floor((rw - w) / 2);
    const cue = n.skill?.cue;
    const [dx, dy] = phase === 1 ? (POSE[cue] ?? POSE.other) : !cue && beat === FIGHT.hit ? [6, 0] : [0, 0];
    const lean = { duration: 180, easing: "ease-out" };
    const fall = { duration: 400, easing: "ease-out" };
    const bright = mix(c.color, [255, 248, 219], 0.69);
    const drawn = body(c, shown, sq, wear);
    // The middle of the first mob, from the top left of the creature: the
    // stage starts 8 px to the right of the creature's room, and the mob
    // stands on the creature's line, or `drop` under it.
    const s = this.stageOf(n, room, sq);
    const hit = [(rw - side) * sq + 8 + s.rest + s.mw / 2, h * sq + s.drop - s.mh / 2];
    const dots =
      phase > 2
        ? []
        : dotsOf(cue, w, h).map(([from, to], i) => {
            const [x, y] = phase === 0 ? from : to;
            const size = (i % 4 === 0 ? 3 : 2) * sq;
            const strike = phase === 2;
            const fly = strike ? { duration: STRIKE_MS, delay: i * STRIKE_DELAY, easing: "ease-in" } : { duration: FLY_MS, delay: i * DOT_DELAY, easing: "ease-out" };
            return div()
              .id(`toast-chroma-dot-${n.id}-${i}`)
              .absolute()
              // The dots go to the mobs in turn, and land a little apart.
              .left(strike ? hit[0] + (i % s.count) * s.pitch + ((i % 5) - 2) * 3 * sq : x * sq)
              .top(strike ? hit[1] + ((i % 3) - 1) * 4 * sq : y * sq)
              .w(size)
              .h(size)
              .bg(i % 4 === 0 ? bright : c.color)
              .opacity(phase === 1 ? 1 : 0)
              .transition("left", fly)
              .transition("top", fly)
              .transition("opacity", strike ? { duration: IMPACT_MS, delay: STRIKE_MS + i * STRIKE_DELAY } : { duration: 150 });
          });
    const el = div()
      .absolute()
      .left(side * sq)
      .top((rh - h) * sq)
      .w(w * sq)
      .h(h * sq)
      .child(
        div()
          .id(`toast-chroma-fall-${n.id}`)
          .absolute()
          .left(0)
          .top(down ? SINK * sq : 0)
          .opacity(down ? DIM : 1)
          .transition("top", fall)
          .transition("opacity", fall)
          .child(
            div()
              .id(`toast-chroma-body-${n.id}`)
              .absolute()
              .left(dx * sq)
              .top(dy * sq)
              .transition("left", lean)
              .transition("top", lean)
              .child(evo === 1 ? div().relative().flex_none().child(drawn).loop("opacity", FLICKER) : drawn),
          ),
      )
      .children(dots);
    return div()
      .relative()
      .flex_none()
      .w(rw * sq)
      .h(rh * sq)
      .child(el)
      // The dots of a new form: on the creature while it blinks, then out in a ring.
      .when(evo === 1 || evo === 2, (b) =>
        b.children(
          Array.from({ length: EVO_DOTS }, (_, i) => {
            const a = (Math.PI * 2 * i) / EVO_DOTS;
            const far = evo === 2 ? 1 : 0;
            const size = (i % 2 === 0 ? 3 : 2) * sq;
            const fly = { duration: EVO_OUT_MS, easing: "ease-out" };
            return div()
              .id(`toast-chroma-evo-${n.id}-${i}`)
              .absolute()
              .left((rw / 2 + Math.cos(a) * (3 + far * (rw / 2 + 3))) * sq)
              .top((rh - form.box[3] / 2 + Math.sin(a) * (3 + far * (form.box[3] / 2 + 3))) * sq)
              .w(size)
              .h(size)
              .bg(i % 2 === 0 ? bright : c.color)
              .opacity(far ? 0 : 1)
              .transition("left", fly)
              .transition("top", fly)
              // They stay bright on their way and go out at the end of it.
              .transition("opacity", { duration: 150, delay: EVO_OUT_MS - 150 });
          }),
        ),
      );
  }

  bar(t, lit, tone) {
    return h_flex()
      .flex_1()
      .gap(2)
      .children(Array.from({ length: SEGMENTS }, (_, i) => div().h(5).flex_1().bg(i < lit ? tone : t.selection)));
  }

  // The small boss over the creature of an agent that needs you, 1 px a
  // square, and next to it how long the card has waited. Hidden while the big
  // one makes its entrance; once it has retreated (`away`) it is gone, and so
  // is the time.
  threat(t, n, away, beat, sq) {
    const waited = Date.now() - Number(n.at);
    const tones = { ...MOB_TONES, ...BOSS.tones };
    for (const k of ["m", "n", "l"]) tones[k] = mix(tones[k], RED, Math.min(1, waited / RAGE_MS) * RAGE);
    const w = BOSS.px[0].length * sq;
    const time = away ? "" : agoOf(waited);
    const leave = { duration: RETREAT_MS, easing: "ease-in" };
    return h_flex()
      .flex_none()
      .gap(3)
      .items_center()
      .child(
        div()
          .relative()
          .flex_none()
          .w(w)
          .h(BOSS.px.length * sq)
          .child(
            div()
              .id(`toast-chroma-warden-${n.id}`)
              .absolute()
              .top(0)
              .left(away ? w : 0)
              .opacity(away || beat < FIGHT.over ? 0 : 1)
              .transition("left", leave)
              .transition("opacity", leave)
              .child(blocks(BOSS.px, tones, sq)),
          ),
      )
      .when(Boolean(time), (el) => el.child(div().flex_none().text_size(10).font_bold().text_color(t.blocked ?? t.accent).child(time)));
  }

  card(t, n, i, sq) {
    const kind = KIND[n.kind] ?? KIND.info;
    // A boss that has retreated: its card stays, quiet, until it is clicked.
    const away = retreatedOf(n, Date.now());
    const tone = away ? t.muted : (t[kind.tone] ?? t.accent);
    const edge = n.color ?? t.accent;
    // A card of an agent shows its creature; any other card a glyph.
    const c = n.name ? creatureOf(n.name) : null;
    const xp = xpOf(n.xp ?? objOf(shared(XP_KEY))[n.name]);
    const rank = rankOf(xp);
    const form = c?.forms[rank.stage];
    // The form it had before a quest that brought this one, and the room of both.
    const old = (n.step === "evolved" && c?.forms[n.was]) || null;
    const room = form ? [Math.max(form.box[2], old?.box[2] ?? 0), Math.max(form.box[3], old?.box[3] ?? 0)] : null;
    const done = n.kind === "done" && Boolean(c);
    const combo = Number(n.combo) || 0;
    const heading = `${LABEL[away ? "retreated" : n.step === "evolved" ? "evolved" : n.golden ? "golden" : n.boss ? "defeated" : n.step || n.kind] ?? LABEL.info}${combo > 1 ? ` x${combo}` : ""}`;
    const note = done ? `+${Number(n.gain) || XP_PER_CLEAR} XP` : n.kind === "needs" && n.action?.name ? LABEL.open : "";
    const glyph = (size) => {
      const g = div().flex_none().text_size(size).font_bold().text_color(tone);
      return kind.glyph.length > 1 && !away ? g.frames(kind.glyph, kind.ms) : g.child(kind.glyph[0]);
    };
    const bar = this.bar(t, done ? Math.floor(rank.part * SEGMENTS) : SEGMENTS, tone);
    const lead = c ? this.actor(n, c, form, old, room, sq, n.wear ?? wornOf(n.name, rank)) : glyph(20).w(24).text_center();
    // While the fight plays it takes the place of the text; so does the boss
    // on the card of an agent that needs you.
    const beat = c && (done || n.kind === "needs") ? this.playOf(n).beat : FIGHT.over;
    const loot = c?.items.find((it) => it.id === n.loot);

    const face = h_flex()
      .id(`toast-chroma-${n.id}`)
      .w(this.width)
      .px(10)
      .py(8)
      .gap(8)
      .items_center()
      .bg(t.background)
      .border_2()
      .border_color(edge)
      .cursor_pointer()
      .hover((s) => s.bg(t.selection))
      .on_click((_e, cx) => {
        this.picker.click(n);
        cx.notify();
      })
      // While picking: the number that opens this card.
      .when(this.picker.on && i < 9, (el) => el.child(div().flex_none().px(5).bg(edge).text_size(13).font_bold().text_color(t.background).child(String(i + 1))))
      // An agent that needs you stands under its boss and shakes until it is answered.
      .child(
        n.kind === "needs"
          ? v_flex()
              .flex_none()
              .items_start()
              .gap(2)
              .child(this.threat(t, n, away, beat, sq))
              .child(away ? lead : div().relative().flex_none().child(lead).loop("left", SHAKE))
          : lead,
      )
      .child(
        v_flex()
          .relative()
          .flex_1()
          .overflow_hidden()
          .when(beat < FIGHT.over, (el) => el.child(this.arena(t, n, c, room, beat, sq)))
          .child(
            v_flex()
              .id(`toast-chroma-text-${n.id}`)
              .w_full()
              .gap(3)
              .overflow_hidden()
              .opacity(beat < FIGHT.over ? 0 : 1)
              .transition("opacity", { duration: 200 })
              .child(
                h_flex()
                  .gap(5)
                  .items_center()
                  .overflow_hidden()
                  .when(Boolean(c), (el) => el.child(glyph(12)))
                  .child(div().flex_1().truncate().text_size(13).font_extrabold().text_color(tone).child(heading)),
              )
              .child(
                h_flex()
                  .gap(6)
                  .overflow_hidden()
                  .child(
                    div()
                      .flex_none()
                      .max_w(this.width * 0.3)
                      .truncate()
                      .text_size(12)
                      .font_bold()
                      .text_color(edge)
                      .child(n.name ?? LABEL.fallback),
                  )
                  .child(div().flex_1().truncate().text_size(12).text_color(t.foreground).child(lineOf(n))),
              )
              .when(Boolean(c), (el) => el.child(div().truncate().text_size(11).text_color(t.muted).child(`LV ${rank.level} ${form.title}`)))
              .child(
                h_flex()
                  .w_full()
                  .gap(6)
                  .items_center()
                  // A level-up's bar blinks.
                  .child(n.step ? bar.loop("opacity", BLINK) : bar)
                  .when(Boolean(note), (el) => el.child(div().flex_none().text_size(10).text_color(t.muted).child(note))),
              )
              // The item that dropped, else the skill that played.
              .when(Boolean(loot) || Boolean(n.skill), (el) =>
                el.child(
                  div()
                    .truncate()
                    .text_size(11)
                    .font_bold()
                    .text_color(loot ? loot.color : edge)
                    .child(loot ? `◆ ${LABEL.loot} · ${loot.name}` : `${n.skill.fresh ? `${LABEL.skill} · ` : "✦ "}${n.skill.name}`),
                ),
              ),
          ),
      );

    // A hard drop shadow, pixel-game style: a dimmed block in the agent color
    // behind the card, shifted down and right.
    return div()
      .relative()
      .w(this.width + SHADOW)
      .pb(SHADOW)
      .child(div().absolute().top(SHADOW).left(SHADOW).right(0).bottom(0).bg(edge).opacity(0.4))
      .child(face);
  }

  // A small creature for every agent that is open, the ones that need you
  // first, as many as fit. A click goes to the agent, and its label says who
  // it is, its tab, what it does and for how long, and the mob of its quest.
  lane(t, sq) {
    const all = objOf(shared(XP_KEY));
    const since = objOf(shared(SINCE_KEY));
    const now = Date.now();
    const list = [...agents()].sort((a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9) || b.seq - a.seq);
    const shown = [];
    let room = this.width - 14;
    for (const a of list) {
      const name = nameOf(a);
      const c = creatureOf(name);
      const form = c.forms[rankOf(xpOf(all[name])).stage];
      // Its entry, once the timer has noted the status it has now.
      const s = since[a.address]?.status === a.status ? since[a.address] : null;
      if (form.small[2] * sq > room) break;
      room -= form.small[2] * sq + 8;
      shown.push({ a, name, c, form, s });
    }
    if (shown.length === 0) return null;
    return h_flex()
      .w(this.width)
      .px(6)
      .pt(2)
      .pb(4)
      .gap(8)
      .items_end()
      .bg(t.background)
      .border_1()
      .border_color(t.selection)
      .children(
        shown.map(({ a, name, c, form, s }) => {
          const mark = MARK[a.status] ?? MARK.idle;
          // One that needs you: its mark takes turns with how long it has
          // waited. One at work: how long it has worked stands in the place of
          // its mark.
          const time = !s ? "" : a.status === "blocked" ? agoOf(now - Number(s.at)) : a.status === "working" ? agoOf(workedOf(s, now)) : "";
          const frames = !time ? mark.frames : a.status === "working" ? [time] : [...mark.frames, ...mark.frames, time, time, time, time];
          const sign = div().h(12).whitespace_nowrap().text_size(10).font_bold().text_color(t[a.status] ?? t.muted);
          const mob = s && a.status === "working" ? MOBS[(Number(s.mob) || 0) % MOBS.length] : null;
          const label = [name, a.tab_name, [mark.word, time].filter(Boolean).join(" "), mob?.name].filter(Boolean).join(" · ");
          const pic = figure(c, form.small, sq);
          const moved =
            a.status === "working"
              ? div().relative().flex_none().child(pic).loop("top", BOB)
              : a.status === "blocked"
                ? div().relative().flex_none().child(pic).loop("left", SHAKE)
                : a.status === "idle"
                  ? pic.opacity(0.55)
                  : pic;
          // As wide as its creature: a mark wider than that hangs over both sides.
          return v_flex()
            .id(`toast-chroma-lane-${a.address}`)
            .flex_none()
            .w(form.small[2] * sq)
            .gap(3)
            .items_center()
            .cursor_pointer()
            .tooltip(label)
            .on_click(() => run("agent.focus", { terminal: a.address }))
            .child(frames.length > 1 ? sign.frames(frames, mark.ms) : sign.child(frames[0]))
            .child(moved);
        }),
      );
  }

  // The box of the menu, the party and the gear. A click closes it.
  panel(t, title, hint) {
    return v_flex()
      .id("toast-chroma-panel")
      .w(this.width)
      .p(10)
      .gap(8)
      .bg(t.background)
      .border_2()
      .border_color(t.accent)
      .cursor_pointer()
      .on_click((_e, cx) => {
        this.show(null);
        cx.notify();
      })
      .child(
        v_flex()
          .child(div().text_size(13).font_extrabold().text_color(t.accent).child(title))
          .child(div().text_size(10).text_color(t.muted).child(hint)),
      );
  }

  menu(t) {
    const row = (key, text) =>
      h_flex()
        .gap(8)
        .items_center()
        .child(div().flex_none().px(5).bg(t.accent).text_size(12).font_bold().text_color(t.background).child(key))
        .child(div().text_size(12).text_color(t.foreground).child(text));
    return this.panel(t, "CHROMA", "any other key closes").child(row("P", "party")).child(row("E", "gear"));
  }

  // Name, kind, level and bar of one agent of the roster.
  about(t, who) {
    const tone = who.color ?? t.accent;
    return v_flex()
      .flex_1()
      .gap(2)
      .overflow_hidden()
      .child(div().truncate().text_size(12).font_bold().text_color(tone).child(who.name))
      .child(div().truncate().text_size(10).text_color(t.muted).child(`${who.c.alias} · ${who.c.kind}`))
      .child(div().truncate().text_size(11).text_color(t.foreground).child(`LV ${who.rank.level} ${who.c.forms[who.rank.stage].title}`))
      .child(h_flex().w_full().child(this.bar(t, Math.floor(who.rank.part * SEGMENTS), tone)));
  }

  party(t, sq) {
    const list = roster().slice(0, PARTY_MAX);
    const wide = Math.max(0, ...list.map((who) => who.c.forms[who.rank.stage].box[2])) * sq;
    return this.panel(t, "PARTY", "E gear · any key closes")
      .when(list.length === 0, (el) => el.child(div().text_size(12).text_color(t.muted).child("No quest cleared yet.")))
      .children(
        list.map((who) =>
          h_flex()
            .gap(8)
            .items_center()
            .child(
              h_flex()
                .flex_none()
                .w(wide)
                .justify_center()
                .child(body(who.c, who.c.forms[who.rank.stage], sq, wornOf(who.name, who.rank))),
            )
            .child(this.about(t, who)),
        ),
      );
  }

  gear(t, sq) {
    const list = roster();
    const box = this.panel(t, "GEAR", "1 2 wear · ← → agent · P party");
    if (list.length === 0) return box.child(div().text_size(12).text_color(t.muted).child("No quest cleared yet."));
    const who = list[this.sel % list.length];
    const level = who.rank.level >= GEAR_LEVEL;
    const found = foundOf(who.name);
    const worn = wornOf(who.name, who.rank);
    const tone = who.color ?? t.accent;
    return box
      .child(
        h_flex()
          .gap(8)
          .items_center()
          .child(body(who.c, who.c.forms[who.rank.stage], sq, worn))
          .child(this.about(t, who)),
      )
      .children(
        who.c.items.map((item, i) => {
          const open = level && found.includes(item.id);
          return h_flex()
            .id(`toast-chroma-item-${i}`)
            .gap(8)
            .items_center()
            .opacity(open ? 1 : 0.45)
            .on_click((_e, cx) => {
              this.wear(who, i);
              cx.stop_propagation();
              cx.notify();
            })
            .child(div().flex_none().px(5).bg(open ? tone : t.selection).text_size(12).font_bold().text_color(t.background).child(String(i + 1)))
            .child(icon(item, 2 * sq))
            .child(div().flex_1().truncate().text_size(12).text_color(t.foreground).child(item.name))
            .child(
              div()
                .flex_none()
                .text_size(10)
                .font_bold()
                .text_color(worn === item.id ? tone : t.muted)
                .child(open ? (worn === item.id ? "WORN" : "") : level ? LABEL.missing : `LV ${GEAR_LEVEL}`),
            );
        }),
      )
      .children(
        who.c.skills.map((skill, i) =>
          h_flex()
            .gap(8)
            .opacity(who.rank.stage >= SKILL_FORMS[i] ? 1 : 0.45)
            .child(div().flex_none().w(40).text_size(10).text_color(t.muted).child(`LV ${firstLevel(SKILL_FORMS[i])}`))
            .child(div().flex_1().truncate().text_size(11).text_color(t.foreground).child(`✦ ${skill.name}`)),
        ),
      );
  }

  render() {
    if (this.isToast) return div();
    // The menu, the party and the gear take the cards' place while open.
    const cards = this.view ? [] : this.cards();
    const t = theme();
    // One square of the art is one px of the screen at any zoom.
    const sq = 1 / (Number(settings().zoom) || 1);
    const lane = this.showLane ? this.lane(t, sq) : null;
    if (!this.view && cards.length === 0 && !lane) return div();
    const board = v_flex()
      .id("toast-chroma")
      .gap(4)
      .track_focus(this.picker.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .when(this.view === "menu", (el) => el.child(this.menu(t)))
      .when(this.view === "party", (el) => el.child(this.party(t, sq)))
      .when(this.view === "gear", (el) => el.child(this.gear(t, sq)))
      .children(cards.map((n, i) => this.card(t, n, i, sq)))
      .when(Boolean(lane), (el) => el.child(lane));
    return this.mono ? board.font_family(this.mono) : board;
  }
}

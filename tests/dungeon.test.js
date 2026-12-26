// Run with: npm test, or node tests/dungeon.test.js
"use strict";
const D = require("../dungeon.js");
const { check, eq, done } = require("./check.js").suite();

let seed = 3;
const rand = (k) => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % k; };
const die = (text) => ({ c: "YPBK".indexOf(text[0]), v: +text[1] });
const dice = (text) => (text ? text.split(" ").map(die) : []);
const box = (c, n, more) => ({ c: "YPBA".indexOf(c), n, wide: n > 6, shield: false, hearts: 1, time: 0, stay: false, ...more });
const table = (d, boxes, save = "hearts") => ({ dice: typeof d === "string" ? dice(d) : d, boxes, save });

// ---- the rules, one at a time
const open = (d, boxes, save) => { const r = D.solve(table(d, boxes, save)); return [r.hearts, r.time]; };
eq("a die of its color that's high enough", open("Y4", [box("Y", 4)]), [0, 0]);
eq("not a lower one", open("Y3", [box("Y", 4)]), [1, 0]);
eq("not another color", open("P6", [box("Y", 4)]), [1, 0]);
eq("a black one is any color", open("K4", [box("B", 4)]), [0, 0]);
eq("two dice trade for the lower face", [open("P4 B5", [box("Y", 4)]), open("P4 B5", [box("Y", 5)])], [[0, 0], [1, 0]]);
eq("a small box takes only one", open("Y3 Y3", [box("Y", 5)]), [1, 0]);
eq("a wide one adds them up", open("Y3 Y3", [box("Y", 5, { wide: true })]), [0, 0]);
eq("with black and traded dice too", open("Y3 K2 P4 B4", [box("Y", 9)]), [0, 0]);
eq("any color", open("P5", [box("A", 5)]), [0, 0]);
eq("shields come first", open("P6", [box("Y", 6, { shield: true, hearts: 1 }), box("P", 1, { hearts: 3 })]), [4, 0]);
eq("even one that costs nothing", open("P6 Y6", [box("Y", 6, { shield: true, hearts: 0 }), box("P", 1, { hearts: 3 })]), [0, 0]);
const pair = [box("Y", 6, { hearts: 1, time: 0 }), box("Y", 6, { hearts: 0, time: 3 })];
eq("save hearts", open("Y6", pair, "hearts"), [0, 3]);
eq("save time", open("Y6", pair, "time"), [1, 0]);
eq("or both alike", open("Y6", pair, "both"), [1, 0]);
const plan = D.solve(table("P1 Y6 Y4", [box("Y", 3)]));
eq("it uses the lowest die that does, and says what's spare", [plan.puts, plan.spare], [[[[2]]], [0, 1]]);
eq("nothing to do", D.solve(table("", [])), { puts: [], hearts: 0, time: 0, cost: 0, spare: [] });

// ---- every plan follows the rules
function legal(t, r) {
  const used = new Set();
  for (const [i, put] of r.puts.entries()) {
    if (!put) continue;
    const b = t.boxes[i];
    let sum = 0;
    for (const part of put) {
      for (const k of part) { if (used.has(k) || !t.dice[k]) return "a die used twice"; used.add(k); }
      if (part.length === 1 && b.c !== D.ANY && t.dice[part[0]].c !== b.c && t.dice[part[0]].c !== D.BLACK) return "the wrong color";
      sum += Math.min(...part.map((k) => t.dice[k].v));
    }
    if (sum < b.n || (!b.wide && put.length > 1)) return "not enough";
    if (!b.shield && t.boxes.some((x, k) => x.shield && !r.puts[k])) return "a shield in the way";
  }
  return used.size + r.spare.length === t.dice.length ? "" : "a die missing";
}

// ---- against trying everything: each die in any box, or traded with any other first
function slow(t) {
  const h = t.save === "time" ? 1 : t.save === "both" ? 1 : 1000, w = t.save === "time" ? 1000 : 1;
  let best = Infinity;
  const place = (d, i, sums, full) => {
    if (i === d.length) {
      const done = t.boxes.map((b, k) => sums[k] >= b.n), shut = t.boxes.some((b, k) => b.shield && !done[k]);
      const cost = t.boxes.reduce((s, b, k) => s + (done[k] && (b.shield || !shut) ? 0 : b.hearts * h + b.time * w), 0);
      if (cost < best) best = cost;
      return;
    }
    place(d, i + 1, sums, full);
    t.boxes.forEach((b, k) => {
      if ((b.c !== D.ANY && d[i].c !== b.c && d[i].c !== D.BLACK) || (!b.wide && full[k])) return;
      sums[k] += d[i].v; full[k]++;
      place(d, i + 1, sums, full);
      sums[k] -= d[i].v; full[k]--;
    });
  };
  const seen = new Set();
  const trade = (d) => {
    const key = d.map((x) => x.c * 10 + x.v).sort().join();
    if (seen.has(key)) return;
    seen.add(key);
    place(d, 0, t.boxes.map(() => 0), t.boxes.map(() => 0));
    for (let a = 0; a < d.length; a++) for (let b = a + 1; b < d.length; b++) {
      trade([...d.filter((_, k) => k !== a && k !== b), { c: D.BLACK, v: Math.min(d[a].v, d[b].v) }]);
    }
  };
  trade(t.dice);
  return best;
}
const someBox = (big) => {
  const wide = rand(3) === 0, b = { c: rand(9) ? rand(3) : 3, n: wide ? 4 + rand(big) : 1 + rand(6), wide, shield: rand(4) === 0, hearts: rand(3), time: rand(3), stay: false };
  return b;
};
const someDie = () => ({ c: rand(7) ? rand(3) : 3, v: 1 + rand(6) });
const SAVES = ["hearts", "both", "time"];
let wrong = [], broken = [];
for (let i = 0; i < 1500; i++) {
  const t = { dice: Array.from({ length: 1 + rand(6) }, someDie), boxes: Array.from({ length: 1 + rand(4) }, () => someBox(8)), save: SAVES[i % 3] };
  const r = D.solve(t), best = slow(t), bad = legal(t, r);
  if (r.cost !== best) wrong.push([JSON.stringify(t), r.cost, best]);
  if (bad) broken.push([bad, JSON.stringify(t)]);
}
eq("1,500 small tables: never worse than trying everything", wrong.slice(0, 2), []);
eq("and always by the rules", broken.slice(0, 2), []);

// ---- big tables: quick, and still by the rules
let slowest = 0, helpTime = 0;
broken = [];
for (let i = 0; i < 60; i++) {
  const t = { dice: Array.from({ length: 10 + rand(5) }, someDie), boxes: Array.from({ length: 4 + rand(4) }, () => someBox(12)), save: SAVES[i % 3] };
  let at = performance.now();
  const r = D.solve(t), bad = legal(t, r);
  slowest = Math.max(slowest, performance.now() - at);
  if (bad) broken.push(bad);
  if (i < 25) { at = performance.now(); D.helps(t); helpTime = Math.max(helpTime, performance.now() - at); }
}
eq("60 big tables by the rules", broken, []);
check("each in under a second", slowest < 1000, slowest);
if (process.env.TIMES) console.log("slowest", slowest.toFixed(1), "ms; help", helpTime.toFixed(1), "ms");

// ---- what would help
const help = D.helps(table("Y3 P2", [box("Y", 4, { hearts: 2 })]));
eq("raise the yellow 3", { c: help[0].c, v: help[0].v, to: help[0].to, hearts: help[0].hearts }, { c: 0, v: 3, to: 4, hearts: 2 });
check("or gain a yellow 4", help.some((x) => x.c === 0 && x.v === 4 && !x.to));
eq("nothing to help with", D.helps(table("Y4", [box("Y", 4)])), []);

// ---- saves
eq("rubbish is an empty table", D.normalize({ dice: [null, { c: 9, v: 2 }, { c: 0, v: 7 }], boxes: "x", save: "gold" }), { dice: [], boxes: [], save: "hearts" });
eq("over 6 is always wide", D.normalize({ boxes: [{ c: 0, n: 9 }] }).boxes[0].wide, true);
eq("a table comes back as it was", D.normalize(JSON.parse(JSON.stringify(table("Y3 K6", [box("A", 9, { stay: true })])))), table("Y3 K6", [box("A", 9, { stay: true })]));

done();

/* One Deck Dungeon Helper: where to put the dice, shared by the page and the tests.
 *
 * A die is { c, v }: its color (0 yellow, 1 pink, 2 blue, 3 black) and its face.
 * A box is { c, n, wide, shield, hearts, time, stay }: its color (3 is any), the number to
 * reach, whether several dice can go in it, whether it has a shield, what it costs if it's
 * left open, and whether it's on the dungeon card, so it's there for every encounter.
 *
 * The rules it follows: a small box takes one die of its color showing at least its number,
 * and a wide one takes any number of them that add up to it. Black dice are any color. Any
 * two dice can be traded for a black one with the lower face. Until every shield is covered,
 * nothing else can be.
 */
(function (root) {
  "use strict";
  const BLACK = 3, ANY = 3;
  const COLORS = ["yellow", "pink", "blue", "black"];
  const MOST_DICE = 16, MOST_BOXES = 8, MOST_NUMBER = 30;
  // What each kind of cost counts for, by what you'd rather save.
  const SAVE = { hearts: [1000, 1], both: [1, 1], time: [1, 1000] };

  const int = (x, lo, hi, or) => (Number.isInteger(x) ? Math.min(hi, Math.max(lo, x)) : or);

  /** A saved table from an older or broken copy: keep what makes sense. */
  function normalize(saved) {
    const s = saved && typeof saved === "object" ? saved : {}, list = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === "object") : []);
    return {
      dice: list(s.dice).filter((d) => Number.isInteger(d.v) && d.v >= 1 && d.v <= 6 && COLORS[d.c]).slice(0, MOST_DICE).map(({ c, v }) => ({ c, v })),
      boxes: list(s.boxes).slice(0, MOST_BOXES).map((b) => {
        const n = int(b.n, 1, MOST_NUMBER, 1);
        return { c: int(b.c, 0, 3, 0), n, wide: b.wide === true || n > 6, shield: b.shield === true, hearts: int(b.hearts, 0, 9, 0), time: int(b.time, 0, 9, 0), stay: b.stay === true };
      }),
      save: SAVE[s.save] ? s.save : "hearts",
    };
  }

  /* ---------- covering a set of boxes ----------
     Dice are kept as how many there are of each color and face, 24 numbers in all. What goes
     in a box is a list of parts: one die ([slot]), or two traded for a black one ([slot, slot]). */

  const slot = (c, v) => c * 6 + v - 1, colorOf = (s) => (s / 6) | 0, faceOf = (s) => (s % 6) + 1;
  const worth = (part) => (part.length > 1 ? Math.min(faceOf(part[0]), faceOf(part[1])) : faceOf(part[0]));
  const fits = (s, box) => box.c === ANY || colorOf(s) === box.c || colorOf(s) === BLACK;

  /** Every sensible part for a box from what's left: the lowest dice that do for each face. A die
   *  that fits is never worth trading for the same box, so trades use only the others. */
  function parts(left, box, least) {
    const out = [];
    for (let s = 0; s < 24; s++) if (left[s] && faceOf(s) >= least && fits(s, box)) out.push([s]);
    for (let a = 0; a < 18; a++) {
      if (!left[a] || faceOf(a) < least || fits(a, box)) continue;
      for (let c = 0; c < 3; c++) {
        // The other die: of a color, the lowest that keeps this one's face.
        for (let v = faceOf(a); v < 7; v++) {
          const b = slot(c, v);
          if (left[b] < (a === b ? 2 : 1) || fits(b, box)) continue;
          if (v > faceOf(a) || b >= a) out.push([a, b]);
          // A wide box may need the higher ones too, once the lowest is used.
          if (!box.wide) break;
        }
      }
    }
    return out;
  }

  /** The most a wide box could reach with everything left. */
  function reach(left, box) {
    let sum = 0;
    const rest = [];
    for (let s = 0; s < 24; s++) for (let k = 0; k < left[s]; k++) if (fits(s, box)) sum += faceOf(s); else rest.push(faceOf(s));
    rest.sort((a, b) => b - a);
    for (let i = 1; i < rest.length; i += 2) sum += rest[i];
    return sum;
  }

  /** The fewest dice that cover all of `boxes`, as { used, puts } with a list of parts for each box, or null. */
  function cover(counts, boxes) {
    const order = boxes.map((_, i) => i).sort((a, b) => boxes[a].wide - boxes[b].wide || boxes[b].n - boxes[a].n);
    const memo = new Map();
    const total = (left) => left.reduce((a, b) => a + b, 0);
    const go = (at, left) => {
      if (at === order.length) return { used: 0, puts: null };
      if (total(left) < order.length - at) return null;
      const key = at + left.join("");
      if (memo.has(key)) return memo.get(key);
      const box = boxes[order[at]];
      let best = null;
      const tryIt = (list, now, dice) => {
        if (best && dice + order.length - at - 1 >= best.used) return;
        const rest = go(at + 1, now);
        if (rest && (!best || dice + rest.used < best.used)) best = { used: dice + rest.used, puts: { box: order[at], parts: list, next: rest.puts } };
      };
      const take = (left, part) => { const now = left.slice(); for (const s of part) now[s]--; return now; };
      if (!box.wide) {
        // Only the lowest die of each color that's enough: a higher one does more elsewhere.
        const seen = new Set();
        for (const part of parts(left, box, box.n).sort((a, b) => worth(a) - worth(b))) {
          const kind = part.map(colorOf).sort().join();
          if (seen.has(kind)) continue;
          seen.add(kind);
          tryIt([part], take(left, part), part.length);
        }
      } else if (reach(left, box) >= box.n) {
        const all = parts(left, box, 1).sort((a, b) => worth(b) - worth(a) || a.length - b.length);
        const last = at === order.length - 1;
        // Highest first, so a part is only added while it's needed.
        const add = (from, now, sum, list, dice) => {
          if (sum >= box.n) return tryIt(list, now, dice);
          if (best && dice + 1 + order.length - at - 1 >= best.used) return;
          for (let i = from; i < all.length; i++) {
            const part = all[i];
            if (part.length > 1 && part[0] === part[1] ? now[part[0]] < 2 : part.some((s) => !now[s])) continue;
            // Nothing after this is worth more, so stop when even the best dice can't get there.
            if (last && best && dice + Math.ceil((box.n - sum) / worth(part)) >= best.used) break;
            add(i, take(now, part), sum + worth(part), [...list, part], dice + part.length);
          }
        };
        add(0, left, 0, [], 0);
      }
      memo.set(key, best);
      return best;
    };
    return go(0, counts);
  }

  const count = (dice) => dice.reduce((n, d) => (n[slot(d.c, d.v)]++, n), Array(24).fill(0));

  /** The best way to place these dice: { puts, hearts, time, spare }. `puts` has, for each box, a
   *  list of parts holding places in `dice`, or null if it's left open. */
  function solve({ dice, boxes, save }) {
    const [h, t] = SAVE[save] || SAVE.hearts, counts = count(dice);
    const cost = (b) => b.hearts * h + b.time * t;
    // Covering a box that costs nothing gains nothing, unless its shield is in the way.
    const shields = boxes.reduce((m, b, i) => m | (b.shield ? 1 << i : 0), 0);
    const alone = boxes.map((b) => !!cover(counts, [b]));
    const sets = [];
    for (let m = 0; m < 1 << boxes.length; m++) {
      if ((m & ~shields) && (m & shields) !== shields) continue;
      if (boxes.some((b, i) => m >> i & 1 && !alone[i])) continue;
      sets.push({ m, open: boxes.reduce((s, b, i) => s + (m >> i & 1 ? 0 : cost(b)), 0), size: boxes.reduce((s, _, i) => s + (m >> i & 1), 0) });
    }
    sets.sort((a, b) => a.open - b.open || a.size - b.size);
    const failed = [];
    let best = null;
    for (const { m, open } of sets) {
      if (best && open > best.open) break;
      if (failed.some((f) => (m & f) === f)) continue;
      const at = boxes.map((_, i) => i).filter((i) => m >> i & 1), found = cover(counts, at.map((i) => boxes[i]));
      if (!found) { failed.push(m); continue; }
      if (!best || found.used < best.used) best = { open, used: found.used, found, at };
    }
    // Back from faces to the dice themselves.
    const free = dice.map((_, i) => i), puts = boxes.map(() => null);
    const pick = (s) => free.splice(free.findIndex((i) => slot(dice[i].c, dice[i].v) === s), 1)[0];
    for (let p = best.found.puts; p; p = p.next) puts[best.at[p.box]] = p.parts.map((part) => part.map(pick));
    const sum = (key) => boxes.reduce((n, b, i) => n + (puts[i] ? 0 : b[key]), 0);
    return { puts, hearts: sum("hearts"), time: sum("time"), cost: best.open, spare: free };
  }

  /** Single changes that would save something: the smallest raise of one die, and the lowest new
   *  die of each color. Each is { c, v, to?, hearts, time }, best first, with what it saves. */
  function helps(table) {
    const now = solve(table), out = [];
    if (!now.cost) return out;
    const look = (dice, what) => {
      const then = solve({ ...table, dice });
      if (then.cost < now.cost) out.push({ ...what, saves: now.cost - then.cost, hearts: now.hearts - then.hearts, time: now.time - then.time });
      return then.cost < now.cost;
    };
    const seen = new Set();
    table.dice.forEach((d, i) => {
      const key = slot(d.c, d.v);
      if (seen.has(key)) return;
      seen.add(key);
      for (let v = d.v + 1; v < Math.min(7, d.v + 3); v++) if (look(table.dice.map((x, k) => (k === i ? { c: d.c, v } : x)), { c: d.c, v: d.v, to: v })) break;
    });
    if (table.dice.length < MOST_DICE) {
      for (let c = 0; c < 4; c++) for (let v = 1; v < 7; v++) if (look([...table.dice, { c, v }], { c, v })) break;
    }
    // Of two dice of a color that can be raised to do the same, the nearer one is enough.
    const kept = out.filter((x) => !x.to || !out.some((y) => y.to === x.to && y.c === x.c && y.v > x.v && y.saves >= x.saves));
    // The most saved, then the smallest change.
    const size = (x) => (x.to ? x.to - x.v : x.v + 2);
    return kept.sort((a, b) => b.saves - a.saves || size(a) - size(b));
  }

  const api = { COLORS, BLACK, ANY, MOST_DICE, MOST_BOXES, MOST_NUMBER, normalize, solve, helps };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Dungeon = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

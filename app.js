/* One Deck Dungeon Helper: the page. Where the dice go is worked out in dungeon.js. */
(() => {
  "use strict";
  const D = window.Dungeon;
  const STORAGE_KEY = "one-deck-dungeon";
  const HISTORY_LIMIT = 200;
  const NAMES = ["Yellow", "Pink", "Blue", "Black"];
  const TOP_HELPS = 4;

  const $ = (id) => document.getElementById(id);
  const low = (c) => D.COLORS[c];
  const some = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

  const saved = Playset.store.read(STORAGE_KEY) || {};
  let table = D.normalize(saved.table);
  const history = Playset.store.history(HISTORY_LIMIT, saved.history, D.normalize);
  let color = 0;     // of the next die
  let die = -1;      // the die being changed
  let box = -1;      // the box being changed
  let plan = null;

  const ICONS = {
    heart: '<svg class="icon heart" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14S1.5 10 1.5 5.6A3.4 3.4 0 0 1 8 4.2a3.4 3.4 0 0 1 6.5 1.4C14.5 10 8 14 8 14z" /></svg>',
    time: '<svg class="icon time" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 2h9M3.5 14h9M4.5 2c0 4 3.5 4 3.5 6s-3.5 2-3.5 6M11.5 2c0 4-3.5 4-3.5 6s3.5 2 3.5 6" /></svg>',
    shield: '<svg class="icon shield" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l5.5 2v4c0 3.5-2.5 6-5.5 7-3-1-5.5-3.5-5.5-7v-4z" /></svg>',
  };

  /** Make a change that Undo can take back. */
  function change(next) {
    history.push(table);
    table = D.normalize(next);
    update();
  }
  const setBox = (more) => change({ ...table, boxes: table.boxes.map((b, i) => (i === box ? { ...b, ...more } : b)) });

  /* ---------- drawing ---------- */

  /** Fill a group of buttons, keeping the ones that are there, so the focus isn't lost. */
  function buttons(holder, list) {
    while (holder.children.length > list.length) holder.lastChild.remove();
    list.forEach(({ html, label, name, pressed, off }, i) => {
      const b = holder.children[i] || holder.appendChild(Object.assign(document.createElement("button"), { type: "button" }));
      b.className = name;
      b.dataset.i = i;
      if (b.innerHTML !== html) b.innerHTML = html;
      if (label) b.setAttribute("aria-label", label);
      if (pressed !== undefined) b.setAttribute("aria-pressed", String(pressed));
      b.disabled = !!off;
    });
  }
  const press = (holder, on) => holder.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(on(b, i))));
  const dieText = (d) => `${low(d.c)} ${d.v}`;
  const costText = (b) => [b.hearts && some(b.hearts, "heart"), b.time && `${b.time} time`].filter(Boolean).join(" and ");

  function boxHtml(b, put) {
    const dice = put && put.map((part) => `<span class="part${part.length > 1 ? " is-trade" : ""}">${part.map((i) => `<span class="die ${low(table.dice[i].c)}">${table.dice[i].v}</span>`).join("")}</span>`).join("");
    const costs = ICONS.heart.repeat(b.hearts) + ICONS.time.repeat(b.time);
    return `<span class="need ${b.c === D.ANY ? "any" : low(b.c)}${b.wide ? " is-wide" : ""}">${b.n}</span><span class="marks">${b.shield ? ICONS.shield : ""}${costs}</span><span class="put">${dice || "Left open"}</span>`;
  }
  function boxLabel(b, put) {
    const what = `${b.c === D.ANY ? "Any color" : NAMES[b.c]} ${b.n}${b.wide ? ", wide" : ""}${b.shield ? ", with a shield" : ""}${costText(b) ? `, costs ${costText(b)}` : ""}`;
    return `${what}: ${put ? put.map((part) => (part.length > 1 ? `${part.map((i) => dieText(table.dice[i])).join(" and ")} traded for a black ${Math.min(...part.map((i) => table.dice[i].v))}` : dieText(table.dice[part[0]]))).join(", ") : "left open"}`;
  }

  function drawStatus() {
    const say = (text, how) => { $("status").className = `ps-status ${how}`; $("status").textContent = text; };
    if (!table.boxes.length) return say("Add the boxes on the card", "is-quiet");
    if (!table.dice.length) return say("Now add your dice", "is-quiet");
    const lost = costText(plan);
    if (lost) say(`Best you can do: lose ${lost}`, "");
    else say(plan.puts.every(Boolean) ? "You can cover every box" : "You lose nothing", "is-done");
  }

  function drawBoxes() {
    buttons($("boxes"), table.boxes.map((b, i) => ({
      html: boxHtml(b, plan.puts[i]), label: boxLabel(b, plan.puts[i]), pressed: i === box,
      name: `box${plan.puts[i] ? " is-covered" : table.dice.length ? " is-open" : ""}`,
    })));
    $("add-box").disabled = table.boxes.length >= D.MOST_BOXES;
    $("editor").hidden = box < 0;
    $("intro").hidden = table.boxes.length > 0 || table.dice.length > 0;
    const b = table.boxes[box];
    if (!b) return;
    press($("box-color"), (_, i) => i === b.c);
    press($("box-wide"), (x) => !!x.dataset.wide === b.wide);
    const most = b.wide ? D.MOST_NUMBER : 6;
    if ($("box-n").length !== most) $("box-n").innerHTML = Array.from({ length: most }, (_, i) => `<option>${i + 1}</option>`).join("");
    $("box-n").value = b.n;
    $("editor").querySelectorAll("[data-key]").forEach((s) => {
      const n = b[s.dataset.key];
      s.querySelector("output").textContent = n;
      s.firstElementChild.disabled = n < 1;
      s.lastElementChild.disabled = n > 8;
    });
    $("box-shield").checked = b.shield;
    $("box-stay").checked = b.stay;
  }

  function drawDice() {
    press($("die-color"), (_, i) => i === color);
    $("pad").dataset.color = low(color);
    $("pad").querySelectorAll("button").forEach((b, i) => {
      b.disabled = table.dice.length >= D.MOST_DICE;
      b.setAttribute("aria-label", i < 6 ? `Add a ${low(color)} ${i + 1}` : `Roll a ${low(color)} die`);
    });
    buttons($("tray"), table.dice.map((d, i) => ({ html: String(d.v), label: dieText(d), name: `ps-plain die ${low(d.c)}`, pressed: i === die })));
    const d = table.dice[die];
    $("die-tools").querySelectorAll("button").forEach((b) => {
      b.disabled = !d || (b.dataset.do === "down" && d.v < 2) || (b.dataset.do === "up" && d.v > 5);
    });
    const spare = plan.spare.map((i) => dieText(table.dice[i]));
    $("spare").textContent = d ? `Changing the ${dieText(d)}.` : !table.dice.length ? "" : !table.boxes.length ? "Tap a die to change it." : spare.length ? `Spare: ${spare.join(", ")}.` : "No dice to spare.";
    press($("save"), (b) => b.dataset.save === table.save);
  }

  let helps = [];
  function drawHelps() {
    buttons($("helps"), helps.map((x) => ({
      name: "help",
      html: `<span>${x.to ? `Raise the ${dieText(x)} to a ${x.to}` : `Gain a ${low(x.c)} ${x.v}${x.v < 6 ? " or higher" : ""}`}</span><span class="saves">${saves(x)}</span>`,
    })));
    $("help-box").hidden = !helps.length;
  }
  function saves(x) {
    const part = (n, one) => (n > 0 ? `saves ${one(n)}` : n < 0 ? `costs ${one(-n)}` : "");
    return [part(x.hearts, (n) => some(n, "heart")), part(x.time, (n) => `${n} time`)].filter(Boolean).join(", ");
  }

  let asked = 0;
  function update() {
    if (box >= table.boxes.length) box = -1;
    if (die >= table.dice.length) die = -1;
    plan = D.solve(table);
    drawStatus(); drawBoxes(); drawDice();
    $("undo").disabled = !history.canUndo();
    $("next").disabled = !table.dice.length && table.boxes.every((b) => b.stay);
    Playset.store.write(STORAGE_KEY, { table, history: history.list }, { shrink: () => history.halve() }); // private mode: carry on
    // What would help takes a little longer, so the page shows the tap first.
    const mine = ++asked;
    setTimeout(() => {
      if (mine !== asked) return;
      helps = table.dice.length ? D.helps(table).slice(0, TOP_HELPS) : [];
      drawHelps();
    }, 60);
  }

  /* ---------- the boxes ---------- */

  const swatch = (name, text) => `<button type="button"><span class="swatch ${name}"></span>${text}</button>`;
  $("box-color").innerHTML = ["yellow", "pink", "blue"].map((n, i) => swatch(n, NAMES[i])).join("") + swatch("any", "Any");
  $("die-color").innerHTML = D.COLORS.map((n, i) => swatch(n, NAMES[i])).join("");
  $("pad").innerHTML = [1, 2, 3, 4, 5, 6].map((v) => `<button type="button" class="ps-plain face">${v}</button>`).join("") + '<button type="button" class="ps-plain face roll">Roll</button>';

  const at = (e) => { const b = e.target.closest("button"); return b ? [...b.parentElement.children].indexOf(b) : -1; };
  $("boxes").addEventListener("click", (e) => { const i = at(e); if (i >= 0) { box = i === box ? -1 : i; drawBoxes(); } });
  $("add-box").addEventListener("click", () => {
    const last = table.boxes[table.boxes.length - 1];
    box = table.boxes.length;
    change({ ...table, boxes: [...table.boxes, { c: last ? last.c : 0, n: 4, hearts: 1, time: 0, stay: !!last && last.stay }] });
    $("editor").scrollIntoView({ block: "nearest" });
  });
  $("box-color").addEventListener("click", (e) => { const i = at(e); if (i >= 0 && i !== table.boxes[box].c) setBox({ c: i }); });
  $("box-wide").addEventListener("click", (e) => {
    const b = e.target.closest("button"), wide = b && !!b.dataset.wide, now = table.boxes[box];
    if (b && wide !== now.wide) setBox({ wide, n: wide ? now.n : Math.min(6, now.n) });
  });
  $("box-n").addEventListener("change", (e) => setBox({ n: +e.target.value }));
  $("editor").addEventListener("click", (e) => {
    const b = e.target.closest("[data-by]");
    if (!b) return;
    const key = b.parentElement.dataset.key;
    setBox({ [key]: table.boxes[box][key] + +b.dataset.by });
    if (b.disabled) [...b.parentElement.querySelectorAll("button")].find((x) => !x.disabled).focus();
  });
  $("box-shield").addEventListener("change", (e) => setBox({ shield: e.target.checked }));
  $("box-stay").addEventListener("change", (e) => setBox({ stay: e.target.checked }));
  $("box-remove").addEventListener("click", () => {
    const gone = box;
    box = -1;
    change({ ...table, boxes: table.boxes.filter((_, i) => i !== gone) });
    $("add-box").focus({ preventScroll: true });
  });
  $("box-done").addEventListener("click", () => { box = -1; drawBoxes(); $("add-box").focus({ preventScroll: true }); });

  /* ---------- the dice ---------- */

  // The tray goes by color, with the highest first, so it's easy to check against the table.
  const sorted = (dice) => dice.slice().sort((a, b) => a.c - b.c || b.v - a.v);
  function setDice(dice, chosen) {
    const list = sorted(dice);
    die = chosen ? list.indexOf(chosen) : -1;
    change({ ...table, dice: list });
  }
  $("die-color").addEventListener("click", (e) => { const i = at(e); if (i >= 0) { color = i; drawDice(); } });
  $("pad").addEventListener("click", (e) => {
    const i = at(e);
    if (i >= 0) setDice([...table.dice, { c: color, v: i < 6 ? i + 1 : Playset.dice.roll() }]);
  });
  $("tray").addEventListener("click", (e) => { const i = at(e); if (i >= 0) { die = i === die ? -1 : i; drawDice(); } });
  $("die-tools").addEventListener("click", (e) => {
    const b = e.target.closest("button"), d = table.dice[die];
    if (!b || !d) return;
    const rest = table.dice.filter((x) => x !== d);
    if (b.dataset.do === "remove") {
      setDice(rest);
      ($("tray").firstElementChild || $("pad").firstElementChild).focus({ preventScroll: true });
      return;
    }
    const next = { c: d.c, v: { up: d.v + 1, down: d.v - 1 }[b.dataset.do] || Playset.dice.roll() };
    setDice([...rest, next], next);
    if (b.disabled) $("die-tools").querySelector("button:not(:disabled)").focus();
  });
  $("helps").addEventListener("click", (e) => {
    const x = helps[at(e)];
    if (!x) return;
    const dice = table.dice.slice();
    if (x.to) dice[dice.findIndex((d) => d.c === x.c && d.v === x.v)] = { c: x.c, v: x.to };
    else dice.push({ c: x.c, v: x.v });
    setDice(dice);
  });

  /* ---------- everything else ---------- */

  $("save").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && b.dataset.save !== table.save) change({ ...table, save: b.dataset.save }); });
  $("undo").addEventListener("click", () => {
    if (!history.canUndo()) return;
    table = D.normalize(history.undo());
    die = -1;
    update();
  });
  $("next").addEventListener("click", () => {
    box = die = -1;
    change({ ...table, dice: [], boxes: table.boxes.filter((b) => b.stay) });
    $("status").scrollIntoView({ block: "nearest" });
  });
  $("example").addEventListener("click", () => {
    box = die = -1;
    change({
      save: "hearts",
      boxes: [{ c: 0, n: 5, shield: true, hearts: 1 }, { c: 1, n: 9, wide: true, hearts: 2 }, { c: 2, n: 4, time: 2 }, { c: 0, n: 3, hearts: 1, stay: true }],
      dice: sorted([[0, 5], [0, 2], [0, 4], [1, 6], [1, 1], [1, 3], [2, 3], [2, 2]].map(([c, v]) => ({ c, v }))),
    });
  });

  update();
  window.DungeonApp = { get table() { return table; }, get plan() { return plan; }, get helps() { return helps; }, set: change };
})();

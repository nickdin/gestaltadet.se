// The catalogue graph (#844): the concept system as a live picture, drawn over the still one the page ships.
//
// The server hands the data in the data-graph attribute of the .graph-host element (page/graph.py says what is in it); this
// script draws it as SVG, hides the still picture beside it, and wires the wandering. It reads nothing but that element and the
// address the data names for another step: the server's own /catalogue/graph, or a file of a published folder (#907). Three parts,
// kept apart so a later ticket changes one:
//
//   1. reading the data    readGraph, fetchGraph (with readFrom), neighboursOf, viewBoxOf (with textWidth), settle and settled (#1793: pull and push), and the filters (#845): readSettings, writeSettings,
//                          settingsOf, applyFilters, matchesFor
//   2. drawing             drawGraph (with drawKey, drawSteps, svgElement), fitView
//   3. events              showTerms (#1792: a term is drawn at MIN_NAME on screen or more, or on a lit-up concept), lightUp, lightUpConcept, lightUpMatches, clearLight, wireNode, wireLine, wireZoomAndPan (the wheel, the mouse or one finger,
//                          two fingers: #919, with zoomAbout, panBy, pinchOf), wireSteps,
//                          wireDrag (#846), wireControls, build, start
//
// Without script the page shows the still picture; nothing the page shows depends on this file.
(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const RADIUS = 9; // the radius of a circle for a concept with no relations; a circle with more relations is larger (radiusOf, #1795)
  const MAX_RADIUS_TIMES = 3; // the largest circle is at most this many times as wide as the smallest
  const LABEL_STEP = 14; // the distance between a circle's lines of text
  const LABEL_GAP = 6; // the space between a circle and the text beside it
  const FIT_MARGIN = 34; // the room around the settled circles and their text: a circle's halo and a little air
  // A name is drawn at NAME_SIZE (graph.css) times the scale the view box gives, and shown only at MIN_NAME on screen or more (showTerms, #1792).
  // CHAR_WIDTH is a name's width per letter at NAME_SIZE (7 to 8.5 pixels in the fonts measured, so TEXT_PAD makes up the short ones).
  const NAME_SIZE = 13;
  const MIN_NAME = 11;
  const CHAR_WIDTH = 7.2;
  const TEXT_PAD = 12; // what a name's width gains beyond its letters, so a short name of wide letters is not clipped
  const DRAG_THRESHOLD = 4; // how far the pointer goes, in screen pixels, before a press on a circle is a drag and not a click
  // The page's own words in the store's language, from the host's data-words attribute (page/graph.py: SCRIPT_WORDS); the script
  // holds no word of its own. Set by start() before anything is drawn.
  let WORDS = {};
  const stepWords = () => [[1, WORDS.step1], [2, WORDS.step2], [3, WORDS.step3], ["all", WORDS.stepAll]];

  // ---- 1. Reading the data ------------------------------------------------------------------------------------------------

  /** The data the server put in `host`. */
  function readGraph(host) {
    return JSON.parse(host.dataset.graph);
  }

  /** The data for another step, from the address `source` names; rejects with a sentence when the server refuses. */
  async function fetchGraph(source, step) {
    const response = await fetch(`${source}&steps=${encodeURIComponent(step)}`, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`the server answered ${response.status}`);
    return readFrom(await response.json(), response.url);
  }

  /** `data` with its addresses (each circle's link, and `source`) read from `base`, the address it came from, as a page's links are
   *  read from the page: `serve` writes them from the root, so they lead where they did, and a published folder (#907) writes them
   *  relative to the data's own file, which is not where the page stands. */
  function readFrom(data, base) {
    const at = (address) => new URL(address, base).href;
    return { ...data, source: data.source === null ? null : at(data.source), nodes: data.nodes.map((node) => ({ ...node, href: at(node.href) })) };
  }

  /** The ids of the concepts a line joins to `id`, and the ids of the lines at it. */
  function neighboursOf(data, id) {
    const concepts = new Set();
    const lines = new Set();
    data.lines.forEach((line, number) => {
      if (line.from === id) { concepts.add(line.to); lines.add(number); }
      if (line.to === id) { concepts.add(line.from); lines.add(number); }
    });
    return { concepts, lines };
  }

  /** A circle's radius (#1795): its area grows with the number of concept relations the concept takes part in (`relations` in the data), so the radius grows as the square
   *  root of one more than the count; a concept with none keeps RADIUS, and no circle is wider than MAX_RADIUS_TIMES times that. A count the data does not give, or that is no
   *  whole number of zero or more, is none here, and `reportUnusableCounts` names the concept when the graph is drawn (#2031). */
  const hasCount = (node) => Number.isInteger(node.relations) && node.relations >= 0;

  function radiusOf(node) {
    const relations = hasCount(node) ? node.relations : 0;
    return Math.round(RADIUS * Math.min(MAX_RADIUS_TIMES, Math.sqrt(1 + relations)) * 100) / 100;
  }

  /** Says on the console, once for each node of `data` that has no usable `relations` count, which concept it is: its circle is drawn the smallest, which the picture alone would not tell (#2031). */
  function reportUnusableCounts(data) {
    for (const node of data.nodes) {
      if (!hasCount(node)) console.error(`graph: concept ${node.id} has no usable relations count (a whole number of 0 or more), so its circle is drawn the smallest`);
    }
  }

  /** How wide a concept's text beside its circle is, estimated from its longest line (the script cannot measure text before it is drawn). */
  const textWidth = (node) => Math.max(...node.lines.map((line) => line.length * CHAR_WIDTH + TEXT_PAD));

  /** What a concept related to itself needs of the view above and beside its circle (#2029): its loop rises 2.825 times the circle's radius above the centre and is 1.2 times
   *  as wide each way, and the words of a loop (drawn at 3 radii and 4 units above the centre, one text line high) are as wide as `textWidth` estimates, centred on the circle. */
  function loopRoom(node, data) {
    const words = data.lines.filter((line) => line.from === node.id && line.to === node.id).map((line) => line.label.length * CHAR_WIDTH + TEXT_PAD);
    if (words.length === 0) return null;
    const radius = radiusOf(node);
    const half = Math.max(1.2 * radius, Math.max(...words) / 2);
    return { top: node.y - 3 * radius - 4 - LABEL_STEP, left: node.x - half, right: node.x + half };
  }

  /** The viewBox that holds every circle and the text beside it, with a little air around (the settle's Fit, #1793): the text's width is estimated,
   *  not given the room of a layout column, so a neighbourhood on a phone is drawn as large as its names allow (#1047). */
  function viewBoxOf(data) {
    if (data.nodes.length === 0) return { x: 0, y: 0, width: 200, height: 100 };
    const loops = data.nodes.map((node) => loopRoom(node, data)).filter((room) => room !== null);
    const x = Math.min(Math.min(...data.nodes.map((node) => node.x)) - FIT_MARGIN, ...loops.map((room) => room.left));
    const y = Math.min(Math.min(...data.nodes.map((node) => node.y)) - FIT_MARGIN, ...loops.map((room) => room.top));
    const right = Math.max(Math.max(...data.nodes.map((node) => node.x + radiusOf(node) + LABEL_GAP + textWidth(node))) + FIT_MARGIN, ...loops.map((room) => room.right));
    return { x, y, width: right - x, height: Math.max(...data.nodes.map((node) => node.y)) + FIT_MARGIN + LABEL_STEP - y };
  }

  // ---- 1a. The settle (#1793, ADR 0030) ------------------------------------------------------------------------------------
  //
  // Every graph lays its circles out by pull and push, worked out here by hand (no library, nothing fetched): every pair of the circles a shown line joins
  // pushes apart (a circle no line joins takes no part in the push and stands on the ring); each shown concept relation pulls its two ends together, a generic, partitive or hierarchical one more tightly than an associative one;
  // a weak pull holds the whole near the middle; a circle with no shown line is held in a ring at the edge. Nothing pulls by perspective (colour only).
  // It starts from the server's `x` and `y` (scaled to the size the pull and push work at), draws on no randomness, and runs SETTLE_ROUNDS rounds
  // before the graph is first drawn, so the same data gives the same picture on every visit and nothing moves on arrival.

  const SETTLE_ROUNDS = 240;
  const PUSH = 70; // the distance at which two circles that no line joins stop pushing each other apart much; the push is PUSH² / distance
  const PULL = { generic: 38, partitive: 38, hierarchical: 38, associative: 110 }; // the length a line wants: the pull is distance² / length, so a shorter length pulls harder
  const MIDDLE_PULL = 0.004; // the weak pull of every circle towards the middle
  const RING_AIR = 50; // how far outside the farthest circle that has a line the ring stands
  const NEW_START = 30; // how far from its placed neighbour a newly shown circle starts (#1794)
  const RING_STEP = 30; // the room each circle on the ring asks of the ring's length

  /** Where the circles of `data` are after the settle, as a map from a concept's id to `{x, y}`. `held` maps an id to the place a circle was dropped at: it
   *  stays there and the others settle around it. */
  function settle(data, held) {
    const nodes = data.nodes;
    const places = new Map();
    if (nodes.length === 0) return places;
    const finite = (value) => (Number.isFinite(value) ? value : 0);
    // The server's places, scaled so the starting picture is as wide as the push wants it for this many circles: the layout engine's columns are far wider.
    const xs = nodes.map((node) => finite(node.x));
    const ys = nodes.map((node) => finite(node.y));
    const middleX = (Math.min(...xs) + Math.max(...xs)) / 2;
    const middleY = (Math.min(...ys) + Math.max(...ys)) / 2;
    const reach = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1);
    const scale = Math.min(1, (PUSH * 1.6 * Math.sqrt(nodes.length)) / reach);
    const joined = new Set();
    for (const line of data.lines) { joined.add(line.from); joined.add(line.to); }
    // Circles no line joins wait for the ring; the others are simulated, the dropped ones among them held.
    const moving = [];
    nodes.forEach((node, index) => {
      const at = { id: node.id, x: (xs[index] - middleX) * scale, y: (ys[index] - middleY) * scale, held: held.has(node.id), ring: !joined.has(node.id) };
      if (at.held) { at.x = held.get(node.id).x; at.y = held.get(node.id).y; }
      places.set(node.id, at);
      if (!at.ring || at.held) moving.push(at); // a held circle no line joins still pushes the new ones away
    });
    // A graph redrawn with circles held (#1794): a circle newly shown starts beside a neighbour already placed, or at the ring's edge when no line joins it to one; the first draw (nothing held) starts from the server's places as #1793 made it.
    if (held.size > 0) startBesideNeighbours(data, places);
    // Two circles at one place would push along no direction: a fixed small offset by order parts them.
    moving.forEach((at, number) => { if (!at.held) { at.x += ((number * 7) % 5 - 2) * 0.01; at.y += ((number * 3) % 5 - 2) * 0.01; } });
    const links = data.lines.filter((line) => line.from !== line.to).map((line) => ({ a: places.get(line.from), b: places.get(line.to), length: PULL[line.kind] || PULL.associative }));
    simulate(moving, links, SETTLE_ROUNDS, (round) => PUSH * 0.6 * (1 - round / SETTLE_ROUNDS));
    // The ring: the circles no line joins, in the order of the angle the server's places gave them, evenly round the middle, outside every circle that has a line.
    const ring = [...places.values()].filter((at) => at.ring && !at.held);
    if (ring.length > 0) {
      const farthest = Math.max(0, ...moving.map((at) => Math.sqrt(at.x * at.x + at.y * at.y)));
      const radius = Math.max(farthest + RING_AIR, (ring.length * RING_STEP) / (2 * Math.PI));
      const angleOf = (at) => Math.atan2(at.y, at.x);
      ring.sort((a, b) => angleOf(a) - angleOf(b) || (a.id < b.id ? -1 : 1));
      ring.forEach((at, number) => {
        const angle = (2 * Math.PI * number) / ring.length;
        at.x = radius * Math.cos(angle);
        at.y = radius * Math.sin(angle);
      });
    }
    return places;
  }

  /** Runs `rounds` rounds of pull and push over `moving` (circles with `x`, `y`, `held`) and `links` (pairs of circles with the length the line wants); a round moves a free circle at most `heatAt(round)`.
   *  A held circle pushes the others and is never moved. Shared by the first settle and by a drag (#1796). */
  function simulate(moving, links, rounds, heatAt) {
    for (let round = 0; round < rounds; round++) {
      const cap = heatAt(round);
      for (const at of moving) { at.dx = 0; at.dy = 0; }
      for (let i = 0; i < moving.length; i++) {
        for (let j = i + 1; j < moving.length; j++) {
          const a = moving[i];
          const b = moving[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          const distance = Math.sqrt(dx * dx + dy * dy) || 0.01;
          const push = (PUSH * PUSH) / distance / distance;
          dx *= push; dy *= push;
          a.dx += dx; a.dy += dy; b.dx -= dx; b.dy -= dy;
        }
      }
      for (const link of links) {
        const dx = link.b.x - link.a.x;
        const dy = link.b.y - link.a.y;
        const distance = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const pull = distance / link.length;
        link.a.dx += dx * pull; link.a.dy += dy * pull; link.b.dx -= dx * pull; link.b.dy -= dy * pull;
      }
      for (const at of moving) {
        at.dx -= at.x * MIDDLE_PULL * PUSH; at.dy -= at.y * MIDDLE_PULL * PUSH;
        if (at.held) continue;
        const size = Math.sqrt(at.dx * at.dx + at.dy * at.dy) || 1;
        const step = Math.min(size, cap);
        at.x += (at.dx / size) * step;
        at.y += (at.dy / size) * step;
      }
    }
  }

  const DRAG_ROUNDS = 12; // the rounds the settle runs for each move of a dragged circle (#1796)
  const DRAG_HEAT = PUSH * 0.15; // how far a free circle goes in one such round at most
  const DROP_ROUNDS = 60; // the rounds that let the picture come to rest after the dragged circle is let go

  /** The settle run again from where the circles stand now, while circle `id` is held at its place and every circle a line joins and an earlier drop has not fixed is free (#1796).
   *  Returns the new place of each circle that moved, by id. A circle no line joins stays where it is; a circle dropped earlier is fixed and only pushes. */
  function relax(view, id, rounds, heatAt) {
    const data = view.data;
    const joined = new Set();
    for (const line of data.lines) { joined.add(line.from); joined.add(line.to); }
    const places = new Map(data.nodes.map((node) => [node.id, { id: node.id, x: node.x, y: node.y, held: node.id === id || view.host.moved.has(node.id) }]));
    const moving = data.nodes.filter((node) => joined.has(node.id)).map((node) => places.get(node.id));
    const links = data.lines.filter((line) => line.from !== line.to).map((line) => ({ a: places.get(line.from), b: places.get(line.to), length: PULL[line.kind] || PULL.associative }));
    simulate(moving, links, rounds, heatAt);
    const round = (value) => Math.round(value * 1000) / 1000;
    const displaced = new Map();
    for (const at of moving) if (!at.held) displaced.set(at.id, { x: round(at.x), y: round(at.y) });
    return displaced;
  }

  /** Moves each circle of `places` that is not held to where it starts when others are held (#1794): beside a placed neighbour (a held one, or a newly shown one that found its place from one),
   *  on a fixed turn round that neighbour for each circle already started there; a circle no line joins to a placed one starts at the ring's edge, in the direction of the server's place. */
  function startBesideNeighbours(data, places) {
    const placed = new Set([...places.values()].filter((at) => at.held).map((at) => at.id));
    const turns = new Map();
    let changed = true;
    while (changed) {
      changed = false;
      for (const line of data.lines) {
        for (const [from, to] of [[line.from, line.to], [line.to, line.from]]) {
          if (from === to || !placed.has(from) || placed.has(to)) continue;
          const near = places.get(from);
          const turn = turns.get(from) || 0;
          turns.set(from, turn + 1);
          const angle = turn * 2.399963; // the golden angle: successive circles round one neighbour never share a direction
          const at = places.get(to);
          at.x = near.x + NEW_START * Math.cos(angle);
          at.y = near.y + NEW_START * Math.sin(angle);
          placed.add(to);
          changed = true;
        }
      }
    }
    const reach = Math.max(0, ...[...places.values()].filter((at) => placed.has(at.id)).map((at) => Math.sqrt(at.x * at.x + at.y * at.y)));
    for (const at of places.values()) {
      if (placed.has(at.id)) continue;
      const angle = Math.atan2(at.y, at.x);
      at.x = (reach + RING_AIR) * Math.cos(angle);
      at.y = (reach + RING_AIR) * Math.sin(angle);
    }
  }

  /** `data` with its circles at the places the settle gives them, on private copies of the nodes; `held` maps a concept id to the place its circle was dropped at. */
  function settled(data, held) {
    const places = settle(data, held);
    const round = (value) => Math.round(value * 1000) / 1000;
    const at = (node) => (held.has(node.id) ? held.get(node.id) : { x: round(places.get(node.id).x), y: round(places.get(node.id).y) }); // a dropped circle stays exactly where it was dropped
    return { ...data, nodes: data.nodes.map((node) => ({ ...node, ...at(node) })) };
  }

  // ---- 1b. The filters (#845) ---------------------------------------------------------------------------------------------
  //
  // The page ships a hidden form (page/graph_filters.py) and the data already says what each filter reads: a node's `type` and
  // `perspective`, a line's `kind`. The settings live in the address as types=1, hide-kinds=a,b, hide-perspectives=C-1,C-2, find=text.

  const SETTING_PARAMS = ["types", "hide-kinds", "hide-perspectives", "find"];
  const NO_SETTINGS = { types: false, hideKinds: new Set(), hidePerspectives: new Set(), find: "" };

  const listed = (text) => new Set((text || "").split(",").filter((item) => item !== ""));

  /** The settings the address `url` carries; a missing parameter is the setting's default. */
  function readSettings(url) {
    const query = url.searchParams;
    return {
      types: query.get("types") === "1",
      hideKinds: listed(query.get("hide-kinds")),
      hidePerspectives: listed(query.get("hide-perspectives")),
      find: query.get("find") || "",
    };
  }

  /** Puts `settings` in the address, beside whatever else it carries; a setting at its default is left out. */
  function writeSettings(settings) {
    const address = new URL(location.href);
    for (const name of SETTING_PARAMS) address.searchParams.delete(name);
    if (settings.types) address.searchParams.set("types", "1");
    if (settings.hideKinds.size > 0) address.searchParams.set("hide-kinds", [...settings.hideKinds].join(","));
    if (settings.hidePerspectives.size > 0) address.searchParams.set("hide-perspectives", [...settings.hidePerspectives].join(","));
    if (settings.find !== "") address.searchParams.set("find", settings.find);
    history.replaceState(null, "", address);
  }

  /** The settings the form's controls show. */
  function settingsOf(form) {
    const unticked = (name) => new Set([...form.querySelectorAll(`input[name="${name}"]`)].filter((box) => !box.checked).map((box) => box.value));
    return {
      types: form.elements.types.checked,
      hideKinds: unticked("kind"),
      hidePerspectives: unticked("perspective"),
      find: form.elements.find.value,
    };
  }

  /** Shows `settings` in the form's controls. */
  function showSettings(form, settings) {
    form.elements.types.checked = settings.types;
    for (const box of form.querySelectorAll('input[name="kind"]')) box.checked = !settings.hideKinds.has(box.value);
    for (const box of form.querySelectorAll('input[name="perspective"]')) box.checked = !settings.hidePerspectives.has(box.value);
    form.elements.find.value = settings.find;
  }

  /** `data` without what the settings hide: plain concepts under Only types, a perspective's types, a kind's lines, and with a hidden
   *  concept its lines. The search hides nothing; it lights up (matchesFor). */
  function applyFilters(data, settings) {
    const nodes = data.nodes.filter((node) =>
      !(settings.types && !node.type) && !(node.type && node.perspective !== null && settings.hidePerspectives.has(node.perspective)));
    const shown = new Set(nodes.map((node) => node.id));
    const lines = data.lines.filter((line) => !settings.hideKinds.has(line.kind) && shown.has(line.from) && shown.has(line.to));
    return { ...data, nodes, lines };
  }

  /** The concepts of `data` whose term contains `text` (any case), and the lines between two of them. */
  function matchesFor(data, text) {
    const wanted = text.trim().toLowerCase();
    const concepts = new Set(data.nodes.filter((node) => node.lines[0].toLowerCase().includes(wanted)).map((node) => node.id));
    const lines = new Set();
    data.lines.forEach((line, number) => { if (concepts.has(line.from) && concepts.has(line.to)) lines.add(number); });
    return { concepts, lines };
  }

  // ---- 2. Drawing ---------------------------------------------------------------------------------------------------------

  function svgElement(name, attributes = {}, children = []) {
    const element = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    for (const child of children) element.append(child);
    return element;
  }

  function htmlElement(name, attributes = {}, children = []) {
    const element = document.createElement(name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    for (const child of children) element.append(child);
    return element;
  }

  function arrowMarker() {
    return svgElement("defs", {}, [
      svgElement("marker", { id: "graph-arrow", viewBox: "0 0 10 10", refX: "10", refY: "5", markerWidth: "9", markerHeight: "9", orient: "auto-start-reverse" }, [
        svgElement("path", { d: "M0,0 L10,5 L0,10 z", class: "arrowhead" }),
      ]),
    ]);
  }

  /** One concept relation: a line between two circles' edges (a loop for a concept related to itself), its kind's style, a wider
   *  invisible line to hover, and the words it carries, shown on hover or when an end is lit. */
  function drawLine(line, number, byId) {
    const from = byId.get(line.from);
    const to = byId.get(line.to);
    const group = svgElement("g", { class: `line kind-${line.kind}`, "data-line": number });
    let shape;
    let middle;
    if (line.from === line.to) {
      const r = radiusOf(from);
      const d = `M${from.x - r * 0.6},${from.y - r * 0.8} C${from.x - r * 3},${from.y - r * 3.5} ${from.x + r * 3},${from.y - r * 3.5} ${from.x + r * 0.6},${from.y - r * 0.8}`;
      shape = [svgElement("path", { d, class: "stroke" }), svgElement("path", { d, class: "hit" })];
      middle = { x: from.x, y: from.y - r * 3 };
    } else {
      const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      const ux = (to.x - from.x) / length;
      const uy = (to.y - from.y) / length;
      const ends = { x1: from.x + ux * radiusOf(from), y1: from.y + uy * radiusOf(from), x2: to.x - ux * (radiusOf(to) + 1), y2: to.y - uy * (radiusOf(to) + 1) };
      const stroke = svgElement("line", { ...ends, class: "stroke" });
      if (line.kind !== "associative") stroke.setAttribute("marker-end", "url(#graph-arrow)");
      shape = [stroke, svgElement("line", { ...ends, class: "hit" })];
      middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    }
    const words = svgElement("text", { class: "line-words", x: middle.x, y: middle.y - 4, "text-anchor": "middle" });
    words.textContent = line.label;
    group.append(...shape, words);
    return group;
  }

  /** One concept: a circle in its colour (a type's with a heavy ring) and its lines of text beside it, to its right, all one link to its page. */
  function drawNode(node, centre) {
    const radius = radiusOf(node);
    const circle = svgElement("circle", { cx: node.x, cy: node.y, r: radius, fill: node.fill, class: "circle" });
    const labelX = node.x + radius + LABEL_GAP;
    const text = svgElement("text", { x: labelX, y: node.y, "text-anchor": "start", "dominant-baseline": "central" });
    node.lines.forEach((line, number) => {
      const part = svgElement("tspan", { x: labelX, dy: number === 0 ? 0 : LABEL_STEP, class: number === 0 ? "term" : "type-word" });
      part.textContent = line;
      text.append(part);
    });
    const classes = ["node", node.type ? "is-type" : "is-concept"];
    if (node.id === centre) classes.push("is-centre");
    const title = svgElement("title");
    title.textContent = node.lines.join(" — ");
    const link = svgElement("a", { href: node.href, class: classes.join(" "), "data-id": node.id, tabindex: "0", role: "link", "aria-label": node.lines.join(", ") }, [title]);
    if (node.id === centre) link.append(svgElement("circle", { cx: node.x, cy: node.y, r: radius + 6, class: "halo" }));
    link.append(circle, text);
    return link;
  }

  /** The legend: the colours and the kinds of line the catalogue holds, each drawn as it is on the graph. */
  function drawKey(key) {
    const items = key.colours.map((entry) => {
      const swatch = htmlElement("span", { class: entry.type ? "swatch is-type" : "swatch", style: `background:${entry.fill}` });
      return htmlElement("li", {}, [swatch, document.createTextNode(` ${entry.text}`)]);
    });
    for (const kind of key.kinds) {
      const sample = svgElement("svg", { width: "36", height: "10", viewBox: "0 0 36 10", class: "line-sample", "aria-hidden": "true" }, [
        svgElement("g", { class: `line kind-${kind}` }, [svgElement("line", { x1: "1", y1: "5", x2: "35", y2: "5", class: "stroke" })]),
      ]);
      items.push(htmlElement("li", {}, [sample, document.createTextNode(` ${WORDS["kind_" + kind]}`)]));
    }
    items.push(htmlElement("li", { class: "size-note" }, [document.createTextNode(WORDS.largerMoreRelations)])); // #1795: what a circle's size says
    return htmlElement("ul", { class: "graph-key", "aria-label": WORDS.legend }, items);
  }

  /** The four buttons that choose how many steps out of the centre are shown. */
  function drawSteps(step) {
    const buttons = stepWords().map(([value, words]) =>
      htmlElement("button", { type: "button", "data-step": value, "aria-pressed": String(value === step) }, [document.createTextNode(words)]));
    return htmlElement("div", { class: "graph-steps", role: "group", "aria-label": WORDS.stepsLabel }, buttons);
  }

  /** The graph for `data`: its tools (the step buttons when there is a centre, and Fit), the SVG and the legend. Returns the pieces. */
  function drawGraph(data) {
    reportUnusableCounts(data);
    const byId = new Map(data.nodes.map((node) => [node.id, node]));
    const lines = svgElement("g", { class: "lines" }, data.lines.map((line, number) => drawLine(line, number, byId)));
    const nodes = svgElement("g", { class: "nodes" }, data.nodes.map((node) => drawNode(node, data.centre)));
    const backdrop = svgElement("rect", { class: "backdrop", x: -1e6, y: -1e6, width: 2e6, height: 2e6 });
    const svg = svgElement("svg", { class: "graph-svg", role: "group", "aria-label": WORDS.graphLabel, preserveAspectRatio: "xMidYMid meet" }, [
      arrowMarker(), backdrop, lines, nodes,
    ]);
    fitView(svg, data);
    const fit = htmlElement("button", { type: "button", class: "graph-fit" }, [document.createTextNode(WORDS.fit)]);
    const tools = htmlElement("div", { class: "graph-tools" }, [...(data.centre === null ? [] : [drawSteps(data.step)]), fit]);
    const message = htmlElement("p", { class: "graph-message", role: "alert", hidden: "" });
    const wrapper = htmlElement("div", { class: "graph" }, [tools, message, svg, drawKey(data.key)]);
    return { wrapper, svg, fit, message };
  }

  function fitView(svg, data) {
    const box = viewBoxOf(data);
    svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.width} ${box.height}`);
    svg.fitted = box;
  }

  // ---- 3. Events ----------------------------------------------------------------------------------------------------------

  /** Draws a circle's term (and the word under it) only while it is MIN_NAME or more on the screen and the circle's centre lies inside the graph's box
   *  (#2006), or the concept is lit up (#1792), and makes the choice again at every call: after a draw, Fit, a zoom, a pan, each change of light and each
   *  change of the box's size (a turned screen or a resized window, #2001: `watchBox`, which build starts once the graph is on the page). A hidden text is
   *  `visibility: hidden` (graph.css), so it keeps its place and the link keeps its aria-label and title: a screen reader and Tab still name every circle.
   *  The size is NAME_SIZE (graph.css) times the scale the view gives the graph, as in nameSizeIn. */
  function showTerms(svg) {
    const matrix = svg.getScreenCTM();
    if (matrix === null) return; // not on the page yet or not displayed: watchBox calls this again once the box has a size
    const readable = NAME_SIZE * matrix.a >= MIN_NAME;
    const box = svg.getBoundingClientRect();
    const nodes = [...svg.querySelectorAll(".node")];
    // Read every circle's place first, then write the classes, so the browser lays the page out once.
    const inView = nodes.map((node) => {
      const at = node.querySelector("circle.circle").getBoundingClientRect();
      const x = (at.left + at.right) / 2;
      const y = (at.top + at.bottom) / 2;
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
    nodes.forEach((node, index) => {
      const drawn = (readable && inView[index]) || node.classList.contains("lit");
      node.querySelector("text").classList.toggle("term-hidden", !drawn);
    });
  }

  /** Makes the choice of terms again whenever the graph's box changes size (#2001): the box follows the window, so turning the screen changes the scale
   *  with no zoom, pan or light. Also the first choice, once the page shows the graph, since a box not displayed has no size. */
  function watchBox(svg) {
    if (typeof ResizeObserver === "undefined") return; // a browser without it still makes the choice on every other change
    new ResizeObserver(() => showTerms(svg)).observe(svg);
  }

  /** Lights up the concepts in `concepts` and the lines numbered in `lines`, and dims the rest. */
  function lightUp(view, concepts, lines) {
    view.wrapper.classList.add("is-lit");
    for (const node of view.svg.querySelectorAll(".node")) node.classList.toggle("lit", concepts.has(node.dataset.id));
    for (const line of view.svg.querySelectorAll(".line")) line.classList.toggle("lit", lines.has(Number(line.dataset.line)));
    showTerms(view.svg);
  }

  /** Lights up the concept `id`, its lines and its neighbours. */
  function lightUpConcept(view, id) {
    const near = neighboursOf(view.data, id);
    lightUp(view, new Set([id, ...near.concepts]), near.lines);
  }

  /** Lights up the concepts whose term contains the search text, as hovering lights one up; nothing is lit while the text is empty. */
  function lightUpMatches(view) {
    const text = view.host.settings.find;
    if (text.trim() === "") return;
    const found = matchesFor(view.data, text);
    lightUp(view, found.concepts, found.lines);
  }

  /** Puts the light out, back to the search's when there is one. */
  function clearLight(view) {
    view.wrapper.classList.remove("is-lit");
    for (const part of view.svg.querySelectorAll(".lit")) part.classList.remove("lit");
    lightUpMatches(view);
    showTerms(view.svg);
  }

  /** A circle lights up under the mouse and under the keyboard's focus, and Enter on it opens the concept's page. */
  function wireNode(view, node) {
    const id = node.dataset.id;
    node.addEventListener("mouseenter", () => lightUpConcept(view, id));
    node.addEventListener("mouseleave", () => clearLight(view));
    node.addEventListener("focus", () => lightUpConcept(view, id));
    node.addEventListener("blur", () => clearLight(view));
    node.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      location.assign(node.getAttribute("href"));
    });
  }

  /** A line lights up its two ends under the mouse, so its words show with them. */
  function wireLine(view, line) {
    const shape = view.data.lines[Number(line.dataset.line)];
    line.addEventListener("mouseenter", () => lightUp(view, new Set([shape.from, shape.to]), new Set([Number(line.dataset.line)])));
    line.addEventListener("mouseleave", () => clearLight(view));
  }

  /** Zooms the view about the screen point `clientX`, `clientY` by `factor` (above 1 shows more), within its limits: out to 4 times the
   *  fitted width; in to a twelfth of it, or further where that still draws a name smaller than NAME_SIZE on screen (a large catalogue,
   *  #1484). A view already deeper than the limit (the graph's box grew since) is not thrown out by zooming in. */
  function zoomAbout(svg, clientX, clientY, factor) {
    const here = svg.createSVGPoint();
    here.x = clientX;
    here.y = clientY;
    const point = here.matrixTransform(svg.getScreenCTM().inverse());
    const current = svg.viewBox.baseVal;
    // One unit of the graph is `a` screen pixels, so at this width a unit is one pixel and a name is drawn at NAME_SIZE; the hair under it keeps rounding from stopping short.
    const readable = current.width * svg.getScreenCTM().a * 0.999;
    const deepest = Math.min(svg.fitted.width / 12, readable, current.width);
    const width = Math.min(Math.max(current.width * factor, deepest), svg.fitted.width * 4);
    const scale = width / current.width;
    svg.setAttribute("viewBox", `${point.x - (point.x - current.x) * scale} ${point.y - (point.y - current.y) * scale} ${width} ${current.height * scale}`);
    showTerms(svg);
  }

  /** Moves the view so the picture follows a pointer that went `dx`, `dy` screen pixels. */
  function panBy(svg, dx, dy) {
    const scale = 1 / svg.getScreenCTM().a;
    const current = svg.viewBox.baseVal;
    svg.setAttribute("viewBox", `${current.x - dx * scale} ${current.y - dy * scale} ${current.width} ${current.height}`);
    showTerms(svg);
  }

  /** The middle of two fingers and the distance between them, in screen pixels. */
  function pinchOf(first, second) {
    return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2, distance: Math.hypot(second.x - first.x, second.y - first.y) };
  }

  /** The wheel zooms about the pointer while Ctrl or ⌘ is held (a trackpad pinch arrives as a wheel event with Ctrl set); a plain wheel
   *  turn is left alone, so the page scrolls over the graph. Dragging the background with the mouse or one finger pans. Two fingers
   *  on a touch screen (#919) zoom about their middle, which also pans as the fingers travel together; lifting one finger goes back
   *  to panning with the finger left, from where it stands, so the picture does not jump. */
  function wireZoomAndPan(view) {
    const svg = view.svg;
    svg.addEventListener("wheel", (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomAbout(svg, event.clientX, event.clientY, event.deltaY < 0 ? 1 / 1.15 : 1.15);
    }, { passive: false });
    const fingers = new Map(); // the touching pointers, by id, in the order they came down: {x, y}
    let drag = null; // the pointer that pans: {id, x, y}
    let pinch = null; // the two fingers that zoom: {ids, x, y, distance} as of the last move
    const pinching = () => {
      const [first, second] = [...fingers.keys()];
      pinch = { ids: [first, second], ...pinchOf(fingers.get(first), fingers.get(second)) };
    };
    const stopPanning = () => { drag = null; svg.classList.remove("is-panning"); };
    const startPanning = (id, x, y) => { drag = { id, x, y }; svg.classList.add("is-panning"); };
    svg.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch") {
        fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (fingers.size >= 2) {
          // The second finger turns the press into a pinch, wherever it came down: the first finger no longer pans or drags a circle.
          stopPanning();
          for (const id of fingers.keys()) svg.setPointerCapture(id);
          if (pinch === null) pinching();
          return;
        }
      }
      if (event.target !== svg && !event.target.classList.contains("backdrop")) return;
      startPanning(event.pointerId, event.clientX, event.clientY);
      svg.setPointerCapture(event.pointerId);
    });
    svg.addEventListener("pointermove", (event) => {
      if (fingers.has(event.pointerId)) fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pinch !== null) {
        if (!pinch.ids.includes(event.pointerId)) return;
        const now = pinchOf(fingers.get(pinch.ids[0]), fingers.get(pinch.ids[1]));
        if (pinch.distance >= 1 && now.distance >= 1) {
          zoomAbout(svg, pinch.x, pinch.y, pinch.distance / now.distance);
          panBy(svg, now.x - pinch.x, now.y - pinch.y);
        }
        pinch = { ids: pinch.ids, ...now };
        return;
      }
      if (drag === null || event.pointerId !== drag.id) return;
      panBy(svg, event.clientX - drag.x, event.clientY - drag.y);
      drag = { id: drag.id, x: event.clientX, y: event.clientY };
    });
    const lift = (event) => {
      fingers.delete(event.pointerId);
      if (pinch !== null && pinch.ids.includes(event.pointerId)) {
        pinch = null;
        if (fingers.size >= 2) {
          pinching();
        } else if (fingers.size === 1) {
          const [id, at] = [...fingers.entries()][0];
          startPanning(id, at.x, at.y);
        }
        return;
      }
      if (drag !== null && event.pointerId === drag.id) stopPanning();
    };
    svg.addEventListener("pointerup", lift);
    svg.addEventListener("pointercancel", lift);
  }

  /** Moves the circle of concept `id` to `x`, `y` in the data's coordinates, its text with it, and draws again the lines that end at it; `others` maps further ids to the places
   *  their circles take at the same time (the circles that follow a dragged one, #1796), their lines drawn again once. Only `id` is recorded as dropped: the others stay free. */
  function moveNode(view, id, x, y, others = new Map()) {
    const places = new Map([...others, [id, { x, y }]]);
    view.host.moved.set(id, { x, y });
    const lines = new Set();
    for (const [moved, place] of places) {
      const node = view.byId.get(moved);
      node.x = place.x;
      node.y = place.y;
      const link = view.svg.querySelector(`.node[data-id="${moved}"]`);
      for (const circle of link.querySelectorAll("circle")) {
        circle.setAttribute("cx", place.x);
        circle.setAttribute("cy", place.y);
      }
      const labelX = place.x + radiusOf(node) + LABEL_GAP;
      const text = link.querySelector("text");
      text.setAttribute("x", labelX);
      text.setAttribute("y", place.y);
      for (const part of text.querySelectorAll("tspan")) part.setAttribute("x", labelX);
      for (const number of neighboursOf(view.data, moved).lines) lines.add(number);
    }
    for (const number of lines) {
      const old = view.svg.querySelector(`.line[data-line="${number}"]`);
      const fresh = drawLine(view.data.lines[number], number, view.byId);
      if (old.classList.contains("lit")) fresh.classList.add("lit");
      old.replaceWith(fresh);
      wireLine(view, fresh);
    }
  }

  /** A circle is dragged with the pointer, its lines following; a press that moves less than DRAG_THRESHOLD is a click and opens the
   *  concept; the pointer is captured by the SVG once a drag starts, so the click that ends it goes to the SVG and opens nothing. A press on the background is not this handler's: it pans (wireZoomAndPan). */
  function wireDrag(view) {
    const svg = view.svg;
    let press = null;
    const down = new Set(); // the pointers on the picture now: a press that lands while another is down is part of a pinch, never a drag (#1040)
    const release = () => {
      // Letting go of a dragged circle: the settle runs on until the picture rests, the dropped circle fixed where it was dropped (#1796).
      if (press !== null && press.moving) {
        const at = view.byId.get(press.id);
        moveNode(view, press.id, at.x, at.y, relax(view, press.id, DROP_ROUNDS, (round) => DRAG_HEAT * (1 - round / DROP_ROUNDS)));
      }
      svg.classList.remove("is-dragging");
      press = null;
    };
    const lifted = (event) => { down.delete(event.pointerId); release(); };
    svg.addEventListener("pointerdown", (event) => {
      const another = [...down].some((id) => id !== event.pointerId);
      if (event.pointerType === "touch") down.add(event.pointerId); // only fingers: a mouse button released off the picture sends no pointerup here
      if (another || (press !== null && event.pointerId !== press.pointer)) { release(); return; } // a second finger is a pinch (wireZoomAndPan), not a drag; so is every finger after it
      const node = event.target.closest(".node");
      if (node === null || event.button !== 0) return;
      const at = view.byId.get(node.dataset.id);
      press = { id: node.dataset.id, pointer: event.pointerId, x: event.clientX, y: event.clientY, nodeX: at.x, nodeY: at.y, moving: false };
    });
    svg.addEventListener("pointermove", (event) => {
      if (press === null || event.pointerId !== press.pointer) return;
      const dx = event.clientX - press.x;
      const dy = event.clientY - press.y;
      if (!press.moving) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        press.moving = true;
        svg.setPointerCapture(event.pointerId);
        svg.classList.add("is-dragging");
      }
      const scale = 1 / svg.getScreenCTM().a;
      const x = press.nodeX + dx * scale;
      const y = press.nodeY + dy * scale;
      // The circle is held under the pointer and the settle runs again while it moves: its neighbours follow and the rest settle round them (#1796).
      const held = view.byId.get(press.id);
      held.x = x; held.y = y;
      moveNode(view, press.id, x, y, relax(view, press.id, DRAG_ROUNDS, () => DRAG_HEAT));
    });
    svg.addEventListener("pointerup", lifted);
    svg.addEventListener("pointercancel", lifted);
  }

  function say(view, sentence) {
    view.message.textContent = sentence;
    view.message.hidden = sentence === "";
  }

  /** A step button asks the server for the graph at that step and draws it in place; the address keeps the step when it names a centre.
   *  Only the answer to the step asked last counts, and it is drawn into the graph on the page when it arrives, which a filter may have
   *  drawn again meanwhile: an earlier answer arriving late is dropped, so the graph shown and the address agree (#870). */
  function wireSteps(view, show) {
    const host = view.host;
    for (const button of view.wrapper.querySelectorAll(".graph-steps button")) {
      button.addEventListener("click", async () => {
        const value = button.dataset.step;
        const asked = ++host.asked;
        try {
          const answer = await fetchGraph(view.data.source, value);
          if (asked !== host.asked) return;
          show(answer);
          const address = new URL(location.href);
          if (address.searchParams.has("centre")) {
            address.searchParams.set("steps", value);
            history.replaceState(null, "", address);
          }
        } catch (problem) {
          if (asked !== host.asked) return;
          // A function as the replacement: a string would expand `$&`, `$'`, `` $` `` and `$$` in the error, and the notice must quote it as it is (#987).
          say(host.view, WORDS.notShown.replace("{steps}", () => button.textContent.toLowerCase()).replace("{problem}", () => problem.message));
        }
      });
    }
  }

  /** The form of filters, if the page has one: shown, set from the address, and each change drawn at once and kept in the address. A change
   *  of the search text only lights up; a change of any other control draws the graph again with the view kept. */
  function wireControls(host) {
    const form = host.querySelector(".graph-filters");
    if (form === null) return;
    form.hidden = false;
    showSettings(form, host.settings);
    form.addEventListener("submit", (event) => event.preventDefault());
    form.addEventListener("input", (event) => {
      host.settings = settingsOf(form);
      writeSettings(host.settings);
      const view = host.view;
      if (event.target.name === "find") {
        clearLight(view);
      } else {
        build(host, view.full, view, true);
      }
    });
  }

  /** Builds the graph in `host` and hides the still picture beside it. `show(data)` draws other data in its place. `data` is all the
   *  server sent; what the host's settings hide is left out of what is drawn. `keepView` keeps the previous graph's zoom and pan. */
  function build(host, full, previous, keepView = false) {
    // The circles shown stay where they are (#1794): every circle still shown is held at its place, and only a newly shown circle is settled into place, beside a shown neighbour; a dropped place wins and is kept across every change.
    const shownNow = applyFilters(full, host.settings);
    const held = new Map();
    if (previous) for (const node of previous.data.nodes) if (shownNow.nodes.some((shown) => shown.id === node.id)) held.set(node.id, { x: node.x, y: node.y });
    for (const [id, place] of host.moved) if (shownNow.nodes.some((shown) => shown.id === id)) held.set(id, place);
    const data = settled(shownNow, held);
    const view = { host, full, data, byId: new Map(data.nodes.map((node) => [node.id, node])), ...drawGraph(data) };
    const show = (other) => build(host, other, host.view);
    for (const node of view.svg.querySelectorAll(".node")) wireNode(view, node);
    for (const line of view.svg.querySelectorAll(".line")) wireLine(view, line);
    wireZoomAndPan(view);
    wireDrag(view);
    view.fit.addEventListener("click", () => { fitView(view.svg, view.data); showTerms(view.svg); });
    wireSteps(view, show);
    // A filter redraw keeps the reader's zoom and pan; a step change frames its own circles.
    if (keepView) {
      view.svg.setAttribute("viewBox", previous.svg.getAttribute("viewBox"));
      view.svg.fitted = previous.svg.fitted;
    }
    const controls = host.querySelector(".graph-filters");
    const hint = host.querySelector(".graph-hint");
    if (hint !== null) {
      // On a touch screen (the main pointer is a finger) the hint names the pinch; the page ships the wheel's sentence (#919).
      if (window.matchMedia("(pointer: coarse)").matches) hint.textContent = WORDS.touchHint;
      hint.hidden = false;
      view.wrapper.querySelector(".graph-tools").append(hint);
    }
    // The page's own link (the Catalogue page's "Show the whole catalogue") joins the tool row, beside the step buttons (#1186).
    const whole = host.querySelector(".catalogue-whole");
    if (whole !== null) view.wrapper.querySelector(".graph-tools").append(whole);
    if (previous) previous.wrapper.replaceWith(view.wrapper);
    else if (controls !== null) controls.after(view.wrapper);
    else host.prepend(view.wrapper);
    host.classList.add("with-graph");
    host.view = view;
    watchBox(view.svg); showTerms(view.svg); // the page now shows the graph: the first choice, and the choice again whenever its box changes size
    lightUpMatches(view);
    return view;
  }

  function start() {
    for (const host of document.querySelectorAll(".graph-host")) {
      const mounted = host.querySelector(".graph");
      if (mounted !== null) continue;
      WORDS = JSON.parse(host.dataset.words);
      host.moved = new Map();
      host.asked = 0;
      host.settings = host.querySelector(".graph-filters") === null ? NO_SETTINGS : readSettings(new URL(location.href));
      wireControls(host);
      build(host, readGraph(host), null);
    }
  }

  start();
})();

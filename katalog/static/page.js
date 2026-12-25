// A list of tick boxes (#876) has a filter line above it, hidden until this script runs so that without scripts the list is whole.
// Typing in it hides the boxes whose label does not hold what is typed, ignoring case; a hidden box that is ticked stays ticked and is still sent.
for (const filter of document.querySelectorAll("input.tick-filter")) {
  const list = document.getElementById(filter.id.replace(/-filter$/, ""));
  if (!list) continue;
  filter.hidden = false;
  filter.addEventListener("input", () => {
    const wanted = filter.value.trim().toLowerCase();
    for (const label of list.querySelectorAll("label")) label.hidden = !label.textContent.toLowerCase().includes(wanted);
  });
}

// A matrix's rows and columns are dragged into a new order (#959). A row label dropped on another row label moves the row to stand
// before it, a column header on another column header the same for the column; nothing else moves. The order is kept in this browser's
// localStorage, under a key made of the matrix's id and the page's path, as two lists of element ids (rows, columns): nothing is sent
// anywhere and nothing is written to the store, so it works on a published store too. On load the saved order is applied; an id the
// table holds and the list does not is appended in the page's own alphabetical order, and a saved id the table no longer holds is ignored.
// A storage that is missing or refuses leaves the page as it was served.
for (const table of document.querySelectorAll("table.matrix[data-matrix]")) {
  const key = `interlingua-matrix-order:${table.dataset.matrix}:${location.pathname}`;
  const body = table.tBodies[0];
  const columnRow = table.tHead.rows[0];
  const lines = [...table.rows]; // every line of the table: the header row and one for each row
  const served = { rows: [...body.rows], cells: new Map(lines.map((line) => [line, [...line.cells].slice(1)])) };
  const rowIds = served.rows.map((line) => line.cells[0].dataset.id);
  const columnIds = [...columnRow.cells].slice(1).map((cell) => cell.dataset.id);

  const readStore = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return saved && Array.isArray(saved.rows) && Array.isArray(saved.columns) ? saved : null;
    } catch (error) {
      return null;
    }
  };
  const writeStore = (value) => {
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
    } catch (error) {
      // The page keeps its arrangement until it is closed.
    }
  };
  // The saved ids that are still in the table, then the table's other ids in the page's own order.
  const merged = (saved, served) => [...saved.filter((id) => served.includes(id)), ...served.filter((id) => !saved.includes(id))];

  const arrange = (rows, columns) => {
    for (const id of rows) body.append(served.rows[rowIds.indexOf(id)]);
    for (const line of lines) {
      const cells = served.cells.get(line);
      for (const id of columns) line.append(cells[columnIds.indexOf(id)]);
    }
  };
  const standing = () => ({
    rows: [...body.rows].map((line) => line.cells[0].dataset.id),
    columns: [...columnRow.cells].slice(1).map((cell) => cell.dataset.id),
  });

  const saved = readStore();
  if (saved) arrange(merged(saved.rows, rowIds), merged(saved.columns, columnIds));

  let dragging = null; // the label being dragged: { kind: "rows" | "columns", cell }
  const kindOf = (cell) => (cell.parentElement.parentElement === body ? "rows" : "columns");
  const clearMarks = () => {
    for (const cell of table.querySelectorAll(".drop-before")) cell.classList.remove("drop-before");
    for (const cell of table.querySelectorAll(".dragged")) cell.classList.remove("dragged");
  };
  const labels = [...body.rows].map((line) => line.cells[0]).concat([...columnRow.cells].slice(1));
  for (const cell of labels) {
    cell.draggable = true;
    cell.addEventListener("dragstart", (event) => {
      dragging = { kind: kindOf(cell), cell };
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", cell.dataset.id); // Firefox starts no drag without data
      cell.classList.add("dragged");
    });
    cell.addEventListener("dragover", (event) => {
      if (!dragging || dragging.kind !== kindOf(cell) || dragging.cell === cell) return;
      event.preventDefault();
      for (const other of table.querySelectorAll(".drop-before")) if (other !== cell) other.classList.remove("drop-before");
      cell.classList.add("drop-before");
    });
    cell.addEventListener("dragleave", () => cell.classList.remove("drop-before"));
    cell.addEventListener("drop", (event) => {
      if (!dragging || dragging.kind !== kindOf(cell) || dragging.cell === cell) return;
      event.preventDefault();
      const order = standing()[dragging.kind].filter((id) => id !== dragging.cell.dataset.id);
      order.splice(order.indexOf(cell.dataset.id), 0, dragging.cell.dataset.id);
      const now = standing();
      now[dragging.kind] = order;
      arrange(now.rows, now.columns);
      writeStore(standing());
      clearMarks();
      dragging = null;
    });
    cell.addEventListener("dragend", () => {
      clearMarks();
      dragging = null;
    });
  }

  // The link under the table is in the page's markup, hidden: it is of use only once this script can rearrange.
  const reset = table.parentElement.querySelector(".matrix-reset");
  if (reset) {
    reset.hidden = false;
    reset.querySelector("a").addEventListener("click", (event) => {
      event.preventDefault();
      arrange(rowIds, columnIds);
      writeStore(null);
    });
  }
}

// A word marked as a concept's term (#921) shows its box (the concept's name and definition, in the page's markup) when pointed at or focused,
// which the style sheet does by itself. This script adds the rest: a click on the mark opens the concept's page, from the box's link; a tap on a
// touch screen shows the box instead, and the concept's name in it is the link; a tap anywhere else, or Escape, closes it. Enter on a focused
// mark opens the concept. A click on the box itself is left to its link.
{
  const closeAll = (except) => {
    for (const open of document.querySelectorAll(".term-mark.open")) if (open !== except) open.classList.remove("open");
  };
  document.addEventListener("click", (event) => {
    const mark = event.target.closest ? event.target.closest(".term-mark") : null;
    if (!mark) {
      closeAll(null);
      return;
    }
    if (event.target.closest(".term-box")) return;
    if (event.pointerType === "touch") {
      event.preventDefault();
      closeAll(mark);
      mark.classList.toggle("open");
      return;
    }
    const link = mark.querySelector(".term-box a");
    if (link) location.href = link.href;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeAll(null);
    if (event.key !== "Enter" || !event.target.classList || !event.target.classList.contains("term-mark")) return;
    const link = event.target.querySelector(".term-box a");
    if (link) location.href = link.href;
  });
}

// The header's Documents menu is a bare `<details>`, which by itself closes only on its own summary (#1477). A tap or click outside it closes it,
// and so does the script as it runs (a page drawn again) and a `pageshow` with `persisted`, since Safari brings a page back on Back as it was left,
// the menu open. The `pageshow` of an ordinary load is left alone: it comes after the last picture, when the reader may have opened the menu. Closing waits for the `click`, after the tap
// has landed: the open menu has a row of its own on a phone, and closing it earlier would move the page under the finger. Safari on an iPhone sends
// no click for a tap on plain text unless something between it and the body listens, so each part of the body gets a listener that does nothing.
{
  const menus = () => document.querySelectorAll("header details.menu");
  for (const part of document.body.children) part.addEventListener("click", () => {});
  document.addEventListener("click", (event) => {
    for (const menu of menus()) if (!menu.contains(event.target)) menu.open = false;
  });
  const closeAll = () => {
    for (const menu of menus()) menu.open = false;
  };
  closeAll();
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) closeAll();
  });
}

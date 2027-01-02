// A word marked as a concept's term (#921, #2151) shows its box (the concept's name and definition, in the page's markup) when pointed at or
// focused, which `term-box.css` does by itself. This script adds the rest: a click on the mark opens the concept's page, from the box's link, and
// with Ctrl, Meta or Shift held it opens it in a new tab and leaves this page, as with Alt it does nothing; a tap on a touch screen shows the box instead, and the concept's
// name in it is the link; a tap anywhere else, or Escape, closes it. Enter on a focused mark does as a click does. A click on the box itself is left
// to its link. A box that hangs from its word is moved left by as much as it would pass the window's right edge, and opens upwards where the
// window has no room below (#2150); on a narrow window the style sheet puts every box at the foot of the window instead, and nothing is moved.
// `publish` writes this file as `static/term-box.js`; `page.js` loads it, and another site links it with `static/term-box.css`, with `defer`.
{
  // Safari on an iPhone sends no click for a tap on plain text unless something between it and the body listens, so each part of the body gets a
  // listener that does nothing: without it a tap beside an open box would not close it.
  for (const part of document.body.children) part.addEventListener("click", () => {});
  const markOf = (target) => (target.closest ? target.closest(".term-mark") : null);
  const closeAll = (except) => {
    for (const open of document.querySelectorAll(".term-mark.open")) if (open !== except) open.classList.remove("open");
  };
  const keepInside = (mark) => {
    const box = mark.querySelector(".term-box");
    if (!box) return;
    box.style.left = box.style.top = box.style.bottom = "";
    const style = getComputedStyle(box);
    if (style.display === "none" || style.position === "fixed") return;
    const place = box.getBoundingClientRect();
    const past = Math.min(place.right - document.documentElement.clientWidth, place.left);
    if (past > 0) box.style.left = `${-past}px`;
    // With no room under the word and room over it, the box opens upwards.
    if (place.bottom > document.documentElement.clientHeight && mark.getBoundingClientRect().top >= place.height) {
      box.style.top = "auto";
      box.style.bottom = "100%";
    }
  };
  // Goes where a click or Enter on a word asks. With a modifier key this page stays (#2154): Ctrl, Meta and Shift open the concept in a new
  // tab and Alt does nothing. A link in the word is cancelled for all four: with Meta, and in Safari's engine with Alt, Linux follows it here.
  const follow = (event, mark) => {
    const link = mark.querySelector(".term-box a");
    if (!link) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      event.preventDefault();
      // An `<a>` with no address around the word only names a place: the box's link is followed.
      if (!event.altKey) window.open((event.target.closest("a[href]") || link).href, "_blank", "noopener");
      return;
    }
    location.href = link.href;
  };
  const shownAgain = (event) => {
    const mark = markOf(event.target);
    if (mark && !mark.contains(event.relatedTarget)) mark.classList.remove("dismissed");
  };
  for (const type of ["pointerover", "focusin"]) {
    document.addEventListener(type, (event) => {
      // Only on the way into a mark: a move within it must not shift the box from under the pointer.
      const mark = markOf(event.target);
      if (mark && !mark.contains(event.relatedTarget)) keepInside(mark);
    });
  }
  // A touch shows a box by the style sheet before its click arrives, and a box at the foot of the window can then lie under the finger, so that
  // the click opens the concept from the box's link. While the reader uses touch, only a finished tap (`open`) shows a box.
  for (const type of ["pointerover", "pointerdown"]) {
    document.addEventListener(type, (event) => document.documentElement.classList.toggle("by-touch", event.pointerType === "touch"), true);
  }
  document.addEventListener("keydown", () => document.documentElement.classList.remove("by-touch"), true);
  document.addEventListener("pointerout", shownAgain);
  document.addEventListener("focusout", shownAgain);
  window.addEventListener("resize", () => {
    for (const mark of document.querySelectorAll(".term-mark:hover, .term-mark:focus-within, .term-mark.open")) keepInside(mark);
  });
  document.addEventListener("click", (event) => {
    const mark = markOf(event.target);
    if (!mark) {
      closeAll(null);
      return;
    }
    if (event.target.closest(".term-box")) return;
    // What the reader pointed with is asked of the class, not of the click: Safari ends a tap in a click that calls its pointer a mouse (#2155).
    if (document.documentElement.classList.contains("by-touch")) {
      event.preventDefault();
      closeAll(mark);
      mark.classList.remove("dismissed");
      // A tap that closes leaves the mark focused, which would show the box again at the next key or pointer move.
      if (!mark.classList.toggle("open")) mark.classList.add("dismissed");
      keepInside(mark);
      return;
    }
    follow(event, mark);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeAll(null);
      // Pointing and focus show a box by the style sheet alone, so closing takes a class of its own.
      for (const mark of document.querySelectorAll(".term-mark:hover, .term-mark:focus-within")) mark.classList.add("dismissed");
    }
    if (event.key !== "Enter" || !event.target.classList || !event.target.classList.contains("term-mark")) return;
    follow(event, event.target);
  });
}

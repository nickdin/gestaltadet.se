// A lesson read one step at a time: the step, what the drawing shows so far, the buttons and the arrow keys, and an
// address for each step. The build writes this file only when the introduction is on. Without the script the steps stand
// one after another with the whole drawing and the question.
{
  const lesson = document.querySelector(".lesson");
  const steps = [...lesson.querySelectorAll(".lesson-step")];
  const question = lesson.querySelector(".lesson-question");
  const figure = lesson.querySelector(".lesson-drawing");
  const before = document.querySelector('link[rel="prev"]').href;
  const after = document.querySelector('link[rel="next"]').href;
  let current = 1;

  const element = (name, className, text = "") => {
    const made = document.createElement(name);
    made.className = className;
    made.textContent = text;
    return made;
  };

  // The text takes one column, with the buttons under it; the drawing stands beside them or between them.
  const story = element("div", "lesson-story");
  story.append(...[...lesson.children].filter((part) => part !== figure));
  const buttons = element("div", "step-nav");
  const back = element("button", "step-back", "Föregående");
  const forward = element("button", "step-forward", "Nästa");
  back.type = forward.type = "button";
  const count = element("p", "step-count");
  count.setAttribute("role", "status"); // a screen reader says the line when it changes
  buttons.append(back, forward, count);
  lesson.prepend(story);
  lesson.append(buttons);
  lesson.classList.add("stepping");

  // A phone's drawing is as high as what it shows so far. Its width stays, so the words keep their size.
  const crop = () => {
    const svg = figure.querySelector(".narrow svg");
    if (!svg.getClientRects().length) return;
    const shown = svg.getBBox();
    svg.setAttribute("viewBox", `0 0 ${svg.viewBox.baseVal.width} ${Math.ceil(shown.y + shown.height) + 8}`);
  };

  // What the drawing shows or how large it is has changed: drawing_boxes.js then moves its words along.
  const draw = () => {
    if (!figure) return;
    crop();
    figure.dispatchEvent(new Event("redrawn"));
  };

  // Where the mouse is. When the step changes, a word of the new text can come to lie under a pointer that has not moved,
  // and its box would then open by itself, over the buttons. That word's box stays closed until the pointer leaves the
  // word: "dismissed" is the class term-box.js closes a box with, and takes off again when the pointer goes. A word that
  // was closed so and then moved from under the pointer by the page itself, with no move of the mouse, is opened again
  // here, since the pointer never left it.
  let pointer = null;
  let closed = null;
  addEventListener("pointermove", (event) => (pointer = event.pointerType === "mouse" ? [event.clientX, event.clientY] : null));
  const closeUnderPointer = () => {
    const under = pointer && document.elementFromPoint(...pointer)?.closest(".term-mark");
    if (closed && closed !== under) closed.classList.remove("dismissed");
    closed = under || null;
    closed?.classList.add("dismissed");
  };

  // After back and forward, WebKit sends the events of a mouse to a reader who uses a finger, from the place of the last
  // tap. term-box.js takes them for a mouse, and its style sheet then shows the box of the word there, over the buttons.
  // A mouse event from that place is therefore still the finger's ("by-touch" is term-box.js's class). The place is taken
  // when the finger is lifted: a scroll ends in pointercancel instead and leaves it. term-box.js is loaded first, so its
  // listener has run before this one.
  let finger = null;
  document.addEventListener("pointerdown", (event) => { if (event.pointerType !== "touch") finger = null; }, true);
  document.addEventListener("pointerup", (event) => { if (event.pointerType === "touch") finger = event; }, true);
  document.addEventListener("keydown", () => (finger = null), true);
  document.addEventListener("pointerover", (event) => {
    // Within a point: a mouse event may give the place in whole numbers.
    if (finger && Math.abs(event.clientX - finger.clientX) <= 1 && Math.abs(event.clientY - finger.clientY) <= 1) {
      document.documentElement.classList.add("by-touch");
    }
  }, true);

  const show = (step) => {
    current = step;
    // A box opened by touch (term-box.js marks it "open") would stay over the new step, or come back with this one. Its
    // word also keeps the focus and counts as pointed at, also after a second tap has closed it ("dismissed"), and either
    // shows the box as soon as the reader uses a key or a mouse. So the word gives up the focus, and one still under the
    // finger stays closed until the pointer leaves it.
    for (const tapped of lesson.querySelectorAll(".term-mark.open, .term-mark.dismissed:focus")) {
      tapped.classList.remove("open");
      tapped.blur();
      if (tapped.matches(":hover")) tapped.classList.add("dismissed");
    }
    steps.forEach((part, index) => part.classList.toggle("current", index === step - 1));
    question.classList.toggle("later", step < steps.length);
    // The heading is heard with the number and not seen: it already stands above.
    count.replaceChildren(`Steg ${step} av ${steps.length}`, element("span", "unseen", `: ${steps[step - 1].querySelector("h2").textContent}`));
    if (!figure) {
      closeUnderPointer();
      return;
    }
    for (const part of figure.querySelectorAll("[data-step]")) {
      part.classList.toggle("later", +part.dataset.step > step);
      part.classList.toggle("new", +part.dataset.step === step);
    }
    figure.classList.toggle("empty", ![...figure.querySelectorAll("svg [data-step]")].some((part) => +part.dataset.step <= step));
    draw();
    closeUnderPointer(); // after the drawing's words have moved to where they now stand
  };

  const stepInAddress = () => {
    const step = Number(location.hash.match(/^#steg-(\d+)$/)?.[1] ?? 1);
    return step >= 1 && step <= steps.length ? step : 1;
  };

  // One step back (-1) or forward (1), and from the lesson's first or last step to the lesson beside it.
  const go = (way) => {
    const step = current + way;
    if (step < 1 || step > steps.length) {
      location.assign(step < 1 ? before : after);
      return;
    }
    history.pushState(null, "", `#steg-${step}`);
    show(step);
    // The new step is read from its start: on a narrow window always, beside the drawing only if it has been passed.
    // The stylesheet keeps the buttons at the foot of the window when there is one column.
    if (getComputedStyle(buttons).position === "sticky" || lesson.getBoundingClientRect().top < 0) lesson.scrollIntoView();
    closeUnderPointer(); // the scroll has moved the text under the pointer once more
  };

  back.addEventListener("click", () => go(-1));
  forward.addEventListener("click", () => go(1));
  addEventListener("keydown", (event) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    // With a modifier key the arrow is the browser's own, and in a field it moves in the text.
    if (!way || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest("input, textarea, select, [contenteditable], .search")) return;
    event.preventDefault();
    go(way);
  });
  addEventListener("popstate", () => show(stepInAddress()));
  addEventListener("resize", draw);
  document.fonts.ready.then(draw);
  show(stepInAddress());
  // A link to a step: the browser may have gone to it while the steps still stood one after another (Firefox does), so it
  // is gone to again. On a reload, and on the way back from another page, the browser keeps the reader's own place.
  if (/^#steg-\d+$/.test(location.hash) && performance.getEntriesByType("navigation")[0].type === "navigate") steps[current - 1].scrollIntoView();
}

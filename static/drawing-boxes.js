// The box with a concept's definition on each type word of a lesson's drawing. A drawing is a picture, which cannot hold
// the box a term has in the text. So each type word gets an invisible word on top of it, marked up as the text's terms
// are: the catalogue's term-box.js then does the same with both. The build writes this file only when the introduction is
// on; introduction.js says when the drawing has changed.
{
  const figure = document.querySelector(".lesson-drawing");
  const words = []; // {mark, type}: the word on top, and the text in the drawing it lies on

  // Each invisible word lies on its type word, and is at least as high as a finger needs.
  const place = () => {
    for (const { mark, type } of words) {
      const word = type.getBoundingClientRect();
      mark.hidden = !word.width;
      if (mark.hidden) continue;
      const frame = mark.parentElement.getBoundingClientRect();
      const height = Math.max(24, word.height);
      mark.style.left = `${word.left - frame.left - mark.parentElement.clientLeft - 4}px`;
      mark.style.top = `${word.top - frame.top - mark.parentElement.clientTop - (height - word.height) / 2}px`;
      mark.style.width = `${word.width + 8}px`;
      mark.style.height = mark.style.lineHeight = `${height}px`;
    }
  };

  if (figure) {
    const ready = new Map([...figure.querySelectorAll("template.drawing-box")].map((t) => [t.dataset.address, t.content]));
    for (const drawing of figure.querySelectorAll(".drawing")) {
      // In reading order, for the Tab key: from the top, then from the left.
      const at = (link) => ["y", "x"].map((side) => +link.firstElementChild.getAttribute(side));
      const links = [...drawing.querySelectorAll("svg a")].sort((a, b) => at(a)[0] - at(b)[0] || at(a)[1] - at(b)[1]);
      for (const link of links) {
        const mark = document.createElement("span");
        mark.className = "term-mark drawing-word";
        mark.tabIndex = 0;
        const word = document.createElement("span");
        word.className = "word";
        word.textContent = link.textContent;
        mark.append(word, ready.get(link.getAttribute("href")).cloneNode(true));
        link.setAttribute("tabindex", "-1");
        link.setAttribute("aria-hidden", "true");
        drawing.append(mark);
        words.push({ mark, type: link.firstElementChild });
      }
    }
    figure.addEventListener("redrawn", place);
  }
}

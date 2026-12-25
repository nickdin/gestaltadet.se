// The search box of a published page (#928, #1227). There is no server to ask, so the box searches the index the page's head links
// (`<link id="search-index">`, written by `publish`) as the visitor types. It lists first every concept with a term that contains the text, each
// concept once, as a link: the term first, the id after it in smaller type; then every other concept whose text contains it (#1627), as a
// link of its preferred term and id with the sentence that holds the text under it; then every store document whose name contains the text, as a
// link: the name first, the word *Document* (the box's `data-document`) after it in smaller type. A document is searched by its name only,
// never its text. An index with no `documents` or no `texts` list, one a cache kept from before #1227 or #1627, lists none of that kind and
// still searches the rest.
// Enter opens the first. The box is `hidden` in the markup and
// shown here, so a browser without script, or one that cannot read the index, shows no box. The index is read on every page load (the head's prefetch asks for it too) and again, from the cache, when the box is first used.
{
  const box = document.querySelector(".published-search");
  const source = document.getElementById("search-index");
  if (box && source) {
    const input = box.querySelector("input");
    const hits = box.querySelector(".search-hits");
    let terms = null;
    let documents = null;
    let texts = null;
    let loading = null;
    const load = () => {
      if (!loading) {
        loading = fetch(source.href)
          .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
          .then((data) => {
            terms = data.terms.map((entry) => ({ ...entry, folded: entry.term.toLocaleLowerCase(), link: new URL(entry.href, source.href).href }));
            documents = (data.documents || []).map((entry) => ({ ...entry, folded: entry.name.toLocaleLowerCase(), link: new URL(entry.href, source.href).href }));
            texts = (data.texts || []).map((entry) => ({ ...entry, folded: entry.lines.map((line) => line.toLocaleLowerCase()), link: new URL(entry.href, source.href).href }));
          });
      }
      return loading;
    };
    const conceptLink = (entry) => {
      const link = document.createElement("a");
      link.href = entry.link;
      link.append(entry.term + " ");
      const id = document.createElement("small");
      id.textContent = entry.id;
      link.append(id);
      return link;
    };
    // The sentence of `line` that holds `text`; the whole line when the text runs across two sentences. The line is cut after each
    // `.`, `!` or `?` that whitespace follows, without a lookbehind: a browser without one would reject the whole script (#1893).
    const sentences = (line) => {
      const pieces = line.split(/([.!?])\s+/);
      return pieces.filter((_, at) => at % 2 === 0).map((piece, at) => piece + (pieces[2 * at + 1] || ""));
    };
    const sentence = (line, text) => sentences(line).find((part) => part.toLocaleLowerCase().includes(text)) || line;
    const show = () => {
      const text = input.value.trim().toLocaleLowerCase();
      hits.replaceChildren();
      if (!text) return;
      const seen = new Set();
      for (const entry of terms) {
        if (seen.has(entry.id) || !entry.folded.includes(text)) continue;
        seen.add(entry.id);
        const item = document.createElement("li");
        item.append(conceptLink(entry));
        hits.append(item);
      }
      for (const entry of texts) {
        const at = seen.has(entry.id) ? -1 : entry.folded.findIndex((line) => line.includes(text));
        if (at < 0) continue;
        const item = document.createElement("li");
        item.className = "hit-text";
        const snippet = document.createElement("span");
        snippet.className = "hit-snippet";
        snippet.textContent = sentence(entry.lines[at], text);
        item.append(conceptLink(entry), snippet);
        hits.append(item);
      }
      for (const entry of documents) {
        if (!entry.folded.includes(text)) continue;
        const item = document.createElement("li");
        item.className = "hit-document";
        const link = document.createElement("a");
        link.href = entry.link;
        link.append(entry.name + " ");
        const kind = document.createElement("small");
        kind.className = "hit-kind";
        kind.textContent = box.dataset.document;
        link.append(kind);
        item.append(link);
        hits.append(item);
      }
      if (!hits.firstChild) {
        const none = document.createElement("li");
        none.className = "search-none";
        none.textContent = box.dataset.none;
        hits.append(none);
      }
    };
    input.addEventListener("input", () => load().then(show, () => (box.hidden = true)));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        input.value = "";
        hits.replaceChildren();
      }
      if (event.key !== "Enter") return;
      event.preventDefault();
      const first = hits.querySelector("a");
      if (first) location.href = first.href;
    });
    // Probe the index before showing the box: a host that cannot serve it (a folder opened from a disk) leaves no box that finds nothing.
    load().then(() => (box.hidden = false), () => {});
  }
}

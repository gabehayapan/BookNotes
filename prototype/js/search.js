// 検索(⌘K / Ctrl+K)
import { search } from "./store.js";
import { $, el } from "./dom.js";
import { openBook } from "./reader.js";
import { selectShelf } from "./shelf.js";

const dlg = $("#searchDlg");
const input = $("#qInput");
let results = [];
let selected = 0;

export function openSearch() {
  if (dlg.open) return;
  input.value = "";
  update();
  dlg.showModal();
  input.focus();
}

function update() {
  results = search(input.value.trim());
  selected = 0;
  draw();
}

function draw() {
  const items = results.map((r, i) =>
    el("li", { className: i === selected ? "on" : "", onclick: () => choose(i) },
      el("span", { className: "t", textContent: r.book.title }),
      el("span", { className: "m", textContent: (r.shelf.secret ? "🔒" : r.shelf.name) + (r.page != null ? ` · ${r.page + 1}頁` : "") }),
      r.snippet
        ? el("span", { className: "s" }, r.snippet.before, el("mark", { textContent: r.snippet.hit }), r.snippet.after)
        : null
    )
  );
  $("#qResults").replaceChildren(...items);
  $("#qResults").children[selected]?.scrollIntoView({ block: "nearest" });
}

function choose(i) {
  const r = results[i];
  if (!r) return;
  dlg.close();
  selectShelf(r.shelf.id);
  openBook(r.book, r.page);
}

input.addEventListener("input", update);
input.addEventListener("keydown", (e) => {
  if (e.isComposing) return;
  if (e.key === "ArrowDown") selected = Math.min(selected + 1, results.length - 1);
  else if (e.key === "ArrowUp") selected = Math.max(selected - 1, 0);
  else if (e.key === "Enter") return choose(selected);
  else return;
  e.preventDefault();
  draw();
});

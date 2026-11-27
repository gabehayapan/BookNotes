// 本棚の表示と切り替え
import { session, currentShelf, publicShelves } from "./store.js";
import { $, el } from "./dom.js";
import { openBook } from "./reader.js";
import { openShelfDialog } from "./dialogs.js";

const BOOKS_PER_ROW = 20;

export function selectShelf(id) {
  session.shelfId = id;
  const secret = !!currentShelf().secret;
  if (!secret) session.unlocked = false;   // 秘密の本棚を離れたら鍵を閉める
  document.body.classList.toggle("secret", secret);
  render();
}

export function render() {
  renderTabs();
  renderShelf();
}

function renderTabs() {
  const tabs = publicShelves().map((s) =>
    el("button", {
      textContent: s.name,
      className: s.id === session.shelfId ? "on" : "",
      title: "ダブルクリックで名前を変更",
      onclick: () => selectShelf(s.id),
      ondblclick: () => openShelfDialog(s),
    })
  );
  const add = el("button", { textContent: "＋", className: "add", title: "本棚を追加", onclick: () => openShelfDialog() });
  $("#tabs").replaceChildren(...tabs, add);
}

// 本の高さは id から、厚みは頁数から決める
function spineSize(book) {
  let h = 0;
  for (const ch of book.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { w: 24 + (h % 14) + Math.min(book.pages.length, 30), h: 175 + (h % 40) };
}

function spine(book) {
  const { w, h } = spineSize(book);
  const b = el("button", { className: "book", title: book.title, onclick: () => openBook(book) },
    el("span", { className: "t", textContent: book.title }),
    book.mark > 0 ? el("span", { className: "ribbon" }) : null
  );
  b.style.setProperty("--c", book.color);
  b.style.setProperty("--w", w + "px");
  b.style.setProperty("--h", h + "px");
  return b;
}

function renderShelf() {
  const books = currentShelf().books;
  const rowCount = Math.max(2, Math.ceil(books.length / BOOKS_PER_ROW));
  const rows = [];
  for (let r = 0; r < rowCount; r++) {
    rows.push(el("div", { className: "row" }, ...books.slice(r * BOOKS_PER_ROW, (r + 1) * BOOKS_PER_ROW).map(spine)));
  }
  $("#shelf").replaceChildren(...rows);
}

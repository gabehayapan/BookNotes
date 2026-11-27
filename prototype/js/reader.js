// 本を開いて読む・書く
//
// 見開き spread は pages[spread*2], pages[spread*2+1] を表示する。
// 横書き: 左→右 / 縦書き: 右→左(1頁目が右側)
import { COLORS, save, newBook, findBook, findByTitle, headings, linksOf, backlinks } from "./store.js";
import { $, el } from "./dom.js";
import { render as renderShelves } from "./shelf.js";
import { openBookDialog } from "./dialogs.js";

let book = null;
let spread = 0;
let panelOpen = false;

export const openedBook = () => book;
const spreadCount = () => Math.ceil(book.pages.length / 2);
const isTate = () => book.dir === "tate";

/** page を指定するとその頁を開く。省略するとしおりの位置から */
export function openBook(b, page = null) {
  // 本棚から開いたときだけ履歴を積む。ブラウザの「戻る」で本棚へ戻れる
  if (!book) history.pushState({ reader: true }, "");
  book = b;
  spread = Math.min(page == null ? b.mark || 0 : Math.floor(page / 2), spreadCount() - 1);
  $("#reader").hidden = false;
  render();
}

export function closeBook() {
  if (!book) return;
  if (history.state?.reader) history.back();   // → popstate で hideReader()
  else hideReader();
}

function hideReader() {
  book = null;
  $("#reader").hidden = true;
  renderShelves();
}

window.addEventListener("popstate", () => {
  if (book) hideReader();
});

export function refreshReader() {
  if (!book) return;
  spread = Math.min(spread, spreadCount() - 1);
  render();
}

// ---------- 見開き ----------
function pageEl(n, side) {
  const page = el("div", { className: "page " + side });
  if (n < book.pages.length) {
    const ta = el("textarea", {
      value: book.pages[n],
      oninput: () => { book.pages[n] = ta.value; save(); renderPanel(); },
    });
    ta.dataset.n = n;
    page.append(ta, el("div", { className: "no", textContent: n + 1 }));
  }
  return page;
}

function render() {
  const tate = isTate();
  const first = pageEl(spread * 2, tate ? "r" : "l");
  const second = pageEl(spread * 2 + 1, tate ? "l" : "r");
  $("#spread").replaceChildren(...(tate ? [second, first] : [first, second]));
  $("#reader").classList.toggle("tate", tate);
  $("#rPage").textContent = `${spread + 1} / ${spreadCount()}`;
  $("#rPrev").textContent = tate ? "›" : "‹";
  $("#rNext").textContent = tate ? "‹" : "›";
  book.mark = spread;
  save();
  renderPanel();
}

/** 頁 n を含む見開きへ移動。focus=true なら本文の末尾にカーソルを置く */
function goTo(n, focus = false) {
  const target = Math.floor(n / 2);
  const done = () => {
    if (!focus) return;
    const ta = document.querySelector(`#spread textarea[data-n="${n}"]`);
    ta?.focus();
    ta?.setSelectionRange(ta.value.length, ta.value.length);
  };
  if (target === spread) return done();
  const s = $("#spread");
  s.classList.add("fade");
  setTimeout(() => {
    spread = target;
    render();
    s.classList.remove("fade");
    done();
  }, 200);
}

function turn(delta) {
  const next = spread + delta;
  if (next >= 0 && next < spreadCount()) goTo(next * 2);
}

// ---------- 目次・リンク ----------
function item(text, onclick, { page = null, cls = "" } = {}) {
  return el("li", { className: cls, onclick },
    el("span", { textContent: text }),
    page != null ? el("span", { className: "n", textContent: page + 1 }) : null
  );
}
const hint = (text) => el("li", { className: "hint", textContent: text });

function section(title, items, emptyHint) {
  if (!items.length && !emptyHint) return [];
  return [el("h4", { textContent: title }), el("ul", {}, ...(items.length ? items : [hint(emptyHint)]))];
}

function renderPanel() {
  const panel = $("#panel");
  panel.hidden = !panelOpen;
  $("#rPanel").classList.toggle("on", panelOpen);
  if (!panelOpen) return;

  const toc = headings(book).map((h) => item(h.text, () => goTo(h.page), { page: h.page }));
  const links = linksOf(book).map((title) => {
    const target = findByTitle(title);
    return target
      ? item(title, () => openBook(target))
      : item(title, () => createLinkedBook(title), { cls: "missing" });
  });
  const back = backlinks(book).map((b) => item(b.title, () => openBook(b)));

  panel.replaceChildren(
    ...section("目次", toc, "# 見出し"),
    ...section("リンク", links, "[[題名]]"),
    ...section("被リンク", back)
  );
}

/** まだ無い [[題名]] をクリックしたら、同じ本棚に本を作って開く */
function createLinkedBook(title) {
  const { shelf } = findBook(book.id);
  const nb = newBook(title, COLORS[Math.floor(Math.random() * COLORS.length)], book.dir);
  shelf.books.push(nb);
  save();
  renderShelves();
  openBook(nb);
}

// ---------- 今日の頁 ----------
function todayHeading() {
  const d = new Date();
  return `# ${d.getMonth() + 1}月${d.getDate()}日（${"日月火水木金土"[d.getDay()]}）`;
}

/** 今日の見出しがある頁へ。無ければ最後に書いた頁の次に作る */
function openToday() {
  const label = todayHeading();
  let n = book.pages.findIndex((p) => p.split("\n")[0] === label);
  if (n < 0) {
    let last = book.pages.length - 1;
    while (last >= 0 && !book.pages[last].trim()) last--;
    n = last + 1;
    if (n >= book.pages.length) book.pages.push("", "");
    book.pages[n] = label + "\n";
    save();
    if (Math.floor(n / 2) === spread) render();
  }
  goTo(n, true);
}

// ---------- 操作 ----------
$("#rBack").onclick = closeBook;

// 本の外側(暗い部分)を押したら閉じる。
// 本文を選択しながら外へ出たときに閉じないよう、押し始めも外側だったときだけ。
const isBackdrop = (t) => t === $("#reader") || t.classList.contains("reader-body");
let downOnBackdrop = false;
$("#reader").addEventListener("pointerdown", (e) => { downOnBackdrop = isBackdrop(e.target); });
$("#reader").addEventListener("click", (e) => {
  if (downOnBackdrop && isBackdrop(e.target)) closeBook();
});
$("#rPrev").onclick = () => turn(-1);
$("#rNext").onclick = () => turn(1);
$("#rPanel").onclick = () => { panelOpen = !panelOpen; renderPanel(); };
$("#rToday").onclick = openToday;
$("#rSettings").onclick = () => openBookDialog(book);
$("#rAdd").onclick = () => {
  book.pages.push("", "");
  save();
  goTo(book.pages.length - 2, true);
};

// Esc: 本文から抜ける → もう一度で本を閉じる
// ←/→: 頁をめくる(本文の入力中は Alt を押しながら)
document.addEventListener("keydown", (e) => {
  if (!book || document.querySelector("dialog[open]")) return;
  const typing = e.target.tagName === "TEXTAREA";
  if (e.key === "Escape") return typing ? e.target.blur() : closeBook();
  const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (dir && (e.altKey || !typing)) {
    e.preventDefault();
    turn(isTate() ? -dir : dir);
  }
});

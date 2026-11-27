// 本の作成・設定ダイアログと、本棚の作成・名前変更ダイアログ
import { state, session, COLORS, uid, newBook, renameBook, findBook, accessibleShelves, publicShelves, toMarkdown, save } from "./store.js";
import { $, el, download } from "./dom.js";
import { render as renderShelves, selectShelf } from "./shelf.js";
import { openedBook, refreshReader, closeBook } from "./reader.js";

// ================= 本 =================
const bookDlg = $("#bookDlg");
let editing = null;   // null なら新規作成
let color = COLORS[0];
let dir = "tate";

function setColor(c) {
  color = c;
  for (const b of $("#bColors").children) b.classList.toggle("on", b.dataset.c === c);
}
function setDir(d) {
  dir = d;
  for (const b of $("#bDir").children) b.classList.toggle("on", b.dataset.v === d);
}

COLORS.forEach((c) => {
  const b = el("button", { type: "button", onclick: () => setColor(c) });
  b.dataset.c = c;
  b.style.setProperty("--c", c);
  $("#bColors").append(b);
});
for (const b of $("#bDir").children) b.onclick = () => setDir(b.dataset.v);

export function openBookDialog(book = null) {
  editing = book;
  $("#bTitle").value = book?.title ?? "";
  setColor(book?.color ?? COLORS[Math.floor(Math.random() * COLORS.length)]);
  setDir(book?.dir ?? "tate");
  $("#bShelf").replaceChildren(
    ...accessibleShelves().map((s) => el("option", { value: s.id, textContent: s.secret ? "🔒" : s.name }))
  );
  $("#bShelf").value = book ? findBook(book.id).shelf.id : session.shelfId;
  $("#bExtra").hidden = !book;
  $("#bOk").textContent = book ? "保存" : "作成";
  bookDlg.returnValue = "";
  bookDlg.showModal();
}

$("#bTitle").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); bookDlg.close("ok"); }
});

bookDlg.addEventListener("close", () => {
  if (bookDlg.returnValue !== "ok") return;
  const title = $("#bTitle").value.trim() || "無題";
  const target = state.shelves.find((s) => s.id === $("#bShelf").value);
  if (editing) {
    if (title !== editing.title) renameBook(editing, title);
    editing.color = color;
    editing.dir = dir;
    const from = findBook(editing.id).shelf;
    if (from !== target) {
      from.books.splice(from.books.indexOf(editing), 1);
      target.books.push(editing);
    }
  } else {
    target.books.push(newBook(title, color, dir));
  }
  save();
  renderShelves();
  refreshReader();
});

$("#bExport").onclick = () => download(`${editing.title}.md`, toMarkdown(editing));

$("#bDelete").onclick = () => {
  if (!confirm(`「${editing.title}」を削除しますか？`)) return;
  const { shelf } = findBook(editing.id);
  shelf.books.splice(shelf.books.indexOf(editing), 1);
  save();
  const wasOpen = openedBook() === editing;
  bookDlg.close();
  if (wasOpen) closeBook(); else renderShelves();
};

// ================= 本棚 =================
const shelfDlg = $("#shelfDlg");
let editingShelf = null;

export function openShelfDialog(shelf = null) {
  editingShelf = shelf;
  $("#sName").value = shelf?.name ?? "";
  // 本が残っている本棚と、最後のひとつは消せない
  $("#sDelete").hidden = !shelf || shelf.books.length > 0 || publicShelves().length <= 1;
  shelfDlg.returnValue = "";
  shelfDlg.showModal();
}

$("#sName").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); shelfDlg.close("ok"); }
});

shelfDlg.addEventListener("close", () => {
  if (shelfDlg.returnValue !== "ok") return;
  const name = $("#sName").value.trim();
  if (!name) return;
  if (editingShelf) {
    editingShelf.name = name;
    save();
    renderShelves();
  } else {
    const shelf = { id: uid(), name, books: [] };
    state.shelves.splice(publicShelves().length, 0, shelf);   // 秘密の本棚より前に入れる
    save();
    selectShelf(shelf.id);
  }
});

$("#sDelete").onclick = () => {
  state.shelves.splice(state.shelves.indexOf(editingShelf), 1);
  save();
  shelfDlg.close();
  if (session.shelfId === editingShelf.id) selectShelf(publicShelves()[0].id);
  else renderShelves();
};

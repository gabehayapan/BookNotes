// データと、その読み書きだけを扱う。画面のことは知らない。
//
// shelf: { id, name, secret?, books: [book] }
// book:  { id, title, color, dir: "tate" | "yoko", pages: [string], mark: 見開き番号(しおり) }
//
// 本文の書式:
//   行頭の "# "      → 目次の見出し
//   [[本の題名]]     → 他の本へのリンク

export const SECRET_PIN = "1225";
export const COLORS = ["#d9b8ae", "#b9c6a9", "#a9bccb", "#dcc794", "#c3b6cf", "#b3cfc3", "#e2c9b0", "#cfa9a0"];
const STORAGE_KEY = "booknotes";

export const uid = () => Math.random().toString(36).slice(2, 10);
export const newBook = (title, color, dir) => ({ id: uid(), title, color, dir, pages: ["", ""], mark: 0 });

function defaultState() {
  return {
    shelves: [
      { id: "diary", name: "日記", books: [newBook("冬の手帖", COLORS[0], "tate"), newBook("散歩", COLORS[1], "tate")] },
      { id: "note", name: "ノート", books: [newBook("企画メモ", COLORS[2], "yoko")] },
      { id: "write", name: "執筆", books: [] },
      { id: "secret", name: "", secret: true, books: [] },
    ],
  };
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (s?.shelves) return s;
  } catch {}
  return defaultState();
}

export const state = load();

export function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

// 画面をまたいで共有する、保存しない状態
export const session = {
  shelfId: state.shelves.find((s) => !s.secret).id,
  unlocked: false,
};

export const currentShelf = () => state.shelves.find((s) => s.id === session.shelfId);
export const publicShelves = () => state.shelves.filter((s) => !s.secret);
/** 今アクセスできる本棚(鍵が開いていれば秘密の本棚も含む) */
export const accessibleShelves = () => state.shelves.filter((s) => !s.secret || session.unlocked);

export function findBook(id) {
  for (const shelf of state.shelves) {
    const book = shelf.books.find((b) => b.id === id);
    if (book) return { shelf, book };
  }
  return null;
}

export function findByTitle(title) {
  for (const s of accessibleShelves()) {
    const b = s.books.find((b) => b.title === title);
    if (b) return b;
  }
  return null;
}

// ---------- 見出し・リンク ----------
export function headings(book) {
  const out = [];
  book.pages.forEach((text, page) => {
    for (const line of text.split("\n")) {
      const m = line.match(/^#{1,3}\s+(.+)/);
      if (m) out.push({ text: m[1].trim(), page });
    }
  });
  return out;
}

const LINK = /\[\[([^\[\]]+)\]\]/g;

export function linksOf(book) {
  const set = new Set();
  for (const p of book.pages) for (const m of p.matchAll(LINK)) set.add(m[1].trim());
  return [...set];
}

export function backlinks(book) {
  const out = [];
  for (const s of accessibleShelves())
    for (const b of s.books)
      if (b !== book && linksOf(b).includes(book.title)) out.push(b);
  return out;
}

/** 題名を変え、ほかの本の [[旧題名]] も書き換える */
export function renameBook(book, title) {
  const from = `[[${book.title}]]`, to = `[[${title}]]`;
  for (const s of state.shelves)
    for (const b of s.books) b.pages = b.pages.map((p) => p.split(from).join(to));
  book.title = title;
}

// ---------- 検索 ----------
const LIMIT = 50;

export function search(query) {
  const q = query.toLowerCase();
  const out = [];
  for (const shelf of accessibleShelves()) {
    for (const book of shelf.books) {
      if (!q || book.title.toLowerCase().includes(q)) out.push({ shelf, book, page: null });
      if (!q) continue;
      book.pages.forEach((text, page) => {
        const i = text.toLowerCase().indexOf(q);
        if (i < 0) return;
        const start = Math.max(0, i - 20);
        out.push({
          shelf, book, page,
          snippet: { before: text.slice(start, i), hit: text.slice(i, i + q.length), after: text.slice(i + q.length, i + q.length + 40) },
        });
      });
    }
  }
  return out.slice(0, LIMIT);
}

// ---------- 書き出し ----------
export function toMarkdown(book) {
  return `# ${book.title}\n\n` + book.pages.map((p) => p.trimEnd()).join("\n\n---\n\n") + "\n";
}

import { $ } from "./dom.js";
import { render } from "./shelf.js";
import { openBookDialog } from "./dialogs.js";
import { openSearch } from "./search.js";
import "./secret.js";

$("#newBtn").onclick = () => openBookDialog();
$("#searchBtn").onclick = openSearch;

document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    openSearch();
  }
});

render();

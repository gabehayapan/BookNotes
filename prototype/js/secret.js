// 秘密の本棚:4桁の合言葉で開く。ほかの本棚に移ると閉じる
import { SECRET_PIN, session, currentShelf, state } from "./store.js";
import { $ } from "./dom.js";
import { selectShelf } from "./shelf.js";

const dlg = $("#lockDlg");
const pins = [...document.querySelectorAll("#pin input")];
const secretShelf = () => state.shelves.find((s) => s.secret);

$("#secretBtn").onclick = () => {
  if (currentShelf().secret) return selectShelf(state.shelves.find((s) => !s.secret).id);
  pins.forEach((p) => (p.value = ""));
  dlg.showModal();
  pins[0].focus();
};

pins.forEach((input, i) => {
  input.addEventListener("input", () => {
    input.value = input.value.replace(/\D/g, "");
    if (input.value && i < pins.length - 1) pins[i + 1].focus();
    const code = pins.map((p) => p.value).join("");
    if (code.length < pins.length) return;
    if (code === SECRET_PIN) {
      session.unlocked = true;
      dlg.close();
      selectShelf(secretShelf().id);
    } else {
      const box = $("#pin");
      box.classList.remove("shake");
      void box.offsetWidth;
      box.classList.add("shake");
      pins.forEach((p) => (p.value = ""));
      pins[0].focus();
    }
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Backspace" && !input.value && i > 0) pins[i - 1].focus();
  });
});

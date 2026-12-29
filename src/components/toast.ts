export function ensureToastRoot() {
  if (!document.querySelector("#toast-root")) {
    const d = document.createElement("div");
    d.id = "toast-root";
    document.body.appendChild(d);
  }
}

export function toast(message: string, icon = "✨") {
  ensureToastRoot();
  const root = document.querySelector("#toast-root")!;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = icon + " " + message;
  root.appendChild(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 450);
  }, 2600);
}

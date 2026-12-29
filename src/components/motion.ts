// Central motion system: reveals, counters, spotlight, tilt, nav, cursor
export function initMotion() {
  ensureChrome();
  initCursor();
  initNavbarScroll();
  initReveals();
  initCounters();
  initSpotlight();
}

function ensureChrome() {
  if (!document.querySelector(".bg-universe")) {
    const bg = document.createElement("div");
    bg.innerHTML = `<div class="bg-universe"></div><div class="bg-grid"></div>
      <div class="orb orb-1"></div><div class="orb orb-2"></div><div class="orb orb-3"></div>
      <div id="cursor-glow"></div>`;
    document.body.prepend(bg);
  }
}

function initCursor() {
  const glow = document.querySelector<HTMLElement>("#cursor-glow");
  if (!glow || glow.dataset.bound) return;
  glow.dataset.bound = "1";
  if (
    matchMedia("(pointer:coarse), (prefers-reduced-motion: reduce)").matches
  ) {
    glow.style.display = "none";
    return;
  }
  let x = innerWidth / 2,
    y = 200,
    tx = x,
    ty = y;
  addEventListener(
    "mousemove",
    (e) => {
      tx = e.clientX;
      ty = e.clientY;
    },
    { passive: true },
  );
  (function loop() {
    x += (tx - x) * 0.08;
    y += (ty - y) * 0.08;
    glow.style.left = x + "px";
    glow.style.top = y + "px";
    requestAnimationFrame(loop);
  })();
}

let stopNavbarScroll: (() => void) | undefined;
function initNavbarScroll() {
  stopNavbarScroll?.();
  const nav = document.querySelector("#navbar");
  if (!nav) return;
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 24);
  onScroll();
  addEventListener("scroll", onScroll, { passive: true });
  stopNavbarScroll = () => removeEventListener("scroll", onScroll);
}

let revealObserver: IntersectionObserver | null = null;

function initReveals() {
  revealObserver?.disconnect();
  revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          revealObserver!.unobserve(e.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
  );
  document
    .querySelectorAll(".rv,.rv-l,.rv-r,.rv-scale,.stagger")
    .forEach((el) => revealObserver!.observe(el));
}

let counterObserver: IntersectionObserver | null = null;

function initCounters() {
  counterObserver?.disconnect();
  counterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target as HTMLElement;
        counterObserver!.unobserve(el);
        animateCount(el);
      });
    },
    { threshold: 0.5 },
  );
  document
    .querySelectorAll<HTMLElement>(".count[data-target]")
    .forEach((el) => {
      counterObserver!.observe(el);
    });
}

function animateCount(el: HTMLElement) {
  if (el.dataset.unavailable === "true") return;
  const rawTarget = el.dataset.target;
  if (!rawTarget) return;
  const target = Number(rawTarget);
  if (!Number.isFinite(target)) return;
  const dur = 1400;
  const t0 = performance.now();
  const step = (t: number) => {
    const p = Math.min((t - t0) / dur, 1);
    const eased = 1 - Math.pow(1 - p, 4);
    el.textContent = String(Math.round(target * eased));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function initSpotlight() {
  document.querySelectorAll<HTMLElement>(".spot").forEach((card) => {
    card.onmousemove = (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
  });
}

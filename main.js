const WA = "https://wa.me/5565984742389";
const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const io = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // ease-in-out cubic: things already on screen
const out = t => 1 - Math.pow(1 - t, 4); // ease-out quart: things arriving

// WhatsApp links carry a context message per section
$$("[data-wa]").forEach(a => { a.href = `${WA}?text=${encodeURIComponent(a.dataset.wa)}`; });

/* ---------- intro: logo assembles once per session ---------- */
const hero = $(".hero__render");
const showHero = () => hero && hero.classList.add("in");
const intro = $("#intro");
if (root.classList.contains("is-intro")) {
  try { sessionStorage.setItem("gc-intro", "1"); } catch (e) {}
  setTimeout(() => {
    intro.classList.add("out");
    showHero();
    setTimeout(() => { root.classList.remove("is-intro"); intro.classList.add("gone"); }, 800);
  }, 1850);
} else {
  intro.classList.add("gone");
  requestAnimationFrame(showHero);
}

/* ---------- reveals ---------- */
const seen = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); }
}), { rootMargin: "0px 0px -12% 0px" });
$$(".rv, .rail").forEach(el => seen.observe(el));

/* ---------- menu ---------- */
const toggle = $(".nav__toggle"), menu = $("#menu");
const setMenu = open => {
  toggle.setAttribute("aria-expanded", open);
  toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  menu.hidden = !open;
};
toggle.addEventListener("click", () => setMenu(menu.hidden));
menu.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
addEventListener("keydown", e => { if (e.key === "Escape" && !menu.hidden) { setMenu(false); toggle.focus(); } });

/* ---------- rail ---------- */
const rail = $("#rail");
const railBtns = $$("[data-rail]");
const railState = () => {
  const max = rail.scrollWidth - rail.clientWidth - 2;
  const off = [rail.scrollLeft <= 2, rail.scrollLeft >= max];
  railBtns.forEach((b, i) => { if (off[i] && document.activeElement === b) railBtns[1 - i].focus(); b.disabled = off[i]; });
};
railBtns.forEach(b => b.addEventListener("click", () => {
  const step = rail.querySelector(".piece").getBoundingClientRect().width + 20;
  rail.scrollBy({ left: step * +b.dataset.rail, behavior: reduce ? "auto" : "smooth" });
}));
rail.addEventListener("scroll", railState, { passive: true });
addEventListener("load", railState);
railState();

/* ---------- hero tilt (pointer devices only) ---------- */
if (finePointer && !reduce && hero) {
  $(".hero").addEventListener("pointermove", e => {
    const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
    hero.style.setProperty("--ry", `${x * 7}deg`);
    hero.style.setProperty("--rx", `${-y * 5}deg`);
  });
}

/* ---------- vitrine: the spotlight handoff, scrubbed by scroll ---------- */
const vit = $(".vitrine"), pin = $(".vitrine__pin");
const slides = $$(".slide"), chapters = $$(".chapter"), dots = $$("[data-go]");
const lights = slides.map(s => s.dataset.light.split(" ").map(Number));
const N = slides.length;
const holds = slides.map((_, i) => (i + .5) / N); // progress where each piece rests

function slideFloat(p) {
  // hold on each piece, hand off between them
  if (p <= holds[0]) return 0;
  if (p >= holds[N - 1]) return N - 1;
  const seg = (p - holds[0]) / (holds[N - 1] - holds[0]) * (N - 1);
  const i = Math.floor(seg), t = seg - i;
  return i + io(clamp((t - .18) / .64));
}

function paintSlide(el, d, enter) {
  // d > 0: still waiting below the plinth; d < 0: handed off, receding
  const img = el.querySelector(".render");
  const sheen = el.querySelector(".sheen");
  if (d >= 1 || d <= -1) { el.style.visibility = "hidden"; return; }
  el.style.visibility = "visible";
  let y, s, r, b, o;
  if (d >= 0) {
    const k = out(1 - d); // arriving
    y = (1 - k) * 34; s = .86 + .14 * k; r = (1 - k) * 16; b = (1 - k) * 14; o = io(1 - d);
  } else {
    const k = io(-d); // leaving
    y = -k * 10; s = 1 - .1 * k; r = -k * 8; b = k * 12; o = 1 - k;
  }
  const e = enter; // first entrance from below the fold
  y += (1 - e) * 26; s -= (1 - e) * .08; b += (1 - e) * 10; o *= clamp(e * 1.3);
  el.style.opacity = o.toFixed(3);
  el.style.filter = b > .2 ? `blur(${b.toFixed(1)}px) brightness(${(.55 + .45 * o).toFixed(2)})` : "none";
  img.style.transform = `translate3d(0,${y.toFixed(2)}%,0) rotateX(${r.toFixed(2)}deg) scale(${s.toFixed(4)})`;
  // a gold specular sweep crosses the piece as it settles
  const a = d >= 0 ? 1 - d : 1;
  const sweep = d >= 0 ? clamp(a) : 1;
  sheen.style.setProperty("--sx", `${(110 - sweep * 120).toFixed(1)}%`);
  sheen.style.setProperty("--so", (Math.sin(Math.PI * clamp(sweep)) * .9 * e).toFixed(3));
}

function paintChapter(el, d) {
  const a = Math.abs(d);
  const v = a < .5;
  el.style.visibility = a >= 1 ? "hidden" : "visible";
  const k = clamp(a * 2.2);
  el.style.opacity = (1 - k).toFixed(3);
  el.style.transform = `translate3d(0,${(d > 0 ? 1 : -1) * k * 36}px,0)`;
  el.style.filter = k > .02 ? `blur(${(k * 8).toFixed(1)}px)` : "none";
  el.inert = !v;
}

let current = -1;
function vitrine(vh) {
  const r = vit.getBoundingClientRect();
  const p = clamp(-r.top / (r.height - vh));
  const enter = clamp(1 - r.top / (vh * .9));
  const f = slideFloat(p);
  slides.forEach((s, i) => paintSlide(s, i - f, enter));
  chapters.forEach((c, i) => {
    const own = slides.filter(s => +s.dataset.ch === i).map(s => +s.dataset.slide);
    const lo = Math.min(...own), hi = Math.max(...own);
    paintChapter(c, f < lo ? lo - f : f > hi ? hi - f : 0);
  });
  const i0 = Math.floor(f), t = f - i0, a = lights[i0], b = lights[Math.min(i0 + 1, N - 1)];
  pin.style.setProperty("--light", a.map((v, j) => Math.round(v + (b[j] - v) * t)).join(" "));
  const now = Math.round(f);
  if (now !== current) { current = now; dots.forEach((d, i) => d.setAttribute("aria-current", i === now)); }
}
dots.forEach(d => d.addEventListener("click", () => {
  const top = vit.getBoundingClientRect().top + scrollY;
  scrollTo({ top: top + holds[+d.dataset.go] * (vit.offsetHeight - innerHeight), behavior: reduce ? "auto" : "smooth" });
}));

/* ---------- short viewports: the vitrine goes in flow ---------- */
const shortMQ = matchMedia("(max-height: 560px)");
let flat = false;
function setFlat(on) {
  if (on === flat) return;
  flat = on; root.classList.toggle("flat", on);
  if (on) {
    slides.forEach(s => { s.style.cssText = ""; s.querySelector(".render").style.transform = ""; });
    chapters.forEach(ch => { ch.style.cssText = ""; ch.inert = false; });
  }
}

/* ---------- scroll frame ---------- */
const nav = $(".nav"), fab = $(".fab");
const spyLinks = $$(".nav__links a");
const spyTargets = spyLinks.map(a => $(a.getAttribute("href")));
const cta = $(".cta"), heroStage = $(".hero__stage");
let lastY = scrollY, ticking = false;

function frame() {
  ticking = false;
  const y = scrollY, vh = innerHeight;
  nav.classList.toggle("scrolled", y > 24);
  nav.classList.toggle("hide", y > lastY && y > vh * 1.2 && menu.hidden);
  lastY = y;
  const vr = vit.getBoundingClientRect();
  fab.classList.toggle("show", y > vh * .7 && (flat || reduce || !(vr.top < vh * .5 && vr.bottom > vh * .5))); // the vitrine carries its own WhatsApp action

  let active = -1;
  spyTargets.forEach((t, i) => { if (t && t.getBoundingClientRect().top <= vh * .45) active = i; });
  spyLinks.forEach((a, i) => i === active ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));

  if (reduce) return;
  setFlat(shortMQ.matches);
  if (!flat) vitrine(vh);
  if (window.xrayScroll) xrayScroll(vh);
  const c = cta.getBoundingClientRect();
  cta.style.setProperty("--glow", clamp((vh - c.top) / (vh * .9)).toFixed(3));
  const h = Math.max(0, y);
  if (h < vh * 1.2) heroStage.style.transform = `translate3d(0,${(h * .12).toFixed(1)}px,0)`;
}
const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", onScroll);
frame();

/* ---------- Dynamic Glass: specular highlight follows the pointer ---------- */
if (finePointer && !reduce) {
  let glassEl = null;
  addEventListener("pointermove", e => {
    const t = e.target.closest && e.target.closest(".glass, .btn--gold");
    if (glassEl && glassEl !== t) { glassEl.style.removeProperty("--mx"); glassEl.style.removeProperty("--my"); }
    glassEl = t;
    if (!t) return;
    const r = t.getBoundingClientRect();
    t.style.setProperty("--mx", (e.clientX - r.left).toFixed(0) + "px");
    t.style.setProperty("--my", (e.clientY - r.top).toFixed(0) + "px");
  }, { passive: true });
}

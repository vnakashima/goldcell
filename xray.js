/* X-ray scanner: the phone turns 360°, the scan peels it into x-ray, each part is mapped in real time.
   Runs after main.js and reuses its helpers ($, $$, clamp, io, reduce). */
(() => {
  const xr = $(".xray"); if (!xr) return;
  const phone = $(".xray__phone", xr), svg = $(".xray__lines", xr);
  const tags = $$(".tag", xr), names = tags.map(t => t.dataset.tag);
  const pts = names.map(n => $(`[data-pt="${n}"]`, xr));
  const layers = names.map(n => $(`.ly[data-part="${n}"]`, xr));
  const hud = { status: $(".xray__status", xr), count: $(".xray__count b", xr), now: $(".xray__now", xr) };
  const narrow = matchMedia("(max-width: 900px)");
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const leads = tags.map(() => { const g = el("g"); g.append(el("path"), el("circle", { r: 3 })); svg.append(g); return g; });
  const ring = el("circle", { class: "ring", r: 0 }); svg.append(ring);

  let x = reduce ? 1 : 0, active = -1, visited = 0, stepAt = 0, inView = false, raf = 0;
  let angle = -24, clock = 0, last = 0, paused = false; // own clock: no jump after pause or off-screen
  const setState = (i, text) => { tags[i].querySelector(".tag__state").textContent = text; };
  const label = i => tags[i].querySelector("b").textContent;

  function activate(i, now) {
    if (active >= 0) {
      [tags[active], layers[active], leads[active]].forEach(n => n.classList.remove("on"));
      setState(active, "Verificado");
    }
    active = i; stepAt = now;
    [tags[i], layers[i], leads[i]].forEach(n => n.classList.add("on"));
    setState(i, "Analisando…");
    visited = Math.min(tags.length, visited + 1);
    hud.count.textContent = String(visited).padStart(2, "0");
    hud.now.textContent = label(i);
    hud.status.textContent = visited === tags.length ? "Análise concluída" : "Mapeamento";
  }

  // leader lines follow each component's projected position every frame
  function lines(now) {
    const b = xr.getBoundingClientRect();
    tags.forEach((t, i) => {
      const g = leads[i], hidden = narrow.matches && i !== active;
      g.style.display = hidden ? "none" : "";
      if (hidden) return;
      const p = pts[i].getBoundingClientRect(), r = t.getBoundingClientRect();
      const ax = p.left - b.left, ay = p.top - b.top;
      let d;
      if (narrow.matches) d = `M${ax} ${ay}L${r.left - b.left + 18} ${r.top - b.top}`;
      else {
        const left = t.classList.contains("tag--l");
        const tx = (left ? r.right + 10 : r.left - 10) - b.left, ty = r.top - b.top;
        d = `M${tx} ${ty}H${tx + (left ? 36 : -36)}L${ax} ${ay}`;
      }
      g.firstChild.setAttribute("d", d);
      g.lastChild.setAttribute("cx", ax); g.lastChild.setAttribute("cy", ay);
      if (i === active) { // sonar ring on the part being read
        const k = ((now - stepAt) % 1200) / 1200;
        ring.setAttribute("cx", ax); ring.setAttribute("cy", ay);
        ring.setAttribute("r", (4 + k * 16).toFixed(1)); ring.style.opacity = (1 - k).toFixed(2);
      }
    });
  }

  function loop(now) {
    raf = inView && !paused ? requestAnimationFrame(loop) : 0;
    const dt = last ? Math.min(50, now - last) : 0; last = raf ? now : 0;
    clock += dt; angle = (angle + dt / 15000 * 360) % 360; // a full turn every 15 s
    phone.style.setProperty("--ry", `${angle.toFixed(2)}deg`);
    if (x >= .98) {
      if (active < 0) activate(0, clock);
      else {
        if (clock - stepAt > 750) setState(active, "Verificado");
        if (clock - stepAt > 1900) activate((active + 1) % tags.length, clock);
      }
    } else if (active < 0) hud.now.textContent = x > .02 ? "Escaneando" : "Aguardando";
    lines(clock);
  }

  if (reduce) { // a still x-ray, every part already read
    xr.style.setProperty("--x", 1); xr.style.setProperty("--e", 1.7);
    tags.forEach((_, i) => setState(i, "Verificado"));
    hud.count.textContent = "06"; hud.status.textContent = "Análise concluída"; hud.now.textContent = "6 componentes";
    const draw = () => lines(0);
    addEventListener("load", draw); addEventListener("resize", draw); draw();
    return;
  }

  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (!inView) last = 0;
    if (inView && !raf && !paused) raf = requestAnimationFrame(loop);
  }).observe(xr);

  // WCAG 2.2.2: the loop can be paused
  const pauseBtn = $(".xray__pause", xr);
  pauseBtn.addEventListener("click", () => {
    paused = !paused;
    pauseBtn.setAttribute("aria-pressed", paused);
    pauseBtn.setAttribute("aria-label", paused ? "Retomar animação" : "Pausar animação");
    pauseBtn.querySelector("use").setAttribute("href", paused ? "#i-play" : "#i-pause");
    if (paused) { cancelAnimationFrame(raf); raf = 0; last = 0; }
    else if (inView && !raf) raf = requestAnimationFrame(loop);
  });

  // the scan is scrubbed by scroll: the shell peels away top-down and the layers pull apart
  window.xrayScroll = vh => {
    const r = xr.getBoundingClientRect();
    x = io(clamp((vh * .9 - r.top) / (r.height * .7)));
    xr.style.setProperty("--x", x.toFixed(3));
    xr.style.setProperty("--e", (1 + x * .8).toFixed(3));
    phone.style.setProperty("--scan", Math.sin(Math.PI * x).toFixed(3));
    if (x < .02 && active >= 0) { // scrolled back above the scan: reset the map
      [tags[active], layers[active], leads[active]].forEach(n => n.classList.remove("on"));
      tags.forEach((_, i) => setState(i, ""));
      active = -1; visited = 0; hud.count.textContent = "00"; hud.status.textContent = "Mapeamento";
    }
    if (paused) lines(clock); // keep leader lines attached while scrolling a paused scene
  };
  xrayScroll(innerHeight);
})();

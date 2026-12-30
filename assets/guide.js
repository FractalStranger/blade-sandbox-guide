// Behaviour for every guide page. Pages work without it; it adds playheads, the trainer, search and the menu.
{
  const $ = (s, root = document) => root.querySelector(s), $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const seconds = f => (f / 60).toFixed(2) + " s";

  // ---- a bookmark to a section that has moved to another page
  const wanted = decodeURIComponent(location.hash.slice(1));
  if (wanted && !document.getElementById(wanted)) {
    const now = { "tonalli-and-abilities": "tonalli", "your-build": "the-build-screen", "your-four-skills": "put-a-skill-on-a-combination", "two-rules": "good-to-know" }[wanted] || wanted;
    const there = (window.GUIDE_INDEX || []).find(e => e.u.endsWith("#" + now));
    if (there) location.replace(there.u);
  }

  // ---- action timelines: drag, play or use the slider
  for (const fig of $$(".tl")) {
    const len = +fig.dataset.len, events = JSON.parse(fig.dataset.events);
    const range = $("input", fig), out = $("output", fig), line = $(".head i", fig), play = $(".play", fig), grid = $(".grid", fig), track = $(".head", fig);
    let timer = 0;
    const show = f => {
      range.value = f;
      line.style.left = (f + 0.5) * 100 / len + "%";
      const active = [...new Set(events.filter(e => f >= e.s && f < e.e).map(e => e.k))];
      out.innerHTML = `Frame <b>${f}</b> (${seconds(f)}): `;
      out.append(active.join(", ") || "nothing active");
      range.setAttribute("aria-valuetext", out.textContent);
    };
    const stop = () => { cancelAnimationFrame(timer); timer = 0; play.textContent = "Play"; };
    play.onclick = () => {
      if (timer) return stop();
      play.textContent = "Stop";
      const from = +range.value >= len - 1 ? 0 : +range.value, t0 = performance.now();
      const tick = now => {
        const f = from + Math.max(0, Math.floor((now - t0) / 1000 * 15)); // quarter speed, so you can read it
        if (f >= len) { show(len - 1); return stop(); }
        show(f);
        timer = requestAnimationFrame(tick);
      };
      timer = requestAnimationFrame(tick);
    };
    range.oninput = () => { stop(); show(+range.value); };
    const scrub = e => {
      const r = track.getBoundingClientRect();
      stop();
      show(Math.max(0, Math.min(len - 1, Math.floor((e.clientX - r.left) / r.width * len))));
    };
    grid.onpointerdown = e => { if (e.clientX < track.getBoundingClientRect().left) return; grid.setPointerCapture(e.pointerId); scrub(e); };
    grid.onpointermove = e => { if (grid.hasPointerCapture(e.pointerId)) scrub(e); };
    const hit = events.find(e => e.k === "Hitbox");
    show(hit ? hit.s : 0);
  }

  // ---- deflect trainer: same rules as HitResolver (perfect window, then guard)
  const tr = $(".trainer");
  if (tr) {
    const n = k => +tr.dataset[k], len = n("len"), hit = n("hit"), perfect = n("perfect"), guard = n("guard"), lead = 5;
    const foe = $(".foe", tr), you = $(".you", tr), spark = $(".spark", tr), verdict = $(".verdict", tr), head = $(".lane i", tr);
    const bar = (sel, s, e) => { const b = $(sel, tr); b.hidden = false; b.style.left = s * 100 / len + "%"; b.style.width = Math.max(0, Math.min(len, e) - s) * 100 / len + "%"; };
    const reach = $(".reach", tr); // the second arm, in looks that hold the sword with two hands
    const turn = (g, a) => {
      g.setAttribute("transform", `translate(48 -101) rotate(${a})`);
      if (g !== you || !reach) return;
      const r = a * Math.PI / 180, dx = 52 - 17 * Math.cos(r), dy = 5 - 17 * Math.sin(r);
      reach.setAttribute("transform", `translate(-4 -106) rotate(${Math.atan2(dy, dx) * 180 / Math.PI}) scale(${Math.hypot(dx, dy) / 40} 1)`);
    };
    let timer = 0, frame = 0, pressed = -1, held = false, done = true;

    const foeAngle = f => {
      const a = hit - lead, b = n("hitEnd") + lead, mix = (x, y, t) => x + (y - x) * t;
      return f < a ? mix(20, -125, f / a) : f < hit ? mix(-125, -20, (f - a) / lead) : f < b ? mix(-20, 45, (f - hit) / (b - hit)) : mix(45, 20, (f - b) / (len - b));
    };
    const say = (title, text) => { verdict.innerHTML = "<b></b> "; verdict.firstChild.textContent = title; verdict.append(text); };
    const judge = () => {
      done = true;
      const early = pressed < 0 ? -1 : hit - pressed;
      if (early < 0) { say("Hit.", "No deflect was up when the blade arrived."); return; }
      const when = `You pressed ${early} frames (${seconds(early)}) before the hit.`;
      if (early < perfect) { spark.setAttribute("visibility", "visible"); say("Perfect deflect.", when); }
      else if (early < guard || held) say("Guarded, but too early for a perfect deflect.", `${when} Wait until the last ${perfect} frames.`);
      else say("Hit.", `${when} The deflect had already ended.`);
    };
    const draw = () => {
      turn(foe, foeAngle(frame));
      const since = pressed < 0 ? -1 : frame - pressed;
      const up = since >= 0 && (since < guard || held);
      turn(you, up ? -80 : 20);
      head.style.left = frame * 100 / len + "%";
      if (pressed >= 0) { bar(".y", pressed, pressed + perfect); bar(".g", pressed, Math.max(pressed + guard, held ? frame : 0)); }
    };
    const reset = () => { frame = 0; pressed = -1; held = false; done = false; $(".y", tr).hidden = $(".g", tr).hidden = true; spark.setAttribute("visibility", "hidden"); };
    const start = () => {
      cancelAnimationFrame(timer);
      reset();
      say("Watch the blade…", "");
      const speed = +$("input:checked", tr).value, delay = 500;
      let last = performance.now(), clock = -delay / 1000 * 60 * speed;
      const tick = now => {
        clock += (now - last) / 1000 * 60 * speed; last = now;
        frame = Math.max(0, Math.min(len, clock));
        if (!done && frame >= hit) judge();
        draw();
        timer = frame < len ? requestAnimationFrame(tick) : 0;
      };
      timer = requestAnimationFrame(tick);
    };
    const press = () => {
      if (!timer) return start();
      if (done || pressed >= 0) return;
      pressed = Math.round(frame); held = true;
    };
    $("#go", tr).onclick = start;
    const parry = $("#parry", tr);
    parry.onpointerdown = press;
    addEventListener("pointerup", () => held = false);
    addEventListener("keydown", e => {
      if (e.code !== "Space" || e.repeat) { if (e.code === "Space" && held) e.preventDefault(); return; }
      const inside = tr.contains(document.activeElement);
      if ($("#search").open || (!inside && !timer) || document.activeElement.id === "go" && !timer) return;
      e.preventDefault(); press();
    });
    addEventListener("keyup", e => { if (e.code === "Space") { if (timer) e.preventDefault(); held = false; } });
    bar(".r", hit, n("hitEnd"));
    frame = hit - lead; draw(); frame = 0; head.style.left = 0;
  }

  // ---- menu on small screens, and which section you are reading
  const nav = $("#nav"), toggle = $("#nav-toggle");
  const setNav = open => { nav.classList.toggle("open", open); toggle.setAttribute("aria-expanded", open); };
  toggle.onclick = () => setNav(!nav.classList.contains("open"));
  nav.onclick = e => { if (e.target.closest("a")) setNav(false); };
  const toc = $$(".toc a"), heads = toc.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))));
  const spy = () => {
    let k = heads.findLastIndex(h => h.getBoundingClientRect().top < 130);
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && scrollY > 0) k = heads.length - 1;
    toc.forEach((a, i) => a.classList.toggle("here", i === k));
  };
  addEventListener("scroll", spy, { passive: true });
  spy();

  // ---- search
  const dialog = $("#search"), box = $("#search-box"), list = $("#search-results");
  let picked = 0;
  const pick = k => {
    const links = $$("a", list);
    picked = links.length ? (k + links.length) % links.length : 0;
    links.forEach((a, i) => a.classList.toggle("on", i === picked));
    links[picked]?.scrollIntoView({ block: "nearest" });
  };
  const mark = (el, text, terms) => {
    const re = new RegExp("(" + terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
    text.split(re).forEach((part, i) => { if (i % 2) { const m = document.createElement("mark"); m.textContent = part; el.append(m); } else el.append(part); });
  };
  const search = () => {
    const terms = box.value.toLowerCase().split(/\s+/).filter(Boolean);
    list.replaceChildren();
    if (!terms.length) return;
    const found = (window.GUIDE_INDEX || []).map(s => {
      const h = s.h.toLowerCase(), t = s.t.toLowerCase();
      if (!terms.every(w => h.includes(w) || t.includes(w))) return null;
      return { s, score: terms.reduce((sum, w) => sum + (h.includes(w) ? 20 : 0) + Math.min(5, t.split(w).length - 1), 0) };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 12);
    for (const { s } of found) {
      const li = document.createElement("li"), a = document.createElement("a"), b = document.createElement("b"), small = document.createElement("small"), p = document.createElement("p");
      a.href = s.u; mark(b, s.h, terms); small.textContent = s.p;
      const at = Math.max(0, Math.min(...terms.map(w => { const k = s.t.toLowerCase().indexOf(w); return k < 0 ? 1e9 : k; })));
      const from = at > 1e8 ? 0 : Math.max(0, s.t.lastIndexOf(" ", Math.max(0, at - 40)) + 1);
      mark(p, (from ? "…" : "") + s.t.slice(from, from + 130) + (s.t.length > from + 130 ? "…" : ""), terms);
      a.append(b, small, p); li.append(a); list.append(li);
    }
    if (!found.length) { const li = document.createElement("li"); li.className = "none"; li.textContent = "Nothing found. Try one word, such as “cooldown”."; list.append(li); }
    pick(0);
  };
  const open = () => { if (!dialog.open) { dialog.showModal(); box.select(); } };
  $("#find").onclick = open;
  box.oninput = search;
  box.onkeydown = e => {
    if (e.key === "ArrowDown") { e.preventDefault(); pick(picked + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); pick(picked - 1); }
    else if (e.key === "Enter") { e.preventDefault(); $("a.on", list)?.click(); }
  };
  dialog.onclick = e => { if (e.target === dialog || e.target.closest("a")) dialog.close(); };
  addEventListener("keydown", e => {
    const typing = /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== "range" && e.target.type !== "radio";
    if ((e.key === "/" && !typing) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey))) { e.preventDefault(); open(); }
    if (e.key === "Escape") setNav(false);
  });
}

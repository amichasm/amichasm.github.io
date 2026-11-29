/* =====================================================================
   Amy's portfolio: the story engine
   Plain JS handles the basics; D3 (loaded in index.html) powers the
   story thread, hero blob + sparkles, skill map, typing, and springs.
   If someone prefers reduced motion, everything shows without movement.
   ===================================================================== */
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) root.classList.add("reduce");
  const hasD3 = typeof window.d3 !== "undefined";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Footer year
  $("#year").textContent = new Date().getFullYear();

  /* ---------- Mobile menu ---------- */
  const toggle = $(".nav-toggle");
  const links = $(".nav-links");
  toggle.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  $$("a", links).forEach((a) =>
    a.addEventListener("click", () => {
      links.classList.remove("open");
      toggle.setAttribute("aria-expanded", false);
      toggle.setAttribute("aria-label", "Open menu");
    })
  );

  /* ---------- Text splitting (letters for the hero, words for headings) ---------- */
  function splitChars(el) {
    let i = 0;
    const walk = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          for (const ch of child.textContent) {
            if (ch === " ") { frag.appendChild(document.createTextNode(" ")); continue; }
            const s = document.createElement("span");
            s.className = "char";
            s.textContent = ch;
            s.setAttribute("aria-hidden", "true");
            s.style.setProperty("--i", i++);
            frag.appendChild(s);
          }
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1) walk(child);
      });
    };
    walk(el);
  }

  function splitWords(el) {
    let i = 0;
    const wrap = (content) => {
      const w = document.createElement("span");
      w.className = "w";
      const inner = document.createElement("span");
      inner.style.setProperty("--i", i++);
      if (typeof content === "string") inner.textContent = content;
      else inner.appendChild(content);
      w.appendChild(inner);
      return w;
    };
    Array.from(el.childNodes).forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          frag.appendChild(/^\s+$/.test(part) ? document.createTextNode(" ") : wrap(part));
        });
        el.replaceChild(frag, child);
      } else if (child.nodeType === 1) {
        const marker = document.createTextNode("");
        el.replaceChild(marker, child);
        el.replaceChild(wrap(child), marker);
      }
    });
  }

  if (!reduce) {
    splitChars($(".hero-title"));
    $$('[data-reveal="words"]').forEach(splitWords);
  }

  /* ---------- Chat bubbles: typing dots, then the message types out ---------- */
  function prepBubble(b) {
    const text = b.textContent.trim();
    b.dataset.full = text;
    b.textContent = "";
    const sr = document.createElement("span");
    sr.className = "sr-only";
    sr.textContent = text;
    const vis = document.createElement("span");
    vis.className = "typed";
    vis.setAttribute("aria-hidden", "true");
    vis.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
    b.append(sr, vis);
  }

  function typeBubble(b) {
    if (!b || b.dataset.done) return;
    b.dataset.done = "1";
    const vis = $(".typed", b);
    const chars = Array.from(b.dataset.full);
    setTimeout(() => {
      vis.textContent = "";
      const txt = document.createElement("span");
      const caret = document.createElement("span");
      caret.className = "caret";
      vis.append(txt, caret);
      const done = () => setTimeout(() => caret.remove(), 700);
      if (!hasD3) { txt.textContent = chars.join(""); done(); return; }
      d3.select(txt)
        .transition()
        .duration(chars.length * 28)
        .ease(d3.easeLinear)
        .tween("text", () => (t) => { txt.textContent = chars.slice(0, Math.round(t * chars.length)).join(""); })
        .on("end", done);
    }, 900);
  }

  if (!reduce) $$("[data-type]").forEach(prepBubble);

  /* ---------- Count-up numbers ---------- */
  function countUp(el) {
    if (!hasD3 || reduce) return;
    const to = +el.dataset.to;
    if (!isFinite(to)) return;
    const pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    d3.select(el)
      .transition()
      .duration(1500)
      .ease(d3.easeCubicOut)
      .tween("text", () => {
        const i = d3.interpolateRound(0, to);
        return (t) => { el.textContent = pre + i(t) + suf; };
      });
  }

  /* ---------- Scroll reveals (staggered with a little delay per item) ---------- */
  $$("[data-stagger]").forEach((group) =>
    $$(":scope > [data-reveal]", group).forEach((el, i) => { el.style.transitionDelay = `${i * 110}ms`; })
  );

  function onReveal(el) {
    if (el.matches(".bubble-wrap")) typeBubble($("[data-type]", el));
    $$(".count", el).forEach(countUp);
    if (el.matches(".count")) countUp(el);
  }

  const revealEls = $$("[data-reveal]");
  if (reduce || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("in"));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          el.classList.add("in");
          io.unobserve(el);
          onReveal(el);
          setTimeout(() => { el.style.transitionDelay = ""; }, 1800);
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------- Nav: highlight the chapter on screen ---------- */
  const navAnchors = $$(".nav-links a");
  const navObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          navAnchors.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${entry.target.id}`));
        }
      });
    },
    { rootMargin: "-40% 0px -55% 0px" }
  );
  $$("section[id]").forEach((s) => navObserver.observe(s));

  /* ---------- Story thread + progress bar + timeline (all scroll-linked) ---------- */
  const main = $("main");
  const threadSvg = $(".story-thread");
  const threadLine = $(".thread-line");
  const threadDot = $(".thread-dot");
  const progressBar = $(".progress span");
  const tlWrap = $(".timeline-wrap");
  const tlProg = $(".timeline-progress");
  const tlItems = $$(".timeline li");
  let threadLen = 0;
  let anchors = [];

  function buildThread() {
    if (!hasD3) { threadSvg.style.display = "none"; return; }
    const mainRect = main.getBoundingClientRect();
    const tx = parseFloat(getComputedStyle(root).getPropertyValue("--thread-x")) || 36;
    anchors = $$(".thread-anchor")
      .filter((el) => el.offsetParent !== null)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { el, y: r.top - mainRect.top + r.height / 2 };
      })
      .sort((a, b) => a.y - b.y);
    if (anchors.length < 2) return;

    // Gently wiggle between anchors so it feels hand-drawn
    const pts = [];
    anchors.forEach((a, i) => {
      pts.push([tx, a.y]);
      const next = anchors[i + 1];
      if (next) pts.push([tx + (i % 2 ? -12 : 12), (a.y + next.y) / 2]);
    });
    const d = d3.line().curve(d3.curveMonotoneY)(pts);
    $$("path", threadSvg).forEach((p) => p.setAttribute("d", d));
    threadLen = threadLine.getTotalLength();
    threadLine.style.strokeDasharray = `${threadLen} ${threadLen}`;
    updateScroll();
  }

  function lengthAtY(path, len, y) {
    let lo = 0, hi = len;
    if (path.getPointAtLength(0).y >= y) return 0;
    for (let k = 0; k < 22; k++) {
      const mid = (lo + hi) / 2;
      if (path.getPointAtLength(mid).y < y) lo = mid; else hi = mid;
    }
    return lo;
  }

  function updateScroll() {
    const sy = window.scrollY, vh = window.innerHeight;
    const docH = root.scrollHeight;
    progressBar.style.transform = `scaleX(${clamp(sy / Math.max(1, docH - vh), 0, 1)})`;

    if (threadLen) {
      const mainTop = main.getBoundingClientRect().top + sy;
      const target = sy + vh * 0.62 - mainTop;
      const drawn = reduce ? threadLen : lengthAtY(threadLine, threadLen, target);
      threadLine.style.strokeDashoffset = threadLen - drawn;
      const p = threadLine.getPointAtLength(drawn);
      threadDot.setAttribute("cx", p.x);
      threadDot.setAttribute("cy", p.y);
      threadDot.style.opacity = drawn > 1 ? 1 : 0;
      anchors.forEach((a) => a.el.classList.toggle("reached", reduce || a.y <= target + 2));
    }

    if (tlWrap) {
      const r = tlWrap.getBoundingClientRect();
      const h = reduce ? r.height : clamp(vh * 0.62 - r.top, 0, r.height);
      tlProg.style.height = `${h}px`;
      tlItems.forEach((li) => li.classList.toggle("reached", li.getBoundingClientRect().top - r.top + 12 <= h));
    }
  }

  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; updateScroll(); });
  }, { passive: true });

  // Rebuild the thread whenever the page changes size (fonts, Instagram embeds, typing…)
  let rebuildQueued = false;
  const queueRebuild = () => {
    if (rebuildQueued) return;
    rebuildQueued = true;
    requestAnimationFrame(() => { rebuildQueued = false; buildThread(); });
  };
  if ("ResizeObserver" in window) new ResizeObserver(queueRebuild).observe(main);
  window.addEventListener("resize", queueRebuild);
  if (document.fonts) document.fonts.ready.then(queueRebuild);
  buildThread();
  updateScroll();

  /* ---------- Hero: parallax, morphing blob, sparkles, draggable chips ---------- */
  const hero = $(".hero");
  if (!reduce) {
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      hero.style.setProperty("--mx", (((e.clientX - r.left) / r.width) - 0.5) * 2);
      hero.style.setProperty("--my", (((e.clientY - r.top) / r.height) - 0.5) * 2);
    });
    hero.addEventListener("pointerleave", () => {
      hero.style.setProperty("--mx", 0);
      hero.style.setProperty("--my", 0);
    });
  }

  function starPath(r) {
    const k = r * 0.28;
    return `M0,${-r} Q${k},${-k} ${r},0 Q${k},${k} 0,${r} Q${-k},${k} ${-r},0 Q${-k},${-k} 0,${-r}Z`;
  }

  if (hasD3) {
    // Soft blob behind the photo that slowly changes shape
    const N = 8;
    const phases = d3.range(N).map(() => Math.random() * Math.PI * 2);
    const speeds = d3.range(N).map(() => 0.35 + Math.random() * 0.45);
    const radial = d3.lineRadial().curve(d3.curveBasisClosed).angle((d, i) => (i / N) * 2 * Math.PI).radius((d) => d);
    const blob = d3.select(".blob-path");
    const drawBlob = (s) => blob.attr("d", radial(d3.range(N).map((i) => 215 + 24 * Math.sin(s * speeds[i] + phases[i]))));
    drawBlob(0);

    // Drifting sparkles that scatter away from the cursor
    const sv = d3.select(".sparkles");
    let W = 0, H = 0;
    const size = () => { const r = sv.node().getBoundingClientRect(); W = r.width; H = r.height; };
    size();
    window.addEventListener("resize", size);
    const parts = d3.range(30).map((i) => ({
      x: Math.random() * W, y: Math.random() * H, r: 1.5 + Math.random() * 3,
      vy: 0.15 + Math.random() * 0.35, ph: Math.random() * 6.28, star: i % 5 === 0, ox: 0, oy: 0,
    }));
    const g = sv.selectAll("g").data(parts).join("g");
    g.filter((d) => d.star).append("path").attr("d", (d) => starPath(d.r * 2.4)).attr("fill", "#e48aae");
    g.filter((d) => !d.star).append("circle").attr("r", (d) => d.r).attr("fill", (d, i) => (i % 3 ? "#f6b8cf" : "#d9b8f0"));

    let mouse = null;
    hero.addEventListener("pointermove", (e) => {
      const r = sv.node().getBoundingClientRect();
      mouse = [e.clientX - r.left, e.clientY - r.top];
    });
    hero.addEventListener("pointerleave", () => { mouse = null; });

    if (reduce) {
      g.attr("transform", (d) => `translate(${d.x},${d.y})`).attr("opacity", 0.6);
    } else {
      let heroVisible = true;
      new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(hero);
      d3.timer((ms) => {
        if (!heroVisible) return;
        const s = ms / 1000;
        drawBlob(s);
        parts.forEach((p) => {
          p.y -= p.vy;
          if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
          let tx = 0, ty = 0;
          if (mouse) {
            const dx = p.x - mouse[0], dy = p.y - mouse[1], dist = Math.hypot(dx, dy);
            if (dist < 120 && dist > 0) {
              const f = ((120 - dist) / 120) * 30;
              tx = (dx / dist) * f; ty = (dy / dist) * f;
            }
          }
          p.ox += (tx - p.ox) * 0.1;
          p.oy += (ty - p.oy) * 0.1;
        });
        g.attr("transform", (p) => `translate(${p.x + Math.sin(s * 0.6 + p.ph) * 8 + p.ox},${p.y + p.oy})`)
          .attr("opacity", (p) => 0.35 + 0.45 * Math.abs(Math.sin(s * 0.9 + p.ph)));
      });
    }
  }

  // Chips: click to jump to that chapter; drag them and they spring back
  $$(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const f = chip.dataset.filter;
      if (f) applyFilter(f);
      const target = document.getElementById(chip.dataset.go);
      if (target) target.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    });
    if (!hasD3 || reduce) return;
    let dx = 0, dy = 0;
    d3.select(chip).call(
      d3.drag()
        .clickDistance(5)
        .on("start", () => {
          d3.select(chip).interrupt();
          chip.classList.add("dragging");
          dx = parseFloat(chip.style.getPropertyValue("--dx")) || 0;
          dy = parseFloat(chip.style.getPropertyValue("--dy")) || 0;
        })
        .on("drag", (e) => {
          dx += e.dx; dy += e.dy;
          chip.style.setProperty("--dx", `${dx}px`);
          chip.style.setProperty("--dy", `${dy}px`);
        })
        .on("end", () => {
          const sx = dx, sy = dy;
          d3.select(chip)
            .transition()
            .duration(1100)
            .ease(d3.easeElasticOut.amplitude(1).period(0.35))
            .styleTween("--dx", () => (t) => `${sx * (1 - t)}px`)
            .styleTween("--dy", () => (t) => `${sy * (1 - t)}px`)
            .on("end", () => chip.classList.remove("dragging"));
        })
    );
  });

  /* ---------- Skills: interactive force graph ---------- */
  function skillGraph() {
    const el = $("#skill-graph");
    if (!el) return;

    // HUBS: the three areas. SKILLS: each skill lists the area(s) it belongs to:
    // "cs" = Computer Science, "econ" = Economics, "design" = Design & Communications.
    // A skill in two areas floats between them.
    const HUBS = [
      { id: "cs", lines: ["Computer", "Science"] },
      { id: "econ", lines: ["Economics"] },
      { id: "design", lines: ["Design &", "Comms"] },
    ];
    const SKILLS = [
      ["C", ["cs"]], ["Python", ["cs"]], ["JavaScript", ["cs"]], ["HTML / CSS", ["cs"]], ["SQL", ["cs"]], ["Git", ["cs"]],
      ["Algorithms", ["cs"]], ["Discrete Math", ["cs"]], ["Generative AI", ["cs"]],
      ["Economic Analysis", ["econ"]], ["Microsoft Excel", ["econ"]],
      ["Graphic Design", ["design"]], ["Canva", ["design"]], ["Figma", ["design"]], ["Microsoft Word", ["design"]], ["User Research", ["design"]],
      ["Instagram Content", ["design"]], ["Copywriting", ["design"]], ["Event Promotion", ["design"]],
      ["Data Analysis", ["cs", "econ"]], ["Statistics", ["cs", "econ"]],
      ["UX Design", ["cs", "design"]], ["Usability Testing", ["cs", "design"]], ["Data Visualization", ["cs", "design"]],
      ["Market Research", ["econ", "design"]], ["Marketing", ["econ", "design"]],
    ];
    // Phones get a tidy grouped list instead of the bubble map (shown/hidden in CSS)
    const NAMES = { cs: "Computer Science", econ: "Economics", design: "Design & Communications" };
    const SHORT = { cs: "CS", econ: "Econ", design: "Design" };
    const groupsEl = document.createElement("div");
    groupsEl.className = "skill-groups";
    groupsEl.setAttribute("aria-hidden", "true"); // the screen-reader list already covers this
    const addGroup = (cls, title, items) => {
      const box = document.createElement("div");
      box.className = `sg sg-${cls}`;
      box.innerHTML = '<h3><i></i><span></span></h3><ul></ul>';
      $("h3 span", box).textContent = title;
      items.forEach(([name, tag]) => {
        const li = document.createElement("li");
        li.textContent = name;
        if (tag) { const t = document.createElement("small"); t.textContent = tag; li.appendChild(t); }
        $("ul", box).appendChild(li);
      });
      groupsEl.appendChild(box);
    };
    ["cs", "econ", "design"].forEach((g) =>
      addGroup(g, NAMES[g], SKILLS.filter(([, gs]) => gs.length === 1 && gs[0] === g).map(([n]) => [n])));
    addGroup("multi", "Where they overlap",
      SKILLS.filter(([, gs]) => gs.length > 1).map(([n, gs]) => [n, gs.map((g) => SHORT[g]).join(" + ")]));
    el.after(groupsEl);
    let i = 0;
    $$("li", groupsEl).forEach((li) => li.style.setProperty("--d", `${(i++ % 12) * 40}ms`));
    if ("IntersectionObserver" in window) {
      $$(".sg", groupsEl).forEach((box) => {
        const io = new IntersectionObserver(([e]) => {
          if (e.isIntersecting) { box.classList.add("in"); io.disconnect(); }
        }, { threshold: 0.2 });
        io.observe(box);
      });
    } else $$(".sg", groupsEl).forEach((b) => b.classList.add("in"));

    if (!hasD3) return;

    const nodes = [
      ...HUBS.map((h) => ({ ...h, hub: true, g: h.id })),
      ...SKILLS.map(([id, groups], i) => ({ id, groups, g: groups.length > 1 ? "multi" : groups[0], ph: i * 1.7 })),
    ];
    const links = [];
    SKILLS.forEach(([id, groups]) => groups.forEach((hub) => links.push({ source: hub, target: id })));
    const adj = new Map(nodes.map((n) => [n.id, new Set([n.id])]));
    links.forEach((l) => { adj.get(l.source).add(l.target); adj.get(l.target).add(l.source); });

    const svg = d3.select(el).append("svg");
    const grad = svg.append("defs").append("linearGradient").attr("id", "bridgeGrad").attr("x1", 0).attr("x2", 1);
    grad.append("stop").attr("offset", "0%").attr("stop-color", "#c93f74");
    grad.append("stop").attr("offset", "100%").attr("stop-color", "#8a4fb8");

    const link = svg.append("g").selectAll("line").data(links).join("line").attr("class", "link");
    const node = svg.append("g").selectAll("g").data(nodes).join("g")
      .attr("class", (d) => `node g-${d.g}${d.hub ? " hub" : ""}`);
    const inner = node.append("g").attr("class", "inner");
    inner.filter((d) => d.hub).append("circle").attr("r", 56);
    inner.filter((d) => !d.hub).append("rect");
    inner.append("text").attr("text-anchor", "middle").each(function (d) {
      const t = d3.select(this);
      const lines = d.lines || [d.id];
      lines.forEach((ln, i) =>
        t.append("tspan").attr("x", 0).attr("dy", i === 0 ? `${0.35 - (lines.length - 1) * 0.55}em` : "1.1em").text(ln)
      );
    });
    el.insertAdjacentHTML("beforeend", '<span class="graph-hint">drag the bubbles ✦</span>');

    const measure = () => {
      inner.filter((d) => !d.hub).each(function (d) {
        const w = d3.select(this).select("text").node().getComputedTextLength() + 30;
        d.w = w; d.h = 34;
        d3.select(this).select("rect").attr("x", -w / 2).attr("y", -17).attr("width", w).attr("height", 34).attr("rx", 17);
      });
      nodes.filter((d) => d.hub).forEach((d) => { d.w = d.h = 116; });
    };

    let W = el.clientWidth, H = el.clientHeight, narrow = W < 600;
    // Where each area's hub sits (a triangle on desktop, stacked on phones)
    const hubPos = () => (narrow
      ? { cs: [W * 0.5, H * 0.12], econ: [W * 0.27, H * 0.88], design: [W * 0.73, H * 0.88] }
      : { cs: [W * 0.17, H * 0.5], design: [W * 0.83, H * 0.23], econ: [W * 0.83, H * 0.78] });
    let HP = hubPos();
    const home = (d) => {
      if (d.hub) return HP[d.id];
      const pts = d.groups.map((g) => HP[g]);
      const x = d3.mean(pts, (p) => p[0]), y = d3.mean(pts, (p) => p[1]);
      if (pts.length > 1) return [x, y];
      // single-area skills orbit their hub, nudged a little toward the center
      return [x + (W / 2 - x) * 0.25, y + (H / 2 - y) * 0.25];
    };
    measure();
    nodes.forEach((d) => {
      const [hx, hy] = home(d);
      d.x = hx + (Math.random() - 0.5) * 100;
      d.y = hy + (Math.random() - 0.5) * 100;
    });

    const sim = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(links).id((d) => d.id).distance((l) => (l.target.g === "multi" ? 140 : 100)).strength(0.3))
      .force("charge", d3.forceManyBody().strength((d) => (d.hub ? -500 : -140)))
      .force("collide", d3.forceCollide().iterations(3))
      .alphaDecay(0.02)
      .stop();
    if (!reduce) {
      // A tiny drifting force so the bubbles "breathe"
      sim.force("breathe", () => {
        const s = performance.now() / 1000;
        nodes.forEach((n) => {
          if (n.hub || n.fx != null) return;
          n.vx += Math.sin(s * 0.8 + n.ph) * 0.03;
          n.vy += Math.cos(s * 0.7 + n.ph) * 0.03;
        });
      });
    }

    function layout() {
      W = el.clientWidth; H = el.clientHeight; narrow = W < 600; HP = hubPos();
      sim
        .force("x", d3.forceX((d) => home(d)[0]).strength((d) => (d.hub ? 0.6 : d.g === "multi" ? 0.25 : 0.08)))
        .force("y", d3.forceY((d) => home(d)[1]).strength((d) => (d.hub ? 0.6 : d.g === "multi" ? 0.25 : 0.08)));
      sim.force("collide").radius((d) => (d.hub ? 64 : (narrow ? d.w * 0.42 : d.w * 0.5) + 4));
    }
    layout();

    const render = () => {
      nodes.forEach((d) => {
        d.x = clamp(d.x, d.w / 2 + 6, W - d.w / 2 - 6);
        d.y = clamp(d.y, d.h / 2 + 6, H - d.h / 2 - 6);
      });
      node.attr("transform", (d) => `translate(${d.x},${d.y})`);
      link.attr("x1", (d) => d.source.x).attr("y1", (d) => d.source.y)
        .attr("x2", (d) => d.target.x).attr("y2", (d) => d.target.y);
    };
    sim.on("tick", render);

    // Hover: light up a skill and everything it connects to
    node
      .on("pointerenter", (e, d) => {
        const near = adj.get(d.id);
        const touches = (l) => l.source.id === d.id || l.target.id === d.id;
        node.classed("dim", (n) => !near.has(n.id));
        link.classed("hot", touches).classed("dim", (l) => !touches(l));
      })
      .on("pointerleave", () => {
        node.classed("dim", false);
        link.classed("hot", false).classed("dim", false);
      });

    // Drag any bubble around
    node.call(
      d3.drag()
        .on("start", function (e, d) {
          if (!e.active) sim.alphaTarget(0.3).restart();
          d.fx = d.x; d.fy = d.y;
          d3.select(this).raise();
        })
        .on("drag", (e, d) => {
          d.fx = clamp(e.x, d.w / 2, W - d.w / 2);
          d.fy = clamp(e.y, d.h / 2, H - d.h / 2);
        })
        .on("end", (e, d) => {
          if (!e.active) sim.alphaTarget(reduce ? 0 : 0.015);
          d.fx = null; d.fy = null;
        })
    );

    if (reduce) {
      sim.tick(300);
      render();
      return;
    }

    // Bubbles pop in when the chapter scrolls into view, and pause when off screen
    inner.attr("transform", "scale(0)");
    link.attr("opacity", 0);
    let started = false;
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        if (!started) {
          started = true;
          sim.alpha(1).alphaTarget(0.015).restart();
          inner.transition()
            .delay((d, i) => (d.hub ? 0 : 250 + i * 45))
            .duration(700)
            .ease(d3.easeBackOut.overshoot(1.8))
            .attr("transform", "scale(1)");
          link.transition().delay(700).duration(900).attr("opacity", 1);
        } else sim.restart();
      } else if (started) sim.stop();
    }, { threshold: 0.2 }).observe(el);

    if ("ResizeObserver" in window) {
      new ResizeObserver(() => { measure(); layout(); if (started) sim.alpha(0.5).restart(); else render(); }).observe(el);
    }
  }
  skillGraph();

  /* ---------- Projects: animated filter + 3D tilt on hover ---------- */
  const filterButtons = $$(".filter-btn");
  const projects = $$(".project");

  function applyFilter(f) {
    filterButtons.forEach((b) => b.classList.toggle("active", b.dataset.filter === f));
    let shown = 0;
    projects.forEach((p) => {
      const show = f === "all" || p.dataset.category.split(" ").includes(f);
      if (!hasD3 || reduce) { p.classList.toggle("hidden", !show); return; }
      const sel = d3.select(p).interrupt().style("transition", "transform .2s ease-out, box-shadow .3s");
      if (show) {
        const wasHidden = p.classList.contains("hidden");
        p.classList.remove("hidden");
        p.classList.add("in");
        if (wasHidden) {
          sel.style("opacity", 0).style("scale", "0.85")
            .transition().delay(shown * 80).duration(550).ease(d3.easeBackOut)
            .style("opacity", 1).style("scale", "1");
        }
        shown++;
      } else if (!p.classList.contains("hidden")) {
        sel.transition().duration(220).style("opacity", 0).style("scale", "0.85")
          .on("end", () => p.classList.add("hidden"));
      }
    });
  }
  filterButtons.forEach((btn) => btn.addEventListener("click", () => applyFilter(btn.dataset.filter)));

  if (!reduce && window.matchMedia("(hover: hover)").matches) {
    [...projects, ...$$(".course")].forEach((p) => {
      p.addEventListener("pointermove", (e) => {
        const r = p.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        p.style.transform = `perspective(800px) rotateX(${-y * 8}deg) rotateY(${x * 10}deg) translateY(-4px)`;
      });
      p.addEventListener("pointerleave", () => { p.style.transform = ""; });
    });
  }

  /* ---------- Pop-ups (certificate, Scratch game): any [data-dialog] button opens one ---------- */
  $$("[data-dialog]").forEach((btn) => {
    const dlg = document.getElementById(btn.dataset.dialog);
    if (!dlg || typeof dlg.showModal !== "function") return;
    btn.addEventListener("click", () => {
      // Embedded content (like the game) only loads when opened
      $$("iframe[data-src]", dlg).forEach((f) => { if (!f.src) f.src = f.dataset.src; });
      dlg.showModal();
      $$(".count", dlg).forEach(countUp);
    });
  });
  $$("dialog").forEach((dlg) => {
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    // Unload embeds on close so a game doesn't keep playing in the background
    dlg.addEventListener("close", () => $$("iframe[data-src]", dlg).forEach((f) => f.removeAttribute("src")));
  });

  /* ---------- Journey: highlight one area of experience at a time ---------- */
  const tlKeys = $$(".tl-key");
  const timeline = $(".timeline");
  tlKeys.forEach((key) => {
    key.addEventListener("click", () => {
      const g = key.dataset.group;
      tlKeys.forEach((k) => {
        const on = k === key;
        k.classList.toggle("active", on);
        k.setAttribute("aria-pressed", on);
      });
      timeline.classList.toggle("is-filtered", g !== "all");
      $$("li[data-group]", timeline).forEach((li) => li.classList.toggle("dim", g !== "all" && !li.dataset.group.split(" ").includes(g)));
    });
  });

  /* ---------- Contact: little hearts float up from "Email me" ---------- */
  const heartBtn = $(".heart-btn");
  if (heartBtn && hasD3 && !reduce) {
    let last = 0;
    const spawn = () => {
      const now = performance.now();
      if (now - last < 110) return;
      last = now;
      d3.select(heartBtn).append("span")
        .attr("class", "float-heart")
        .attr("aria-hidden", "true")
        .text(Math.random() < 0.5 ? "♡" : "♥")
        .style("left", `${15 + Math.random() * 70}%`)
        .style("top", "-4px")
        .style("opacity", 1)
        .transition()
        .duration(1200 + Math.random() * 500)
        .ease(d3.easeCubicOut)
        .style("top", `${-50 - Math.random() * 40}px`)
        .style("opacity", 0)
        .style("transform", `translateX(${(Math.random() - 0.5) * 40}px) rotate(${(Math.random() - 0.5) * 40}deg)`)
        .remove();
    };
    heartBtn.addEventListener("pointerenter", spawn);
    heartBtn.addEventListener("pointermove", spawn);
  }

  /* ---------- Beyond: music notes float up from the singing card ---------- */
  const sing = $(".interest-sing");
  if (sing && hasD3 && !reduce) {
    const vis = $(".interest-visual", sing);
    let lastNote = 0;
    const note = () => {
      const now = performance.now();
      if (now - lastNote < 260) return;
      lastNote = now;
      d3.select(vis).append("span")
        .attr("class", "float-note").attr("aria-hidden", "true")
        .text(["\u266A", "\u266B", "\u266C"][Math.floor(Math.random() * 3)])
        .style("left", `${20 + Math.random() * 60}%`).style("top", "60%").style("opacity", 1)
        .transition().duration(1400 + Math.random() * 500).ease(d3.easeCubicOut)
        .style("top", `${-5 - Math.random() * 15}%`).style("opacity", 0)
        .style("transform", `translateX(${(Math.random() - 0.5) * 60}px) rotate(${(Math.random() - 0.5) * 50}deg)`)
        .remove();
    };
    sing.addEventListener("pointerenter", note);
    sing.addEventListener("pointermove", note);
  }

  /* ---------- Beyond: makeup shade picker ---------- */
  const glam = $(".interest-glam");
  if (glam) {
    const label = $(".glam-shade", glam);
    $$(".swatch", glam).forEach((sw) => {
      sw.addEventListener("click", () => {
        $$(".swatch", glam).forEach((o) => { o.classList.toggle("active", o === sw); o.setAttribute("aria-pressed", o === sw); });
        glam.style.setProperty("--c", sw.style.getPropertyValue("--c"));
        label.textContent = sw.dataset.name;
        label.classList.remove("pop"); void label.offsetWidth; label.classList.add("pop");
      });
    });
  }

  /* ---------- Beyond: record player ("my current favorite tunes") ----------
     Edit this list to change the records. Album art and 30-second previews are
     looked up automatically from Apple Music by title + artist. */
  const TUNES = [
    {"title": "Alguien Que Te Amaba", "artist": "KAROL G", "preview": "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/59/54/0f/59540f4d-338b-d752-7f03-8a9ed3947874/mzaf_15005249266867167792.plus.aac.p.m4a", "art": "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/2b/66/b2/2b66b26c-ab23-faa1-c4ee-06fa2cce8f76/26UM1IM00558.rgb.jpg/600x600bb.jpg"},
    {"title": "expectations (remix)", "artist": "Olivia Rodrigo ft. Chappell Roan", "preview": "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/da/c7/d9/dac7d988-f12e-1d34-d4c4-7dd4f4845609/mzaf_17539801478792412522.plus.aac.p.m4a", "art": "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/d2/3c/b2/d23cb283-5f3e-7433-bc41-86c7d77c4503/26UM1IM29619.rgb.jpg/600x600bb.jpg"},
    {"title": "DtMF", "artist": "Bad Bunny", "preview": "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/d9/ea/9c/d9ea9c1c-4b31-c448-0882-f9bae822e1fd/mzaf_3206041669449949150.plus.aac.p.m4a", "art": "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/90/5e/7e/905e7ed5-a8fa-a8f3-cd06-0028fdf3afaa/199066342442.jpg/600x600bb.jpg"},
    {"title": "Stand By Me", "artist": "Ben E. King", "preview": "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/18/ad/fb/18adfbac-3fbd-756c-d259-6daf41f902f2/mzaf_12768986125082088263.plus.aac.p.m4a", "art": "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/46/75/80/467580f9-1f8d-5c80-ac48-34e0f1a56816/081227297060.jpg/600x600bb.jpg"},
    {"title": "hate that i made you love me", "artist": "Ariana Grande", "preview": "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/cd/fb/65/cdfb65fe-7d80-abde-0153-d698d1e7bde1/mzaf_14991009929085569283.plus.aac.p.m4a", "art": "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/56/f4/96/56f49612-02dd-83f4-44fe-d2118cc70707/26UMGIM51129.rgb.jpg/600x600bb.jpg"},
    {"title": "Wicked Game", "artist": "Chris Isaak", "preview": "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/30/3c/a0/303ca009-d505-1f07-6289-b46a9eb1b0bf/mzaf_3033174643477317223.plus.aac.p.m4a", "art": "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/67/e9/0f/67e90f2d-c229-3572-5f0f-d615dfeaa652/00792755800553_Cover.jpg/600x600bb.jpg"},
  ];
  const tunesDlg = $("#tunes-dialog");
  if (tunesDlg) {
    const svg = $(".turntable", tunesDlg);
    const arm = $(".tonearm", svg);
    const vinyl = $(".vinyl", svg);
    const labelArt = $(".label-art", svg);
    const labelBg = $(".label-bg", svg);
    const audio = $(".tunes-audio", tunesDlg);
    const playBtn = $(".tunes-play", tunesDlg);
    const nowTitle = $(".now-title", tunesDlg);
    const nowArtist = $(".now-artist", tunesDlg);
    const wrap = $(".turntable-wrap", tunesDlg);
    const LABELS = ["#c93f74", "#8a4fb8", "#d06d45", "#b0577f", "#6d3f95", "#e07a9b"];
    const START = 21, END = 36, PLAY_MIN = 13, MAX = 38; // tonearm angles (degrees)
    let cur = -1, angle = 0, playing = false, dragging = false, ready = false, lastFloat = 0;

    const setArm = (a, settle) => {
      angle = a;
      arm.classList.toggle("settle", !!settle);
      arm.style.transform = `rotate(${a}deg)`;
    };
    const setPlaying = (on) => {
      playing = on;
      svg.classList.toggle("playing", on);
      playBtn.textContent = on ? "❚❚ Lift the needle" : "▶ Drop the needle";
    };
    const stop = (toRest) => {
      audio.pause();
      setPlaying(false);
      if (toRest) setArm(0, true);
    };
    const play = () => {
      const t = TUNES[cur];
      if (!t || !t.preview) { nowArtist.textContent = "Preview unavailable for this one"; setArm(0, true); return; }
      audio.play().then(() => { setPlaying(true); requestAnimationFrame(tick); })
        .catch(() => { setPlaying(false); setArm(0, true); });
    };
    function tick() {
      if (!playing) return;
      if (!dragging && audio.duration) setArm(START + (END - START) * (audio.currentTime / audio.duration));
      const now = performance.now();
      if (hasD3 && !reduce && now - lastFloat > 650) {
        lastFloat = now;
        d3.select(wrap).append("span").attr("class", "tunes-float").attr("aria-hidden", "true")
          .text(["♪", "♫", "♬"][Math.floor(Math.random() * 3)])
          .style("left", `${35 + Math.random() * 25}%`).style("top", "35%").style("opacity", 1)
          .transition().duration(1600).ease(d3.easeCubicOut)
          .style("top", "-4%").style("opacity", 0)
          .style("transform", `translateX(${(Math.random() - 0.5) * 120}px) rotate(${(Math.random() - 0.5) * 50}deg)`)
          .remove();
      }
      requestAnimationFrame(tick);
    }

    const loadRecord = (i) => {
      if (i === cur) return;
      stop(true);
      cur = i;
      const t = TUNES[i];
      $$(".record", tunesDlg).forEach((r) => {
        const on = +r.dataset.i === i;
        r.classList.toggle("active", on);
        r.setAttribute("aria-pressed", on);
      });
      labelBg.setAttribute("fill", LABELS[i % LABELS.length]);
      if (t.art) labelArt.setAttribute("href", t.art); else labelArt.removeAttribute("href");
      audio.src = t.preview || "";
      playBtn.disabled = !t.preview;
      nowTitle.textContent = t.title;
      nowArtist.textContent = t.preview ? t.artist + " · drag the needle onto the record" : t.artist;
      vinyl.classList.remove("swap"); void vinyl.getBBox(); vinyl.classList.add("swap");
    };

    const buildRecords = () => {
      const half = Math.ceil(TUNES.length / 2);
      TUNES.forEach((t, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "record";
        b.dataset.i = i;
        b.setAttribute("aria-pressed", "false");
        b.setAttribute("aria-label", `${t.title} by ${t.artist}`);
        b.innerHTML = '<span class="sleeve"><span class="disc"></span><img class="cover" alt="" /></span><span class="rec-title"></span><span class="rec-artist"></span>';
        $(".rec-title", b).textContent = t.title;
        $(".rec-artist", b).textContent = t.artist;
        b.addEventListener("click", () => loadRecord(i));
        $(i < half ? ".crate-left" : ".crate-right", tunesDlg).appendChild(b);
      });
    };

    const lookup = (t, i) =>
      (t.preview && t.art ? Promise.resolve() : fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=1&term=${encodeURIComponent(t.title + " " + t.artist)}`)
        .then((r) => r.json())
        .then((d) => {
          const hit = d.results && d.results[0];
          if (hit) {
            t.preview = t.preview || hit.previewUrl;
            t.art = t.art || (hit.artworkUrl100 || "").replace("100x100bb", "600x600bb");
          }
        })
        .catch(() => {}))
        .then(() => {
          const img = $(`.record[data-i="${i}"] .cover`, tunesDlg);
          if (img && t.art) img.src = t.art;
          if (i === cur) { const c = cur; cur = -1; loadRecord(c); }
        });

    const init = () => {
      if (ready) return;
      ready = true;
      buildRecords();
      loadRecord(0);
      TUNES.forEach(lookup);
    };
    $$('[data-dialog="tunes-dialog"]').forEach((b) => b.addEventListener("click", init));
    tunesDlg.addEventListener("close", () => stop(true));
    audio.addEventListener("ended", () => { stop(true); audio.currentTime = 0; });

    // Drag the tonearm: drop it on the record to play (where you drop it sets the spot in the song)
    const toSvg = (e) => {
      const pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      return pt.matrixTransform(svg.getScreenCTM().inverse());
    };
    const onMove = (e) => {
      if (!dragging) return;
      const p = toSvg(e);
      const a = Math.atan2(-(p.x - 345), p.y - 55) * 180 / Math.PI;
      setArm(Math.max(0, Math.min(MAX, a)));
    };
    const release = () => {
      if (!dragging) return;
      dragging = false;
      arm.classList.remove("dragging");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      const t = TUNES[cur];
      if (angle >= PLAY_MIN && t && t.preview) {
        // A fresh drop always starts the song from the top (the needle lands on the outer groove);
        // moving the needle while a song is already playing skips through it.
        const a = playing ? Math.max(START, Math.min(END, angle)) : START;
        setArm(a, true);
        const seek = () => { audio.currentTime = playing && audio.duration ? ((a - START) / (END - START)) * audio.duration * 0.98 : 0; };
        if (audio.readyState >= 1) seek(); else audio.addEventListener("loadedmetadata", seek, { once: true });
        audio.muted = false;
        if (audio.paused) play();
        else if (!playing) { setPlaying(true); requestAnimationFrame(tick); }
      } else {
        if (angle >= PLAY_MIN && t) nowArtist.textContent = t.art ? "Preview unavailable for this one" : "Still loading, try again in a second";
        audio.muted = false;
        stop(true);
      }
    };
    arm.addEventListener("pointerdown", (e) => {
      dragging = true;
      arm.classList.add("dragging");
      arm.classList.remove("settle");
      e.preventDefault();
      // Start the audio (muted) right now, inside the click, so browsers allow it to play on drop
      const t = TUNES[cur];
      if (!playing && t && t.preview) { audio.muted = true; audio.play().catch(() => {}); }
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", release);
      window.addEventListener("pointercancel", release);
    });

    playBtn.addEventListener("click", () => {
      if (playing) { stop(true); return; }
      setArm(START, true);
      setTimeout(play, reduce ? 0 : 650);
    });
  }

  /* ---------- Beyond: "Travel with me" globe ----------
     To add a trip, copy a line in PLACES:
       name, where (country or state), coords: [longitude, latitude], when, caption,
       photos: ["images/travel/your-photo.jpg", ...]
     Places with photos glow and fly you there; places with no photos yet show as small white dots. */
  const HOME = { name: "Cambridge, MA", where: "Home base", coords: [-71.1167, 42.377], when: "Home base",
    caption: "Home base for now, at Harvard. Every trip starts (and ends) here.", photos: [] };
  // label = what the pin and stop button say (the country, or the city for U.S. trips)
  // name = the city, shown when someone clicks the pin
  const PLACES = [
    { label: "New York City", name: "New York City", where: "New York, USA", coords: [-74.006, 40.7128], when: "", caption: "", photos: [] },
    { label: "Chicago", name: "Chicago", where: "Illinois, USA", coords: [-87.6298, 41.8781], when: "", caption: "", photos: [] },
    { label: "Canada", name: "Niagara Falls", where: "Ontario, Canada", coords: [-79.0849, 43.0896], when: "", caption: "", photos: [] },
    { label: "Mexico", name: "Cancún", where: "Mexico", coords: [-86.8515, 21.1619], when: "", caption: "", photos: [] },
    { label: "Puerto Rico", name: "San Juan", where: "Puerto Rico", coords: [-66.1057, 18.4655], when: "", caption: "", photos: [] },
    { label: "Dominican Republic", name: "Punta Cana", where: "Dominican Republic", coords: [-68.3725, 18.582], when: "", caption: "", photos: [] },
    { label: "Ecuador", name: "Cuenca", where: "Ecuador", coords: [-79.0059, -2.9001], when: "", caption: "", photos: [] },
    { label: "Galápagos Islands", name: "Galápagos Islands", where: "Ecuador", coords: [-90.3133, -0.7432], when: "", caption: "", photos: [] },
    { label: "Peru", name: "Peru", where: "South America", coords: [-77.0428, -12.0464], when: "", caption: "", photos: [] },
    // A dream trip? Add it with someday: true and it shows as a small white dot, e.g.
    // { label: "Japan", name: "Tokyo", where: "Japan", coords: [139.6917, 35.6895], someday: true },
  ];

  const travelDlg = $("#travel-dialog");
  if (travelDlg && hasD3) {
    const W = 500, R = 228, K_MAX = 8, K_ARRIVE = 3.4;
    const svgEl = $(".globe", travelDlg);
    const svg = d3.select(svgEl);
    const tip = $(".globe-tip", travelDlg);
    const stopsEl = $(".trip-stops", travelDlg);
    const emptyEl = $(".trip-empty", travelDlg);
    const cardEl = $(".trip-card", travelDlg);
    const lightbox = $(".trip-lightbox", travelDlg);
    const all = [HOME, ...PLACES];
    const canVisit = (p) => !p.someday;
    const lbl = (p) => p.label || p.name;

    let rot = [-HOME.coords[0] + 25, -HOME.coords[1] + 12, 0];
    let k = 1;
    let plane = HOME.coords.slice();
    let heading = 0;
    let flying = false;
    let route = null;   // { from, to, now } while flying
    const trails = [];  // finished flights
    let current = null;
    let land = null;

    const proj = d3.geoOrthographic().translate([W / 2, W / 2]).clipAngle(90).precision(0.4);
    const path = d3.geoPath(proj);
    const center = () => [-rot[0], -rot[1]];
    const onFront = (c) => d3.geoDistance(c, center()) < Math.PI / 2 - 0.03;

    const defs = svg.append("defs");
    const og = defs.append("radialGradient").attr("id", "globe-ocean").attr("cx", "38%").attr("cy", "32%");
    og.append("stop").attr("offset", "0").attr("stop-color", "#ffffff");
    og.append("stop").attr("offset", "1").attr("stop-color", "#fbdde8");
    const hg = defs.append("radialGradient").attr("id", "globe-halo");
    hg.append("stop").attr("offset", ".8").attr("stop-color", "#f7b8cf").attr("stop-opacity", ".55");
    hg.append("stop").attr("offset", "1").attr("stop-color", "#f7b8cf").attr("stop-opacity", "0");

    const halo = svg.append("circle").attr("class", "halo").attr("cx", W / 2).attr("cy", W / 2);
    const ocean = svg.append("path").attr("class", "ocean").datum({ type: "Sphere" });
    const grat = svg.append("path").attr("class", "graticule").datum(d3.geoGraticule10());
    const landG = svg.append("g");
    const trailP = svg.append("path").attr("class", "trail");
    const aheadP = svg.append("path").attr("class", "route-ahead");
    const doneP = svg.append("path").attr("class", "route-done");
    const planeG = svg.append("g").attr("class", "plane").attr("aria-hidden", "true");
    const pinsG = svg.append("g"); // pins sit above the plane so a landed plane never hides them
    const PLANE = "M15 0L5-2.2-1.5-12H-5L-1.2-2.2H-8.5L-11.5-6.5H-14L-12 0-14 6.5H-11.5L-8.5 2.2H-1.2L-5 12H-1.5L5 2.2Z";
    planeG.append("path").attr("class", "shadow").attr("d", PLANE);
    const planeBody = planeG.append("path").attr("d", PLANE);

    // Pins
    const pins = pinsG.selectAll("g").data(all).join("g")
      .attr("class", (d) => `gpin ${d === HOME ? "gpin-home gpin-on" : canVisit(d) ? "gpin-on" : "gpin-off"}`);
    pins.filter((d) => canVisit(d))
      .attr("tabindex", 0).attr("role", "button")
      .attr("aria-label", (d) => (d === HOME ? `Fly home to ${d.name}` : `Fly to ${lbl(d)} and see photos`))
      .append("circle").attr("class", "ring").attr("r", 8);
    pins.append("circle").attr("class", "dot").attr("r", (d) => (canVisit(d) ? 7 : 4.5));
    pins.filter((d) => d !== HOME).append("text").attr("x", 12).attr("y", 4).text(lbl);

    const showTip = (d, ev) => {
      const box = svgEl.getBoundingClientRect(), wrap = svgEl.parentElement.getBoundingClientRect();
      const [x, y] = proj(d.coords);
      tip.textContent = d === HOME ? `${d.name} · Home base` : canVisit(d) ? `${lbl(d)} · Tap to fly here` : `${lbl(d)} · Someday!`;
      tip.style.left = `${box.left - wrap.left + (x / W) * box.width}px`;
      tip.style.top = `${box.top - wrap.top + (y / W) * box.height}px`;
      tip.classList.add("show");
    };
    const hideTip = () => tip.classList.remove("show");
    pins.on("pointerenter focus", (ev, d) => showTip(d, ev)).on("pointerleave blur", hideTip);
    pins.filter((d) => canVisit(d))
      .on("click", (ev, d) => { ev.stopPropagation(); flyTo(d); })
      .on("keydown", (ev, d) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); flyTo(d); } });

    function render() {
      proj.scale(R * k).rotate(rot);
      halo.attr("r", R * k + 16);
      ocean.attr("d", path);
      grat.attr("d", path);
      if (land) land.attr("d", path);
      trailP.attr("d", trails.length ? path({ type: "MultiLineString", coordinates: trails }) : null);
      aheadP.attr("d", route ? path({ type: "LineString", coordinates: [route.from, route.to] }) : null);
      doneP.attr("d", route ? path({ type: "LineString", coordinates: [route.from, route.now] }) : null);
      // Place each label to the right, else the left, else above/below, else hide it (no overlaps)
      const boxes = [];
      const hit = (b) => boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
      const order = pins.nodes().map((n) => [n, n.__data__]).sort((a, b) => (b[1] === current) - (a[1] === current));
      order.forEach(([node, d]) => {
        const vis = onFront(d.coords);
        node.style.display = vis ? "" : "none";
        if (!vis) return;
        const [x, y] = proj(d.coords);
        node.setAttribute("transform", `translate(${x},${y})`);
        boxes.push([x - 8, y - 8, x + 8, y + 8]);
      });
      order.forEach(([node, d]) => {
        const label = node.querySelector("text");
        if (!label || node.style.display === "none") return;
        const [x, y] = proj(d.coords);
        const w = lbl(d).length * 7 + 4;
        const spots = [
          [12, 4, "start", [x + 10, y - 8, x + 12 + w, y + 7]],
          [-12, 4, "end", [x - 12 - w, y - 8, x - 10, y + 7]],
          [0, -14, "middle", [x - w / 2, y - 26, x + w / 2, y - 10]],
          [0, 22, "middle", [x - w / 2, y + 10, x + w / 2, y + 26]],
        ];
        const spot = spots.find((sp) => !hit(sp[3]) && sp[3][0] > 0 && sp[3][2] < W);
        label.style.display = spot ? "" : "none";
        if (!spot) return;
        label.setAttribute("x", spot[0]); label.setAttribute("y", spot[1]); label.setAttribute("text-anchor", spot[2]);
        boxes.push(spot[3]);
      });
      const pv = onFront(plane);
      planeG.style("display", pv ? null : "none");
      if (pv) {
        const [x, y] = proj(plane);
        const lift = route ? 1 + 0.45 * Math.sin(Math.PI * route.t) : 1;
        planeBody.attr("transform", `translate(${x},${y - (lift - 1) * 16}) rotate(${heading}) scale(${1.15 * lift})`);
        planeG.select(".shadow").attr("transform", `translate(${x + 3},${y + 4}) rotate(${heading}) scale(1.1)`).style("opacity", route ? 1 - route.lift : 1);
      }
    }

    // Drag to spin, pinch/scroll to zoom
    let prev = d3.zoomIdentity;
    const zoom = d3.zoom().scaleExtent([1, K_MAX]).clickDistance(5)
      .on("start", hideTip)
      .on("zoom", (e) => {
        const t = e.transform;
        if (flying) { prev = t; return; }
        const se = e.sourceEvent;
        if (se && /move/.test(se.type)) {
          const deg = 57.3 / (R * k);
          rot[0] += (t.x - prev.x) * deg;
          rot[1] = clamp(rot[1] - (t.y - prev.y) * deg, -80, 80);
        }
        prev = t;
        k = t.k;
        render();
      });
    svg.call(zoom).on("dblclick.zoom", null);
    const syncZoom = () => { prev = d3.zoomIdentity.scale(k); svg.call(zoom.transform, prev); };
    const zoomBy = (f) => {
      if (flying) return;
      const k0 = k, k1 = clamp(k * f, 1, K_MAX);
      d3.transition().duration(reduce ? 0 : 450).ease(d3.easeCubicOut)
        .tween("zoom", () => (t) => { k = k0 + (k1 - k0) * t; render(); })
        .on("end", syncZoom);
    };
    $(".gz-in", travelDlg).addEventListener("click", () => zoomBy(1.6));
    $(".gz-out", travelDlg).addEventListener("click", () => zoomBy(1 / 1.6));
    $(".gz-home", travelDlg).addEventListener("click", () => flyTo(HOME));

    // Fly the plane along the great circle, with the globe following it, then zoom in
    function flyTo(place) {
      if (flying) return;
      hideTip();
      const from = plane.slice(), to = place.coords.slice();
      const dist = d3.geoDistance(from, to);
      const along = d3.geoInterpolate(from, to);
      const c0 = center(), k0 = k;
      const kCruise = dist > 0.5 ? 1 : Math.min(k0, 1.8);
      const dur = reduce ? 0 : (dist < 0.001 ? 900 : 1700 + dist * 1300);
      flying = true;
      if (dist > 0.001) route = { from, to, now: from, t: 0, lift: 0 };
      markActive(place);
      const step = (t) => {
        const e = d3.easeCubicInOut(t);
        const p = dist > 0.001 ? along(e) : to;
        if (dist > 0.001) {
          const e0 = Math.min(e, 0.99);
          const a = proj(along(e0)), b = proj(along(e0 + 0.01));
          if (a && b && (Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) > 0.05)) heading = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
          route.now = p; route.t = t; route.lift = Math.sin(Math.PI * t) * 0.8;
        }
        plane = p;
        const c = d3.geoInterpolate(c0, p)(Math.min(1, t / 0.3));
        rot = [-c[0], -c[1], 0];
        k = t < 0.5 ? k0 + (kCruise - k0) * d3.easeCubicOut(t / 0.5) : kCruise + (K_ARRIVE - kCruise) * d3.easeCubicInOut((t - 0.5) / 0.5);
        render();
      };
      const finish = () => {
        step(1);
        if (route) { trails.push([route.from, route.to]); route = null; }
        flying = false;
        syncZoom();
        render();
        showTrip(place);
      };
      if (dur === 0) { finish(); return; }
      const timer = d3.timer((ms) => {
        const t = Math.min(1, ms / dur);
        step(t);
        if (t >= 1) { timer.stop(); finish(); }
      });
    }

    function markActive(place) {
      current = place;
      pins.classed("active", (d) => d === place);
      $$("button", stopsEl).forEach((b, i) => b.setAttribute("aria-pressed", all[i] === place));
    }

    function showTrip(place) {
      emptyEl.hidden = true;
      cardEl.hidden = false;
      $(".trip-when", cardEl).textContent = [place.where, place.when].filter(Boolean).join(" · ");
      $(".trip-name", cardEl).textContent = place.name;
      $(".trip-caption", cardEl).textContent = place.caption || "";
      const box = $(".trip-photos", cardEl);
      box.innerHTML = "";
      (place.photos || []).forEach((src, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.style.setProperty("--i", i);
        b.setAttribute("aria-label", `View ${place.name} photo ${i + 1} larger`);
        const img = document.createElement("img");
        img.src = src;
        img.alt = `${place.name}, photo ${i + 1}`;
        img.loading = "lazy";
        img.addEventListener("error", () => b.remove()); // a missing file just doesn't show
        b.addEventListener("click", () => { $("img", lightbox).src = src; $("img", lightbox).alt = img.alt; lightbox.hidden = false; });
        b.appendChild(img);
        box.appendChild(b);
      });
      if (!(place.photos || []).length && place !== HOME) {
        const soon = document.createElement("p");
        soon.className = "photo-soon";
        soon.textContent = "📷 Photos from this trip are coming soon!";
        box.appendChild(soon);
      }
      cardEl.classList.remove("in"); void cardEl.offsetWidth; cardEl.classList.add("in");
    }
    lightbox.addEventListener("click", () => { lightbox.hidden = true; });
    travelDlg.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !lightbox.hidden) { e.preventDefault(); lightbox.hidden = true; }
    });

    // Stops: one chip per place (keyboard and screen-reader friendly too)
    all.forEach((d) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = d === HOME ? "🏠 Home" : lbl(d);
      if (canVisit(d)) b.addEventListener("click", () => flyTo(d));
      else { b.disabled = true; b.title = "Someday!"; }
      b.setAttribute("aria-pressed", "false");
      stopsEl.appendChild(b);
    });

    render();

    // The map only loads the first time someone opens the globe
    let loading = false;
    const loadScript = (src) => new Promise((ok, fail) => {
      const sc = document.createElement("script");
      sc.src = src; sc.onload = ok; sc.onerror = fail;
      document.head.appendChild(sc);
    });
    const loadMap = async () => {
      if (loading) return;
      loading = true;
      try {
        if (!window.topojson) await loadScript("https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js");
        const world = await d3.json("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json");
        const countries = topojson.feature(world, world.objects.countries).features;
        const visited = PLACES.filter(canVisit).concat(HOME);
        land = landG.selectAll("path").data(countries).join("path")
          .attr("class", (f) => (visited.some((p) => d3.geoContains(f, p.coords)) ? "land visited" : "land"));
        render();
      } catch (err) {
        loading = false; // try again next time it opens
      }
    };
    $$('[data-dialog="travel-dialog"]').forEach((b) => b.addEventListener("click", loadMap));
    travelDlg.addEventListener("close", () => { lightbox.hidden = true; hideTip(); });
  }

  /* ---------- Instagram carousels: arrows scroll one "page" of posts ---------- */
  $$(".carousel").forEach((carousel) => {
    const track = $(".carousel-track", carousel);
    const prev = $(".prev", carousel);
    const next = $(".next", carousel);
    const update = () => {
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    };
    prev.addEventListener("click", () => track.scrollBy({ left: -track.clientWidth * 0.8 }));
    next.addEventListener("click", () => track.scrollBy({ left: track.clientWidth * 0.8 }));
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  });
})();

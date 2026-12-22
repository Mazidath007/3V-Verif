/* Globe interactif (accueil) : projection orthographique sur canvas, sans dépendance */
(function () {
  var cv = document.getElementById("globe");
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext("2d");
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var RAD = Math.PI / 180;
  var FR = { lon: 2.6, lat: 46.4, z: 12 };
  var WORLD = { lon: 10, lat: 30, z: 1 };
  var st = { lon: FR.lon, lat: FR.lat, z: FR.z };
  var data = null, hover = null, size = 0, dpr = 1, visible = false;
  var raf = 0, anim = null, spin = false, vel = 0, drag = null;
  var items = document.querySelectorAll(".dlist li[data-d]");
  var NAMES = {};
  items.forEach(function (li) { NAMES[li.dataset.d] = li.lastChild.textContent.trim(); });

  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clampLat(v) { return Math.max(-85, Math.min(85, v)); }
  function R() { return size * 0.47 * st.z; }

  /* projection : renvoie x, y écran et visibilité */
  function proj(lon, lat, out) {
    var p = lat * RAD, l = (lon - st.lon) * RAD, p0 = st.lat * RAD;
    var cp = Math.cos(p), c0 = Math.cos(p0), s0 = Math.sin(p0);
    var x = cp * Math.sin(l);
    var y = c0 * Math.sin(p) - s0 * cp * Math.cos(l);
    var c = s0 * Math.sin(p) + c0 * cp * Math.cos(l);
    out.v = c > 0;
    if (!out.v) { var n = Math.hypot(x, y) || 1; x /= n; y /= n; }
    var r = R();
    out.x = size / 2 + x * r;
    out.y = size / 2 - y * r;
    return out;
  }
  var tmp = { x: 0, y: 0, v: true };

  function ring(flat, close) {
    ctx.beginPath();
    for (var i = 0; i < flat.length; i += 2) {
      proj(flat[i], flat[i + 1], tmp);
      if (i) ctx.lineTo(tmp.x, tmp.y); else ctx.moveTo(tmp.x, tmp.y);
    }
    if (close) ctx.closePath();
  }

  function graticule() {
    var step = st.z > 4 ? 2 : st.z > 2 ? 5 : 10, a, b;
    ctx.beginPath();
    for (a = -80; a <= 80; a += step) line(function (t) { return [t, a]; }, -180, 180, 3);
    for (b = -180; b < 180; b += step) line(function (t) { return [b, t]; }, -90, 90, 3);
    ctx.stroke();
  }
  function line(f, from, to, inc) {
    var on = false;
    for (var t = from; t <= to; t += inc) {
      var q = f(t); proj(q[0], q[1], tmp);
      if (tmp.v) { if (on) ctx.lineTo(tmp.x, tmp.y); else { ctx.moveTo(tmp.x, tmp.y); on = true; } }
      else on = false;
    }
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    var r = R(), c = size / 2;
    /* sphère */
    var g = ctx.createRadialGradient(c - r * .25, c - r * .3, r * .1, c, c, r);
    g.addColorStop(0, "#26262b"); g.addColorStop(.75, "#18181b"); g.addColorStop(1, "#0f0f11");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, r, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(c, c, r, 0, 7); ctx.clip();
    ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,255,255,.09)"; graticule();
    if (data) {
      ctx.lineJoin = "round";
      ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.strokeStyle = "rgba(255,255,255,.22)";
      for (var i = 0; i < data.land.length; i++) { ring(data.land[i], true); ctx.fill(); ctx.stroke(); }
      var k, j, d;
      for (k = 0; k < data.fr.length; k++) {
        d = data.fr[k]; if (d.a) continue;
        ctx.fillStyle = "rgba(255,255,255,.07)"; ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = .8;
        for (j = 0; j < d.r.length; j++) { ring(d.r[j], true); ctx.fill(); ctx.stroke(); }
      }
      for (k = 0; k < data.fr.length; k++) {
        d = data.fr[k]; if (!d.a) continue;
        var on = hover === d.c;
        ctx.fillStyle = on ? "#e8650f" : "rgba(245,138,42,.26)";
        ctx.strokeStyle = on ? "#f58a2a" : "rgba(245,138,42,.8)"; ctx.lineWidth = on ? 1.6 : 1.1;
        for (j = 0; j < d.r.length; j++) { ring(d.r[j], true); ctx.fill(); ctx.stroke(); }
      }
      if (st.z > 9) labels();
    }
    ctx.restore();
    /* halo de bord et fondu */
    ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(245,138,42,.35)";
    ctx.beginPath(); ctx.arc(c, c, r, 0, 7); ctx.stroke();
    var v = Math.max(0, Math.min(1, (st.z - 1.6) / 3));
    if (v > 0) {
      var vg = ctx.createRadialGradient(c, c, size * .2, c, c, size * .5);
      vg.addColorStop(0, "rgba(15,15,17,0)"); vg.addColorStop(1, "rgba(15,15,17," + v + ")");
      ctx.fillStyle = vg; ctx.fillRect(0, 0, size, size);
    }
  }

  function labels() {
    ctx.font = "600 " + Math.round(size / 48) + "px 'Source Sans 3', sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (var k = 0; k < data.fr.length; k++) {
      var d = data.fr[k]; if (!d.a || hover !== d.c) continue;
      if (!d.cx) {
        var best = d.r[0]; d.r.forEach(function (q) { if (q.length > best.length) best = q; });
        var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (var i = 0; i < best.length; i += 2) { x0 = Math.min(x0, best[i]); x1 = Math.max(x1, best[i]); y0 = Math.min(y0, best[i + 1]); y1 = Math.max(y1, best[i + 1]); }
        d.cx = (x0 + x1) / 2; d.cy = (y0 + y1) / 2;
      }
      proj(d.cx, d.cy, tmp); if (!tmp.v) continue;
      ctx.fillStyle = hover === d.c ? "#fff" : "rgba(255,255,255,.85)";
      ctx.fillText(NAMES[d.c] || "", tmp.x, tmp.y);
    }
  }

  /* point sous le curseur : projection inverse + test d'inclusion */
  function pick(px, py) {
    if (!data) return null;
    var r = R(), x = (px - size / 2) / r, y = -(py - size / 2) / r, rho = Math.hypot(x, y);
    if (rho > 1) return null;
    var cc = Math.asin(rho), p0 = st.lat * RAD, s0 = Math.sin(p0), c0 = Math.cos(p0);
    var lat = rho ? Math.asin(Math.cos(cc) * s0 + y * Math.sin(cc) * c0 / rho) : p0;
    var lon = st.lon * RAD + Math.atan2(x * Math.sin(cc), rho * c0 * Math.cos(cc) - y * s0 * Math.sin(cc));
    lon /= RAD; lat /= RAD;
    for (var k = 0; k < data.fr.length; k++) {
      var d = data.fr[k]; if (!d.a) continue;
      for (var j = 0; j < d.r.length; j++) if (inside(d.r[j], lon, lat)) return d.c;
    }
    return null;
  }
  function inside(f, lon, lat) {
    var c = false;
    for (var i = 0, j = f.length - 2; i < f.length; j = i, i += 2) {
      var xi = f[i], yi = f[i + 1], xj = f[j], yj = f[j + 1];
      if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }

  function setHover(c) {
    if (c === hover) return;
    hover = c;
    items.forEach(function (li) { li.classList.toggle("on", li.dataset.d === c); });
    cv.style.cursor = c ? "pointer" : drag ? "grabbing" : "grab";
    schedule();
  }

  /* boucle de rendu uniquement quand nécessaire */
  function schedule() { if (!raf) raf = requestAnimationFrame(tick); }
  function tick(now) {
    raf = 0;
    var again = false;
    if (anim) {
      var t = Math.min(1, (now - anim.t0) / anim.dur), e = ease(t);
      st.lon = anim.a.lon + (anim.b.lon - anim.a.lon) * e;
      st.lat = anim.a.lat + (anim.b.lat - anim.a.lat) * e;
      st.z = Math.exp(Math.log(anim.a.z) + (Math.log(anim.b.z) - Math.log(anim.a.z)) * e);
      if (t >= 1) { var done = anim.done; anim = null; if (done) done(); } else again = true;
    } else if (drag === null && Math.abs(vel) > .005) {
      st.lon -= vel; vel *= .94; again = true;
    } else if (spin && visible) {
      st.lon += .12; again = true;
    }
    draw();
    if (again || (spin && visible)) schedule();
  }

  function go(to, dur, done) {
    spin = false; vel = 0;
    var dl = ((to.lon - st.lon + 540) % 360) - 180;
    var b = { lon: st.lon + dl, lat: to.lat, z: to.z };
    if (reduce) { st.lon = to.lon; st.lat = to.lat; st.z = to.z; draw(); if (done) done(); return; }
    anim = { a: { lon: st.lon, lat: st.lat, z: st.z }, b: b, t0: performance.now(), dur: dur, done: done };
    schedule();
  }

  /* interactions */
  cv.addEventListener("pointerdown", function (e) {
    cv.setPointerCapture(e.pointerId);
    anim = null; spin = false; vel = 0;
    drag = { x: e.clientX, y: e.clientY };
    cv.style.cursor = "grabbing";
  });
  cv.addEventListener("pointermove", function (e) {
    var rc = cv.getBoundingClientRect();
    if (drag) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      var k = 1 / R() / RAD;
      st.lon -= dx * k; st.lat = clampLat(st.lat + dy * k);
      vel = reduce ? 0 : dx * k;
      drag.x = e.clientX; drag.y = e.clientY;
      setHover(null); schedule();
    } else {
      setHover(pick(e.clientX - rc.left, e.clientY - rc.top));
    }
  });
  function end() { drag = null; cv.style.cursor = hover ? "pointer" : "grab"; schedule(); }
  cv.addEventListener("pointerup", end);
  cv.addEventListener("pointercancel", end);
  cv.addEventListener("pointerleave", function () { if (!drag) setHover(null); });
  cv.addEventListener("keydown", function (e) {
    var s = 8 / Math.max(1, st.z / 3), h = true;
    if (e.key === "ArrowLeft") st.lon -= s;
    else if (e.key === "ArrowRight") st.lon += s;
    else if (e.key === "ArrowUp") st.lat = clampLat(st.lat + s);
    else if (e.key === "ArrowDown") st.lat = clampLat(st.lat - s);
    else h = false;
    if (h) { e.preventDefault(); spin = false; schedule(); }
  });
  items.forEach(function (li) {
    function on() { if (!drag) setHover(li.dataset.d); }
    li.addEventListener("pointerenter", on);
    li.addEventListener("focus", on);
    li.addEventListener("pointerleave", function () { setHover(null); });
    li.addEventListener("blur", function () { setHover(null); });
  });
  document.querySelectorAll("[data-g]").forEach(function (b) {
    b.addEventListener("click", function () {
      var w = b.dataset.g === "world";
      document.querySelectorAll("[data-g]").forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
      go(w ? WORLD : FR, 1600, w && !reduce ? function () { spin = true; schedule(); } : null);
    });
  });

  /* taille */
  function resize() {
    var rc = cv.getBoundingClientRect(); if (!rc.width) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    size = Math.round(rc.width);
    cv.width = cv.height = Math.round(size * dpr);
    draw();
  }
  new ResizeObserver(resize).observe(cv);
  resize();

  /* chargement des données et animation d'entrée à l'arrivée dans l'écran */
  var started = false;
  new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting;
    if (visible && !started) {
      started = true;
      fetch("assets/globe-data.json").then(function (r) { return r.json(); }).then(function (j) {
        data = j;
        if (reduce) { draw(); return; }
        st.lon = -70; st.lat = 22; st.z = 1; draw();
        setTimeout(function () { go(FR, 2800); }, 250);
      });
    }
    if (visible && spin) schedule();
  }, { rootMargin: "0px 0px -15% 0px", threshold: .15 }).observe(cv);
})();

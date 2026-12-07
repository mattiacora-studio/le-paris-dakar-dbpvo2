/* Le Paris Dakar concept. Vanilla JS, transform and opacity only. Nothing here submits or stores data
   except one sessionStorage flag so the plaque intro plays once per visit. */
(function () {
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- the plaque intro: draw (≈1.9s), hold 700ms, slow shutter exit (≈1.1s) ---------- */
  var intro = document.querySelector('.intro');
  if (intro && doc.classList.contains('intro-on')) {
    var done = false, timer;
    var finish = function () {
      if (done) return; done = true; clearTimeout(timer);
      try { sessionStorage.setItem('lpd-intro', '1'); } catch (e) {}
      intro.classList.add('is-out');
      setTimeout(function () { doc.classList.remove('intro-on'); }, intro.classList.contains('is-skip') ? 450 : 1100);
    };
    timer = setTimeout(finish, 1550 + 700);
    var skip = function () { if (!done) intro.classList.add('is-skip'); finish(); };
    intro.addEventListener('click', skip);
    window.addEventListener('keydown', skip, { once: true });
    window.addEventListener('wheel', skip, { once: true, passive: true });
    window.addEventListener('touchmove', skip, { once: true, passive: true });
  }

  /* ---------- today's hours ---------- */
  var today = new Date().getDay();
  try { var wd = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(new Date()); today = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(wd); } catch (e) {}
  document.querySelectorAll('.hours tr[data-day="' + today + '"]').forEach(function (tr) { tr.classList.add('is-today'); });
  document.querySelectorAll('.hours tr[data-days]').forEach(function (tr) { if (tr.getAttribute('data-days').split(' ').indexOf(String(today)) > -1) tr.classList.add('is-today2'); });

  /* ---------- order sheet: say what happens before handing off to the ordering page ---------- */
  var sheet = document.getElementById('order-sheet');
  if (sheet && typeof sheet.showModal === 'function') {
    var opener = null;
    document.querySelectorAll('[data-order]').forEach(function (a) {
      a.addEventListener('click', function (ev) { ev.preventDefault(); opener = a; sheet.showModal(); });
    });
    sheet.querySelector('[data-close]').addEventListener('click', function () { sheet.close(); });
    sheet.addEventListener('click', function (ev) { if (ev.target === sheet) sheet.close(); });
    sheet.addEventListener('close', function () { if (opener) opener.focus(); });
  }

  /* ---------- "From the counter": self-rotating panel with visible tabs, never tied to scroll ---------- */
  var rot = document.querySelector('[data-rotator]');
  if (rot) {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
    panels.forEach(function (p, i) { if (i) { p.hidden = true; } p.removeAttribute('data-later'); });
    var pauseBtn = document.querySelector('.rot-pause');
    var DUR = 7000, idx = 0, start = performance.now(), elapsed = 0, raf = null;
    var userPaused = false, hover = false, focusIn = false, visible = true;
    var paused = function () { return userPaused || hover || focusIn || !visible || document.hidden || reduce; };

    var show = function (n, fromUser) {
      if (n === idx) return;
      var old = panels[idx], nu = panels[n];
      tabs[idx].setAttribute('aria-selected', 'false'); tabs[idx].tabIndex = -1; tabs[idx].style.removeProperty('--p');
      tabs[n].setAttribute('aria-selected', 'true'); tabs[n].tabIndex = 0;
      old.classList.add('is-leaving');
      setTimeout(function () {
        old.hidden = true; old.classList.remove('is-leaving');
        nu.classList.add('is-entering'); nu.hidden = false;
        var img = nu.querySelector('img'); if (img) { if (img.dataset.srcset) { img.srcset = img.dataset.srcset; img.removeAttribute('data-srcset'); } if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute('data-src'); } }
        requestAnimationFrame(function () { requestAnimationFrame(function () { nu.classList.remove('is-entering'); }); });
      }, reduce ? 0 : 450);
      idx = n; elapsed = 0; start = performance.now();
      if (fromUser) tabs[n].focus();
    };
    var tick = function (now) {
      if (!paused()) {
        elapsed += now - start;
        if (elapsed >= DUR) { show((idx + 1) % tabs.length); }
      }
      start = now;
      tabs[idx].style.setProperty('--p', Math.min(elapsed / DUR, 1).toFixed(4));
      if (elapsed > DUR - 1500) { var nx = panels[(idx + 1) % panels.length].querySelector('img[data-src]'); if (nx) { nx.srcset = nx.dataset.srcset; nx.src = nx.dataset.src; nx.removeAttribute('data-src'); nx.removeAttribute('data-srcset'); } }
      raf = requestAnimationFrame(tick);
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(i); if (!userPaused) { userPaused = true; setPauseLabel(); } });
      t.addEventListener('keydown', function (ev) {
        var k = ev.key, n = null;
        if (k === 'ArrowRight' || k === 'ArrowDown') n = (i + 1) % tabs.length;
        if (k === 'ArrowLeft' || k === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
        if (k === 'Home') n = 0; if (k === 'End') n = tabs.length - 1;
        if (n !== null) { ev.preventDefault(); show(n, true); }
      });
    });
    var region = rot.closest('section');
    region.addEventListener('mouseenter', function () { hover = true; });
    region.addEventListener('mouseleave', function () { hover = false; });
    region.addEventListener('focusin', function (ev) { try { focusIn = ev.target.matches(':focus-visible'); } catch (e) { focusIn = true; } });
    region.addEventListener('focusout', function () { focusIn = false; });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: .6 }).observe(document.querySelector('.tabs'));
    }
    var setPauseLabel = function () {
      pauseBtn.setAttribute('aria-pressed', String(userPaused));
      pauseBtn.querySelector('span').textContent = userPaused ? 'Play' : 'Pause';
      pauseBtn.querySelector('use').setAttribute('href', userPaused ? '#i-play' : '#i-pause');
    };
    pauseBtn.addEventListener('click', function () { userPaused = !userPaused; setPauseLabel(); });
    /* on touch screens the rotation stops for good once the visitor touches the panel, so prices never swap mid-read */
    var tx = 0, ty = 0;
    region.addEventListener('touchstart', function (ev) { tx = ev.touches[0].clientX; ty = ev.touches[0].clientY; }, { passive: true });
    region.addEventListener('touchend', function (ev) {
      var t = ev.changedTouches[0];
      if (Math.abs(t.clientX - tx) < 10 && Math.abs(t.clientY - ty) < 10 && !userPaused) { userPaused = true; setPauseLabel(); }
    }, { passive: true });
    if (reduce) { userPaused = true; setPauseLabel(); }
    raf = requestAnimationFrame(tick);
    /* warm the hidden tab photos once the page has settled, so no tab ever opens on an empty frame */
    if ('IntersectionObserver' in window) {
      var warm = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return; warm.disconnect();
        panels.forEach(function (p) { var im = p.querySelector('img[data-src]'); if (im) { im.srcset = im.dataset.srcset; im.src = im.dataset.src; im.removeAttribute('data-src'); im.removeAttribute('data-srcset'); } });
      }, { rootMargin: '300px 0px' });
      warm.observe(region);
    }
  }

  /* ---------- menu chips: one row, arrow buttons when it overflows ---------- */
  var crow = document.querySelector('.chips__in');
  if (crow) {
    var la = document.querySelector('.chips__arr--l'), ra = document.querySelector('.chips__arr--r');
    var upd = function () { la.hidden = crow.scrollLeft < 8; ra.hidden = crow.scrollLeft + crow.clientWidth > crow.scrollWidth - 8; };
    la.addEventListener('click', function () { crow.scrollBy({ left: -crow.clientWidth * .7, behavior: reduce ? 'auto' : 'smooth' }); });
    ra.addEventListener('click', function () { crow.scrollBy({ left: crow.clientWidth * .7, behavior: reduce ? 'auto' : 'smooth' }); });
    crow.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd); upd();
  }

  /* ---------- menu: chips follow the reading position ---------- */
  var chips = document.querySelectorAll('.chip');
  if (chips.length && 'IntersectionObserver' in window) {
    var map = {}; chips.forEach(function (c) { map[c.getAttribute('href').slice(1)] = c; });
    var row = document.querySelector('.chips__in');
    var setOn = function (id) {
      chips.forEach(function (c) { c.classList.remove('is-on'); c.removeAttribute('aria-current'); });
      var c = map[id]; if (!c) return;
      c.classList.add('is-on'); c.setAttribute('aria-current', 'true');
      var left = c.offsetLeft - row.clientWidth / 2 + c.clientWidth / 2;
      row.scrollTo({ left: left, behavior: reduce ? 'auto' : 'smooth' });
    };
    setOn(Object.keys(map)[0]);
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) setOn(en.target.id); });
    }, { rootMargin: '-35% 0px -60% 0px' });
    document.querySelectorAll('.cat').forEach(function (s) { io.observe(s); });
    window.addEventListener('scroll', function () {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) { var last = document.querySelectorAll('.cat'); setOn(last[last.length - 1].id); }
    }, { passive: true });
  }

  /* ---------- phone dock steps aside over the footer, where the same actions already are ---------- */
  var dock = document.querySelector('.dock'), foot = document.querySelector('.site-foot');
  if (dock && foot && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { dock.classList.toggle('is-hidden', es[0].isIntersecting); }, { threshold: .15 }).observe(foot);
    var ch = document.querySelector('.chips'); if (ch) new IntersectionObserver(function (es) { ch.classList.toggle('is-gone', es[0].isIntersecting); }, { rootMargin: '0px 0px -70% 0px' }).observe(foot);
    /* while the page's own Order button is on screen, the dock waits, so two red Order buttons never show together */
    var cta = document.querySelector('.hero__cta, .page-hero__in .btn');
    if (cta) new IntersectionObserver(function (es) { dock.classList.toggle('is-held', es[0].isIntersecting); }).observe(cta);
  }

  /* ---------- home: the header's Order button stays quiet while the hero's own Order button is on screen ---------- */
  var heroCta = document.querySelector('.hero__cta'), headOrder = document.querySelector('.site-head .btn--order');
  if (heroCta && headOrder && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { headOrder.classList.toggle('is-quiet', es[0].isIntersecting); headOrder.closest('.site-head').classList.toggle('is-calm', es[0].isIntersecting); }, { rootMargin: '-104px 0px 0px 0px' }).observe(heroCta);
  }

  /* ---------- depth: the two hero prints drift apart a few pixels with the pointer (desktop, transform only) ---------- */
  var pics = document.querySelector('.hero__pics');
  if (pics && !reduce && window.matchMedia('(hover: hover) and (min-width: 961px)').matches) {
    var room = pics.querySelector('.hero__room'), plate = pics.querySelector('.hero__fig'), pending = false, px = 0, py = 0;
    document.querySelector('.hero').addEventListener('pointerleave', function () { px = 0; py = 0; room.style.transform = ''; plate.style.transform = ''; });
    document.querySelector('.hero').addEventListener('pointermove', function (ev) {
      px = ev.clientX / window.innerWidth - .5; py = ev.clientY / window.innerHeight - .5;
      if (pending) return; pending = true;
      requestAnimationFrame(function () {
        pending = false;
        room.style.transform = 'translate3d(' + (px * -14).toFixed(1) + 'px,' + (py * -10).toFixed(1) + 'px,0)';
        plate.style.transform = 'translate3d(' + (px * 12).toFixed(1) + 'px,' + (py * 16).toFixed(1) + 'px,0) rotate(' + (px * 1.5).toFixed(2) + 'deg)';
      });
    });
  }

  /* ---------- photos settle in once, gently ---------- */
  if (!reduce && 'IntersectionObserver' in window) {
    var frames = document.querySelectorAll('main .frame');
    var fio = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.remove('is-pre'); fio.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    frames.forEach(function (f) {
      var r = f.getBoundingClientRect();
      if (r.top > window.innerHeight) { f.classList.add('is-pre'); fio.observe(f); }
    });
  }
})();

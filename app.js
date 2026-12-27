/* Django Learning Journey: guided home + lesson reader. Lessons come from course.json. */
(function () {
  "use strict";

  var STORE = "djangoJourney:lessons:v1";
  var OLD_CHECKLIST = "djangoJourney:v1";
  var HLJS = "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/";
  var TRACK_DESC = {
    core: "أساس كل شيء: المشروع، الروابط، القوالب، الموديلز، الفورمز ولوحة الإدارة.",
    drf: "بناء واجهات API: المحوّلات، الـ ViewSets، المصادقة بـ JWT، الصلاحيات والاختبارات.",
    filt: "فلترة البيانات بـ django-filter في صفحات الويب وفي واجهات الـ API.",
    ext: "ترجمة الموقع لأكثر من لغة (i18n)، وكتابة أوامر إدارة مخصصة وجدولتها."
  };

  var course, flat = [], byId = {}, topicLessons = {};
  var done = new Set(), last = null, viewTrack = null, savedScroll = 0, migrated = false;

  var IC = {
    book: '<svg class="ic" viewBox="0 0 24 24"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    arrow: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
    list: '<svg class="ic" viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    star: '<svg viewBox="0 0 100 100"><use href="#star"/></svg>'
  };

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(id) { return document.getElementById(id); }

  /* ---------- storage ---------- */
  function load() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) {}
    if (d && Array.isArray(d.done)) d.done.forEach(function (id) { if (byId[id]) done.add(id); });
    if (d && byId[d.last]) last = d.last;
    migrated = !!(d && d.migrated);
    // One-time: topics ticked in the old checklist count as finished lessons.
    if (!migrated) {
      try {
        var old = JSON.parse(localStorage.getItem(OLD_CHECKLIST) || "null");
        if (old && Array.isArray(old.done)) old.done.forEach(function (tid) {
          (topicLessons[tid] || []).forEach(function (l) { done.add(l.id); });
        });
      } catch (e) {}
      migrated = true;
      save();
    }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify({ v: 1, done: Array.from(done), last: last, migrated: migrated })); } catch (e) {}
  }

  /* ---------- helpers ---------- */
  function trackOf(l) { return course.tracks.filter(function (t) { return t.id === l.track; })[0]; }
  function trackLessons(tid) { return flat.filter(function (l) { return l.track === tid; }); }
  function nextUndone(list) { return list.filter(function (l) { return !done.has(l.id); })[0] || null; }
  function nextOverall() {
    if (last && byId[last] && !done.has(last)) return byId[last];
    return nextUndone(flat);
  }
  function countDone(list) { return list.filter(function (l) { return done.has(l.id); }).length; }
  function toast(msg) {
    var box = $("toasts");
    var t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = '<svg viewBox="0 0 100 100" class="star-ic" aria-hidden="true"><use href="#star"/></svg><span></span>';
    t.querySelector("span").textContent = msg;
    box.appendChild(t);
    setTimeout(function () { t.classList.add("out"); setTimeout(function () { t.remove(); }, 380); }, 3200);
  }

  /* ---------- home ---------- */
  function renderHome() {
    var total = flat.length, n = done.size;
    $("topCount").textContent = n + " / " + total;
    $("topBar").style.width = (n / total * 100) + "%";

    var nx = nextOverall();
    if (nx) {
      var t = trackOf(nx), tl = trackLessons(t.id);
      $("nextLbl").textContent = n ? "درسك التالي" : "ابدأ من هنا";
      $("nextCrumb").textContent = t.title + " · " + nx.unit;
      $("nextTitle").textContent = nx.title;
      $("nextGo").innerHTML = (n ? "أكمل الدرس" : "ابدأ الدرس") + " " + IC.arrow;
      $("nextMeta").textContent = "الدرس " + (tl.indexOf(nx) + 1) + " من " + tl.length + " في " + t.title;
    } else {
      $("nextLbl").textContent = "أنهيت الكورس";
      $("nextCrumb").textContent = "كل المسارات مكتملة";
      $("nextTitle").textContent = "أحسنت! راجع أي درس من القائمة بالأسفل";
      $("nextGo").innerHTML = "راجع أول درس " + IC.arrow;
      $("nextMeta").textContent = n + " درس مكتمل";
    }

    var curTrack = nx ? nx.track : null;
    $("steps").innerHTML = course.tracks.map(function (t, i) {
      var tl = trackLessons(t.id), d = countDone(tl), complete = d === tl.length;
      var cls = complete ? "done" : (t.id === curTrack ? "current" : "");
      var btn = complete ? "راجع" : (d ? "أكمل" : (t.id === curTrack ? "ابدأ" : "ابدأ"));
      var units = t.units.map(function (u) {
        return '<div class="les-unit"><h4>' + esc(u.title) + "</h4><ol>" + u.lessons.map(function (l) {
          var L = byId[l.id];
          return '<li><button type="button" class="les' + (done.has(l.id) ? " done" : "") + '" data-go="' + l.id + '"><span class="d" aria-hidden="true"></span><span>' + esc(L.n + ". " + l.title) + "</span></button></li>";
        }).join("") + "</ol></div>";
      }).join("");
      return '<li class="step ' + cls + '"><div class="step-row"><span class="step-n">' + (complete ? "✓" : i + 1) + "</span><div>" +
        "<h3>" + esc(t.title) + '</h3><svg class="wave-cat" viewBox="0 0 100 124" aria-hidden="true"><use href="#cat-wave"/></svg><p class="step-desc">' + esc(TRACK_DESC[t.id] || "") + "</p>" +
        '<div class="step-prog"><div class="bar" aria-hidden="true"><i style="width:' + (d / tl.length * 100) + '%"></i></div><span>' + d + " من " + tl.length + " درس</span></div></div>" +
        '<button type="button" class="step-go" data-open-track="' + t.id + '">' + btn + IC.arrow + "</button></div>" +
        "<details><summary>كل دروس المسار</summary><div class=\"les-list\">" + units + "</div></details></li>";
    }).join("");
  }

  /* ---------- reader ---------- */
  var root;
  function buildShell() {
    root = document.createElement("section");
    root.id = "learn";
    root.className = "learn";
    root.hidden = true;
    root.innerHTML = '<div class="wrap"><div class="ln-top">' +
      '<button type="button" class="ln-back" data-close>' + IC.arrow + 'الرئيسية</button>' +
      '<span class="ln-count" id="lnCount"></span>' +
      '<button type="button" class="ln-navtoggle" data-navtoggle aria-expanded="false">' + IC.list + 'الدروس</button></div>' +
      '<div class="learn-grid"><nav class="ln-nav" id="lnNav" aria-label="الدروس"></nav><article class="ln-main" id="lnMain"></article></div></div>';
    $("home").parentNode.insertBefore(root, $("home").nextSibling);
  }

  function renderNav(cur) {
    var tid = viewTrack || cur.track;
    var tabs = course.tracks.map(function (t) {
      var tl = trackLessons(t.id);
      return '<button type="button" data-tab="' + t.id + '" aria-pressed="' + (t.id === tid) + '">' + esc(t.id === "ext" ? "الترجمة والأوامر" : t.title.replace("Django REST Framework", "DRF").replace("Django ", "")) +
        "<small>" + countDone(tl) + "/" + tl.length + "</small></button>";
    }).join("");
    var t = course.tracks.filter(function (x) { return x.id === tid; })[0];
    var units = t.units.map(function (u) {
      return '<div class="ln-unit"><h4>' + esc(u.title) + "</h4><ol>" + u.lessons.map(function (l) {
        var L = byId[l.id];
        return '<li><button type="button" class="ln-link' + (done.has(l.id) ? " done" : "") + '" data-go="' + l.id + '"' +
          (l.id === cur.id ? ' aria-current="true"' : "") + '><span class="ln-dot">' + IC.check + "</span><span>" + esc(L.n + ". " + l.title) + "</span></button></li>";
      }).join("") + "</ol></div>";
    }).join("");
    $("lnNav").innerHTML = '<div class="ln-tabs" role="group" aria-label="المسار">' + tabs + "</div>" + units;
  }

  function videoCard(v) {
    return '<a class="vcard" href="' + esc(v.url) + '" target="_blank" rel="noopener noreferrer">' +
      '<span class="vthumb"><i>' + esc(v.label) + "</i></span>" +
      '<span class="vtxt"><b dir="auto">' + esc(v.title) + "</b><small>" + esc(v.series) + (v.start ? " · يبدأ عند " + esc(v.start) : "") +
      '</small><span class="open">شاهد على يوتيوب ↗</span></span></a>';
  }
  function sourceCard(s) {
    if (s.pdf) return '<a class="scard" href="' + esc(s.url) + '" target="_blank" rel="noopener">' +
      '<span class="sicon">' + IC.book + '</span><span class="stxt"><b dir="auto">' + esc(s.title) + "</b><small>" + esc(s.site + " · " + s.label) +
      '</small><span class="open">افتح ملف PDF ↗</span></span></a>';
    if (!s.url) return '<div class="scard"><span class="sicon">' + IC.book + '</span><span class="stxt"><b dir="auto">' + esc(s.title) +
      "</b><small>" + esc(s.label) + '</small><span class="open">' + esc(s.site) + "</span></span></div>";
    return '<a class="scard" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' +
      '<span class="sicon">' + IC.book + "</span>" +
      '<span class="stxt"><b dir="auto">' + esc(s.title) + "</b><small>" + esc((s.site || "") + (s.label ? " · " + s.label : "")) +
      '</small><span class="open">افتح المصدر ↗</span></span></a>';
  }

  function renderLesson(id) {
    var l = byId[id]; if (!l) return;
    last = id; save();
    viewTrack = l.track;
    var t = trackOf(l), tl = trackLessons(t.id), pos = tl.indexOf(l) + 1, tdone = countDone(tl), isDone = done.has(id);
    var step = 0;
    function head(txt) { step++; return '<h2 class="ln-step-h"><span class="n">' + step + "</span>" + txt + "</h2>"; }

    var h = '<p class="ln-crumb">' + esc(t.title) + " · " + esc(l.unit) + "</p>" +
      '<h1 class="ln-title" id="lnTitle" tabindex="-1">' + esc(l.title) + "</h1>" +
      '<div class="ln-prog"><span>الدرس ' + pos + " من " + tl.length + '</span><div class="bar" aria-hidden="true"><i style="width:' + (tdone / tl.length * 100) + '%"></i></div><span>أنهيت ' + tdone + "</span>" +
      (isDone ? '<span class="ln-badge">' + IC.star + "مكتمل</span>" : "") + "</div>";

    if (l.track !== "ext") {
    h += '<section class="ln-step">' + head("شاهد المقطع");
    h += l.videos.length ? '<div class="ln-cards">' + l.videos.map(videoCard).join("") + "</div>"
      : '<p class="ln-empty"><svg class="sleep-cat" viewBox="0 0 130 80" aria-hidden="true"><use href="#cat-sleep"/></svg>هذا الدرس مراجعة أو إضافة من الملخص والتوثيق، وليس له مقطع خاص. ابدأ بالمصدر.</p>';
    h += "</section>";
    }
    h += '<section class="ln-step">' + head("اقرأ المصدر") + '<div class="ln-cards">' + l.sources.concat(l.links || []).map(sourceCard).join("") + "</div></section>";
    h += '<section class="ln-step">' + head("الشرح") + '<div class="ln-body">' + l.html + "</div></section>";
    if (l.quiz.length) {
      h += '<section class="ln-step">' + head("اختبر نفسك") + '<div class="quiz">' + l.quiz.map(function (q, qi) {
        return '<div class="qcard" data-q="' + qi + '"><p class="qq">' + q.q + '</p><div class="qopts">' + q.opts.map(function (o, oi) {
          return '<button type="button" class="qopt" data-opt="' + oi + '"><span class="mk">' + "أبجد".charAt(oi) + "</span><span>" + o + "</span></button>";
        }).join("") + "</div></div>";
      }).join("") + '<p class="qscore" id="qScore" aria-live="polite"></p></div></section>';
    }
    var idx = flat.indexOf(l), prev = flat[idx - 1], next = flat[idx + 1];
    h += '<div class="ln-foot">' +
      (prev ? '<button type="button" class="ln-prev" data-go="' + prev.id + '">' + IC.arrow + "السابق</button>" : "") +
      (isDone ? '<button type="button" class="ln-undo" data-undo>إلغاء الإكمال</button>' : "") +
      '<button type="button" class="ln-done" data-finish>' + (isDone ? (next ? "الدرس التالي" : "الرئيسية") : (next ? "أنهيت الدرس، التالي" : "أنهيت الدرس")) + IC.arrow + "</button></div>";

    $("lnMain").innerHTML = h;
    $("lnCount").textContent = t.title + " · " + pos + "/" + tl.length;
    renderNav(l);
    decorateCode($("lnMain"));
  }

  function decorateCode(scope) {
    scope.querySelectorAll(".ln-body pre").forEach(function (pre) {
      var w = document.createElement("div");
      w.className = "cwrap";
      pre.parentNode.insertBefore(w, pre);
      w.appendChild(pre);
      var b = document.createElement("button");
      b.type = "button"; b.className = "copy"; b.textContent = "نسخ";
      b.addEventListener("click", function () {
        var ok = function () { b.textContent = "تم النسخ"; setTimeout(function () { b.textContent = "نسخ"; }, 1500); };
        try { navigator.clipboard.writeText(pre.innerText).then(ok, function () { selectText(pre); }); } catch (e) { selectText(pre); }
      });
      w.appendChild(b);
    });
    highlight(scope);
  }
  function selectText(el) { try { var r = document.createRange(); r.selectNodeContents(el); var s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) {} }

  var hlState = 0, hlQueue = [];
  function highlight(scope) {
    if (hlState === 2) return runHl(scope);
    if (hlState === 3) return;
    hlQueue.push(scope);
    if (hlState === 1) return;
    hlState = 1;
    var s = document.createElement("script");
    s.src = HLJS + "highlight.min.js";
    s.onload = function () {
      var d = document.createElement("script");
      d.src = HLJS + "languages/django.min.js";
      d.onload = d.onerror = function () { hlState = 2; hlQueue.splice(0).forEach(runHl); };
      document.head.appendChild(d);
    };
    s.onerror = function () { hlState = 3; };
    document.head.appendChild(s);
  }
  function runHl(scope) {
    if (!window.hljs) return;
    try { hljs.configure({ ignoreUnescapedHTML: true }); } catch (e) {}
    scope.querySelectorAll("pre code").forEach(function (c) {
      if (c.dataset.hl || /language-plaintext/.test(c.className)) return;
      c.dataset.hl = "1";
      try { hljs.highlightElement(c); } catch (e) {}
    });
  }

  /* ---------- routing ---------- */
  function isOpen() { return root && !root.hidden; }
  function show(id) {
    if (!isOpen()) savedScroll = window.scrollY;
    renderLesson(id);
    $("home").hidden = true; $("foot").hidden = true;
    root.hidden = false;
    root.classList.remove("nav-open");
    var tg = root.querySelector("[data-navtoggle]"); if (tg) tg.setAttribute("aria-expanded", "false");
    window.scrollTo(0, 0);
    var tt = $("lnTitle"); if (tt) try { tt.focus({ preventScroll: true }); } catch (e) {}
  }
  function hide() {
    root.hidden = true;
    $("home").hidden = false; $("foot").hidden = false;
    renderHome();
    window.scrollTo(0, savedScroll);
  }
  function go(id) {
    var h = "learn-" + id;
    if (location.hash.slice(1) === h) show(id); else location.hash = h;
  }
  function route() {
    var m = /^#learn-([\w-]+)$/.exec(location.hash);
    if (m && byId[m[1]]) show(m[1]); else if (isOpen()) hide();
  }
  function goHome() { if (/^#learn-/.test(location.hash)) location.hash = "home"; else if (isOpen()) hide(); }

  /* ---------- actions ---------- */
  function finish() {
    var l = byId[last]; if (!l) return;
    var wasDone = done.has(l.id), next = flat[flat.indexOf(l) + 1];
    if (!wasDone) {
      done.add(l.id); save();
      if (countDone(trackLessons(l.track)) === trackLessons(l.track).length) toast("أنهيت مسار " + trackOf(l).title + " كاملاً!");
      else toast("أحسنت! أنهيت: " + l.title);
    }
    if (next) go(next.id); else goHome();
  }
  function answer(card, oi) {
    var q = byId[last].quiz[+card.getAttribute("data-q")];
    var btns = card.querySelectorAll(".qopt");
    btns.forEach(function (b, i) { b.disabled = true; if (i === q.ok) b.classList.add("ok"); });
    var right = oi === q.ok;
    if (!right) btns[oi].classList.add("bad");
    var why = document.createElement("div");
    why.className = "qwhy " + (right ? "ok" : "bad");
    why.innerHTML = "<b>" + (right ? "إجابة صحيحة" : "ليست هذه") + "</b>" + (q.why || "");
    card.appendChild(why);
    card.setAttribute("data-r", right ? "1" : "0");
    var cards = $("lnMain").querySelectorAll(".qcard"), a = 0, ok = 0;
    cards.forEach(function (c) { if (c.hasAttribute("data-r")) { a++; if (c.getAttribute("data-r") === "1") ok++; } });
    if (a === cards.length) $("qScore").textContent = "النتيجة: " + ok + " من " + cards.length + (ok === cards.length ? ". ممتاز!" : ". راجع الشرح للأسئلة التي أخطأت فيها.");
  }

  function bind() {
    document.addEventListener("click", function (e) {
      var el;
      if (e.target.closest("[data-home]")) { e.preventDefault(); goHome(); return; }
      if (e.target.closest("#nextGo")) { var nx = nextOverall() || flat[0]; go(nx.id); return; }
      if ((el = e.target.closest("[data-open-track]"))) { var tl = trackLessons(el.getAttribute("data-open-track")); go((nextUndone(tl) || tl[0]).id); return; }
      if ((el = e.target.closest("[data-go]"))) { go(el.getAttribute("data-go")); return; }
      if ((el = e.target.closest("[data-tab]"))) { viewTrack = el.getAttribute("data-tab"); renderNav(byId[last]); return; }
      if (e.target.closest("[data-close]")) { goHome(); return; }
      if (e.target.closest("[data-finish]")) { finish(); return; }
      if (e.target.closest("[data-undo]")) { done.delete(last); save(); renderLesson(last); return; }
      if ((el = e.target.closest("[data-navtoggle]"))) { el.setAttribute("aria-expanded", root.classList.toggle("nav-open") ? "true" : "false"); return; }
      if ((el = e.target.closest(".qopt"))) { if (!el.disabled) answer(el.closest(".qcard"), +el.getAttribute("data-opt")); return; }
      if (e.target === $("resetModal")) closeReset();
    });
    $("openReset").addEventListener("click", function () { $("rCount").textContent = done.size; $("resetModal").hidden = false; $("cancelReset").focus(); });
    $("cancelReset").addEventListener("click", closeReset);
    $("doReset").addEventListener("click", function () {
      done.clear(); last = null; save();
      try { localStorage.removeItem(OLD_CHECKLIST); } catch (e) {}
      closeReset(); renderHome(); toast("تم مسح التقدّم. بداية جديدة!");
    });
    addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (!$("resetModal").hidden) closeReset();
      else if (isOpen() && root.classList.contains("nav-open")) root.classList.remove("nav-open");
    });
    addEventListener("hashchange", route);
  }
  function closeReset() { $("resetModal").hidden = true; $("openReset").focus(); }

  /* ---------- boot ---------- */
  function boot(data) {
    course = data;
    course.tracks.forEach(function (t) {
      t.units.forEach(function (u) {
        u.lessons.forEach(function (l) {
          var L = Object.assign({}, l, { track: t.id, unit: u.title });
          L.n = trackLessons(t.id).length + 1;
          flat.push(L); byId[L.id] = L;
          (L.topics || []).forEach(function (tid) { (topicLessons[tid] = topicLessons[tid] || []).push(L); });
        });
      });
    });
    load();
    buildShell();
    bind();
    renderHome();
    route();
  }

  fetch("course.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(boot)
    .catch(function () {
      document.querySelector(".step-desc").textContent = "تعذّر تحميل الدروس. حدّث الصفحة للمحاولة مرة أخرى.";
    });
})();

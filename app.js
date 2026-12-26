"use strict";
(() => {
  const byId = id => document.getElementById(id);
  const prefsKey = "madCnxPreferences";
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(prefsKey)) || {}; } catch { storageProblem(); }
  if (typeof prefs !== "object" || Array.isArray(prefs)) prefs = {};
  function savePrefs() {
    try { localStorage.setItem(prefsKey, JSON.stringify(prefs)); } catch { storageProblem(); }
  }
  for (const option of ["motion", "contrast", "large"]) {
    const control = byId(option);
    control.checked = !!prefs[option];
    document.documentElement.classList.toggle(option, control.checked);
    control.onchange = () => {
      prefs[option] = control.checked;
      document.documentElement.classList.toggle(option, control.checked);
      savePrefs();
    };
  }

  for (const name of ["sounds","buzz","theme","layout","level","category"]) {
    const input = byId(name);
    if (name === "category") for (const category of Play.categories) input.add(new Option(category,category));
    if (input.type === "checkbox") input.checked = !!prefs[name];
    else if (Array.from(input.options).some(o=>o.value===prefs[name])) input.value = prefs[name];
    const apply = () => {
      if (name === "theme") document.documentElement.dataset.theme = input.value;
      if (name === "layout" && byId("keyboardLabel")) { buildKeyboard(); refreshKeyboard(); }
    };
    input.onchange = () => {
      prefs[name] = input.type === "checkbox" ? input.checked : input.value;
      savePrefs(); apply();
    };
    apply();
  }

  function dismissIntro() {
    prefs.seenPractice = true;
    byId("intro").hidden = true;
    savePrefs();
  }
  byId("intro").hidden = !!prefs.seenPractice;
  byId("skip").onclick = dismissIntro;
  function practice(step = 0) {
    const lesson = byId("lesson");
    const choices = byId("choices");
    const exit = byId("practiceExit");
    exit.textContent = "Skip practice";
    choices.replaceChildren();
    function choice(text, next, retry) {
      const button = document.createElement("button");
      button.textContent = text;
      button.onclick = () => {
        if (retry) byId("lessonHint").textContent = retry;
        else practice(next);
      };
      choices.append(button);
    }
    if (step === 0) {
      lesson.innerHTML = "<h3>The ___ chased a mouse.</h3><p>Try TAP to see how letters get scored.</p>";
      choice("Submit TAP", 1);
    } else if (step === 1) {
      lesson.innerHTML = '<b class="present">T</b><b class="correct">A</b><b class="wrong">P</b><p>T belongs somewhere else. A is locked in the middle. P is out.</p><p id="lessonHint">Which word fits?</p>';
      choice("TAN", 1, "T needs to move away from the first spot.");
      choice("CAT", 2);
    } else if (step === 2) {
      lesson.innerHTML = "<h3>Cat, dog, hamster, goldfish</h3><p id='lessonHint'>Now choose the one-word connection.</p>";
      choice("Pets", 3);
      choice("Birds", 2, "What could all four live as in someone’s home?");
    } else {
      lesson.innerHTML = "<h3>You got it!</h3><p>All four can be pets. You’re ready to play.</p>";
      exit.textContent = "Play now";
    }
    (choices.firstElementChild || exit).focus();
  }
  function openPanel(id) {
    document.querySelector("dialog[open]")?.close();
    if (id === "practice") dismissIntro();
    if (id === "profile") Play.refreshProfile();
    byId(id).showModal();
    if (id === "practice") practice();
  }
  Play.open = openPanel;
  document.querySelectorAll("[data-open]").forEach(button => {
    button.onclick = () => openPanel(button.dataset.open);
  });
  document.querySelectorAll("[data-close]").forEach(button => {
    button.onclick = () => button.closest("dialog").close();
  });
  document.querySelectorAll("[data-assist]").forEach(element => {
    if (Play.mode === "daily") element.remove();
    else element.hidden = false;
  });
  if (Play.mode !== "daily") {
    byId("resetBtn").onclick = () => openPanel("resetDialog");
    byId("confirmReset").onclick = () => { byId("resetDialog").close(); resetPuzzle(); };
  }

  const reportText = () => byId("report").value.trim();
  const reportTitle = () => byId("kind").value + " · " + Play.name;
  function validReport() {
    byId("reportStatus").textContent = reportText() ? "" : "Add a short description first.";
    if (!reportText()) byId("report").focus();
    return !!reportText();
  }
  byId("openReport").onclick = () => {
    if (!validReport()) return;
    const url = new URL("https://github.com/tdk75z5275-glitch/MAD-CNX/issues/new");
    url.searchParams.set("title", reportTitle());
    url.searchParams.set("body", reportText());
    window.open(url.href, "_blank", "noopener,noreferrer");
  };
  byId("copyReport").onclick = async () => {
    if (!validReport()) return;
    try {
      await navigator.clipboard.writeText(reportTitle() + "\n" + reportText());
      byId("reportStatus").textContent = "Report copied.";
    } catch {
      byId("report").select();
      byId("reportStatus").textContent = "Copy the selected text using your device’s Copy command.";
    }
  };

  const measures = {};
  function renderTimings() {
    byId("readings").textContent = Object.entries(measures)
      .map(([name, value]) => name + " " + Math.round(value) + " ms").join(" · ") || "Measuring this visit…";
  }
  function measure(name, value) {
    measures[name] = value;
    if (byId("diagnostics").open) renderTimings();
  }
  byId("diagnostics").ontoggle = renderTimings;
  document.addEventListener("puzzle-ready", () => {
    if (!("First puzzle" in measures)) measure("First puzzle", performance.now());
  });
  if (window.PerformanceObserver) {
    for (const [type, name] of [["largest-contentful-paint","Largest paint"],["event","Slowest interaction"]]) {
      if (!PerformanceObserver.supportedEntryTypes?.includes(type)) continue;
      const observer = new PerformanceObserver(list => {
        for (const item of list.getEntries()) {
          measure(name, type === "event" ? Math.max(measures[name] || 0, item.duration) : item.startTime);
        }
      });
      observer.observe({ type, buffered:true });
    }
  }
  const network = byId("network");
  function syncNetwork() {
    network.hidden = navigator.onLine;
    network.textContent = navigator.onLine ? "" : "Offline · Playing with saved puzzles and the local word list.";
  }
  syncNetwork();
  window.addEventListener("online", syncNetwork);
  window.addEventListener("offline", syncNetwork);
  const offlineState = byId("offlineState");
  offlineState.textContent = "Offline storage unavailable on this browser or page.";
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    offlineState.textContent = "Preparing offline play…";
    navigator.serviceWorker.register("./sw.js").then(async registration => {
      const worker = registration.installing;
      if (worker) worker.addEventListener("statechange", () => {
        if (worker.state === "redundant" && !registration.active) offlineState.textContent = "Offline setup failed. Reload when online.";
      });
      await navigator.serviceWorker.ready;
      offlineState.textContent = "Ready for offline play.";
    }).catch(() => { offlineState.textContent = "Offline setup failed. Reload when online."; });
  }
})();

(() => {
  const MAX_MISTAKES = 8;
  let mistakes = 0, lost = false, checking = false;
  const tracker = document.createElement("div");
  tracker.id = "mistakeTracker";
  tracker.setAttribute("role", "status");
  const result = document.createElement("div");
  result.id = "lossResult";
  result.setAttribute("role", "status");
  const next = document.createElement("button");
  next.id = "nextAfterLoss";
  next.textContent = "Next Puzzle";
  next.hidden = true;
  document.getElementById("statusMessage").after(tracker, result, next);
  document.getElementById("instructionsBox")?.insertAdjacentHTML("beforeend", `<br>You have ${MAX_MISTAKES} mistakes per puzzle. A valid word submission with any wrong word or a wrong connection costs one. Incomplete or invalid words do not count.`);
  const update = () => { tracker.textContent = `Mistakes left: ${Math.max(0, MAX_MISTAKES - mistakes)} / ${MAX_MISTAKES}`; };
  function freeze(on) {
    document.querySelectorAll(".letterBox").forEach(box => { box.readOnly = on; });
    ["submitBtn", "hintBtn", "resetBtn", "connectionBtn", "connHintBtn"].forEach(id => { const el = document.getElementById(id); if (el) el.disabled = on; });
    const conn = document.getElementById("connectionGuess"); if (conn) conn.readOnly = on;
    const keyboard = document.getElementById("keyboard"); if (keyboard) keyboard.style.pointerEvents = on ? "none" : "";
  }
  function showLoss() {
    freeze(true);
    document.querySelectorAll(".letterBox").forEach(box => { box.disabled = true; });
    const p = puzzles[currentPuzzle];
    result.textContent = `Out of guesses. Answers: ${p.answers.join(", ")}. Connection: ${p.connection}. ${GAME_MODE === "daily" ? "Come back tomorrow." : ""}`;
    next.hidden = GAME_MODE !== "infinite";
    update();
  }
  function clearLoss() { result.textContent = ""; next.hidden = true; freeze(false); update(); }
  const baseSave = saveGameState;
  saveGameState = function() {
    baseSave();
    try {
      const state = JSON.parse(localStorage.getItem(STATE_KEY));
      if (!state) return;
      state.mistakes = mistakes; state.lost = lost;
      state.limitDay = GAME_MODE === "daily" ? DAILY_DATE : null;
      state.limitPuzzle = puzzles[currentPuzzle]?.sentence;
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (error) { console.error("Could not save guess limit", error); }
  };
  const baseRestore = restoreGameState;
  restoreGameState = function(state) {
    const same = state.limitPuzzle === state.puzzles?.[state.currentPuzzle]?.sentence && (GAME_MODE !== "daily" || state.limitDay === DAILY_DATE);
    mistakes = same ? Math.max(0, Math.min(MAX_MISTAKES, Number(state.mistakes) || 0)) : 0;
    lost = same && (!!state.lost || mistakes >= MAX_MISTAKES);
    baseRestore(state);
    if (lost) showLoss(); else clearLoss();
  };
  const baseReset = resetPuzzle;
  resetPuzzle = function() {
    if (lost || checking) return;
    const attempts = currentGuesses;
    baseReset(); currentGuesses = attempts; update(); saveGameState();
  };
  const baseNext = nextPuzzle;
  nextPuzzle = async function() {
    const before = currentPuzzle;
    next.disabled = true;
    try { await baseNext(); } finally {
      next.disabled = false;
      if (currentPuzzle !== before) { mistakes = 0; lost = false; clearLoss(); saveGameState(); }
    }
  };
  next.addEventListener("click", () => nextPuzzle());
  const baseConnection = checkConnection;
  checkConnection = function() {
    if (lost || checking || puzzleSolved || advancingPuzzle) return;
    const guess = document.getElementById("connectionGuess").value.trim().toLowerCase();
    if (!guess) return;
    const wrong = !connectionsMatch(guess, puzzles[currentPuzzle].connection);
    if (wrong) { mistakes++; lost = mistakes >= MAX_MISTAKES; }
    baseConnection(); update();
    if (lost) { showLoss(); saveGameState(); }
  };
  const baseCheck = checkAnswers;
  checkAnswers = async function() {
    if (lost || checking || puzzleSolved || advancingPuzzle || !puzzles[currentPuzzle]) return;
    checking = true; freeze(true);
    const answers = puzzles[currentPuzzle].answers;
    const guesses = answers.map((answer, w) => Array.from({length: answer.length}, (_, i) => document.getElementById(`word${w}_letter${i}`).value.toLowerCase()).join(""));
    const status = document.getElementById("statusMessage");
    status.textContent = "";
    try {
      for (let w = 0; w < answers.length; w++) {
        if (guesses[w].length !== answers[w].length) {
          status.textContent = "Finish the word first";
          checking = false; freeze(false); return;
        }
        if (!(await isRealWord(guesses[w]))) {
          status.textContent = `"${guesses[w]}" is not a real word`;
          checking = false; freeze(false); return;
        }
      }
      const prior = mistakes, attempts = currentGuesses, priorStreak = streak;
      if (guesses.some((guess, i) => guess !== answers[i].toLowerCase())) {
        mistakes++; lost = mistakes >= MAX_MISTAKES;
      }
      if (lost) { streak = 0; updateStats(); }
      update(); saveGameState();
      const validate = isRealWord;
      isRealWord = async () => true;
      try { await baseCheck(); }
      catch (error) { mistakes = prior; lost = false; currentGuesses = attempts; streak = priorStreak; updateStats(); update(); saveGameState(); throw error; }
      finally { isRealWord = validate; }
      const duration = answers.reduce((sum, answer) => sum + answer.length, 0) * 300 + 650;
      setTimeout(() => {
        checking = false; freeze(false);
        if (lost) showLoss();
        saveGameState();
      }, duration);
    } catch (error) {
      checking = false; freeze(false);
      status.textContent = "Could not check the words. Try again.";
      console.error(error);
    }
  };
  update();
})();

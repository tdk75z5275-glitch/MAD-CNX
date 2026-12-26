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
  document.getElementById("trackers").prepend(tracker);
  document.getElementById("trackers").after(result, next);
  const instructions = document.getElementById("instructionsBox");
  if (instructions) instructions.innerHTML = `
    Use the topic and sentence to fill in the blanks.
    Submit one or more words in any order with Enter or Submit Words. Correct letters lock in.
    <p>A solid line means the right spot (green, or blue in high contrast). Yellow with a double line means the wrong spot. A crossed-out letter is absent or an extra copy.</p>
    <strong>Keyboard</strong> · Select a word to see only its clues. Yellow means a letter still needs a spot, even if another copy is locked in.
    <br><strong>${MAX_MISTAKES} mistakes</strong> · Each submission with a new wrong word costs one.
    Correct, unfinished, invalid and unchanged words cost nothing.
    <br>Once all four words are solved, guess their one-word connection. A wrong connection costs one mistake and resets your streak.`;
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
    if (lost || checking || !puzzles[currentPuzzle]?.answers) return;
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
  window.checkAnswers = async function() {
    if (lost || checking || puzzleSolved || advancingPuzzle || !puzzles[currentPuzzle]?.answers) return;
    const status = document.getElementById("statusMessage");
    const pending = pendingWords();
    if (!pending.length) {
      status.textContent = showConnectionIfReady() ? "" : "Finish a word or change a previous guess.";
      return;
    }

    checking = true;
    freeze(true);
    status.textContent = "Checking words…";
    try {
      // Puzzle answers are always valid, even if the dictionary is offline.
      const valid = await Promise.all(pending.map(({ guess, answer }) =>
        guess === answer || isRealWord(guess)
      ));
      const words = pending.filter((word, i) => valid[i]);
      const invalid = pending.filter((word, i) => valid[i] === false);
      const messages = invalid.map(({ guess }) => `“${guess}” isn’t in the dictionary.`);
      if (valid.includes(null)) messages.push("Couldn’t verify a word. No penalty for it. Check your connection or try a different word.");
      status.textContent = messages.join(" ");
      if (!words.length) return;

      const animation = revealWords(words);
      currentGuesses++;
      if (words.some(({ guess, answer }) => guess !== answer)) {
        mistakes++;
        lost = mistakes >= MAX_MISTAKES;
        if (lost) { streak = 0; updateStats(); }
      }
      update();
      saveGameState();
      await animation;
      if (!lost) {
        if (!showConnectionIfReady() && lastFocusedBox?.disabled) {
          focusTile(document.querySelector(".letterBox:enabled"));
        }
        saveGameState();
      }
    } catch (error) {
      status.textContent = "Could not check the words. Try again.";
      console.error(error);
    } finally {
      checking = false;
      if (lost) showLoss();
      else freeze(false);
    }
  };
  update();
})();

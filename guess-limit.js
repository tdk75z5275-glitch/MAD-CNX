(() => {
  const MAX_MISTAKES = 8;
  let mistakes = 0, lost = false, checking = false;
  const tracker = document.createElement("div");
  tracker.id = "mistakeTracker";
  tracker.setAttribute("role", "status");
  document.getElementById("trackers").prepend(tracker);
  const instructions = document.getElementById("instructionsBox");
  if (instructions) instructions.innerHTML = `
    Use the topic and sentence to fill in the blanks.
    Submit one or more words in any order with Enter or Submit Words. Correct letters lock in.
    <p>A solid line means the right spot (green, or blue in high contrast). Yellow with a double line means the wrong spot. A crossed-out letter is absent or an extra copy.</p>
    <strong>Keyboard</strong> · Select a word to see only its clues. Yellow means a letter still needs a spot, even if another copy is locked in. A × on a yellow key means you already tried that letter in the selected spot. You can still type it.
    <p><strong>Guess history</strong> · Tap a word to see your previous guesses with their original colors. Switch words in the history panel or tap its heading to close it. Reviewing guesses is free.</p>
    <br><strong>${MAX_MISTAKES} mistakes</strong> · Each submission with a new wrong word costs one.
    Correct, unfinished, invalid and unchanged words cost nothing.
    <br>Once all four words are solved, guess their one-word connection. A wrong connection costs one mistake and resets your streak.`;
  if (GAME_MODE === "infinite") {
    document.querySelector("#resetDialog p").textContent =
      "Clear your letters and restore all 8 mistakes? Any hints already used still make this an assisted puzzle.";
    for (const id of ["hintBtn","connHintBtn"]) {
      document.getElementById(id).title = "Using a hint means this puzzle won’t count toward your streak or solves.";
    }
  }
  const update = () => { tracker.textContent = `Mistakes left: ${Math.max(0, MAX_MISTAKES - mistakes)} / ${MAX_MISTAKES}`; };
  function freeze(on) {
    document.querySelectorAll(".letterBox").forEach(box => { box.readOnly = on; });
    ["submitBtn", "hintBtn", "resetBtn", "connectionBtn", "connHintBtn"].forEach(id => { const el = document.getElementById(id); if (el) el.disabled = on; });
    const conn = document.getElementById("connectionGuess"); if (conn) conn.readOnly = on;
    const keyboard = document.getElementById("keyboard"); if (keyboard) keyboard.style.pointerEvents = on ? "none" : "";
  }
  function showLoss() {
    freeze(true);
    update();
    Play.finish(false,mistakes);
  }
  function clearLoss() { freeze(false); update(); }
  Play.expire = () => {
    if (Play.round.ended || lost || puzzleSolved) return;
    lost = true;
    streak=0;
    updateStats();
    showLoss();
  };
  Play.cost=()=>mistakes;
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
    if (lost) { freeze(true); update(); Play.finish(false,mistakes,true); }
    else {
      clearLoss();
      if (puzzleSolved) Play.finish(true,mistakes,true);
    }
  };
  const baseReset = resetPuzzle;
  resetPuzzle = function() {
    if (GAME_MODE === "daily" || Play.round?.ended || lost || checking || !puzzles[currentPuzzle]?.answers) return;
    const attempts = currentGuesses;
    if (GAME_MODE === "infinite") {
      // Clearing the board never clears a hint already used on this puzzle.
      mistakes = 0;
      Play.round.misses = [0,0,0,0];
    }
    baseReset();
    currentGuesses = attempts;
    update();
    saveGameState();
  };
  const baseNext = nextPuzzle;
  nextPuzzle = async function() {
    const before = currentPuzzle;
    if (advancingPuzzle) return;
    const next = document.getElementById("continueGame");
    next.disabled = true;
    try {
      if (Play.extra && currentPuzzle + 1 >= puzzles.length) puzzles.push(Play.pick());
      await baseNext();
      if (currentPuzzle !== before) {
        if (GAME_MODE !== "survival") mistakes = 0;
        lost = false;
        clearLoss();
        Play.start(null,true);
        saveGameState();
      }
    } finally { next.disabled = false; }
  };
  const baseConnection = checkConnection;
  checkConnection = function() {
    if (Play.timeUp() || Play.round?.ended || lost || checking || puzzleSolved || advancingPuzzle) return;
    if (document.querySelector(".letterBox:enabled")) return;
    const guess = document.getElementById("connectionGuess").value.trim().toLowerCase();
    if (!guess) return;
    const wrong = !connectionsMatch(guess, puzzles[currentPuzzle].connection);
    if (wrong) { mistakes++; lost = mistakes >= MAX_MISTAKES; }
    baseConnection(); update();
    if (lost) showLoss();
    else if (puzzleSolved) Play.finish(true,mistakes);
  };
  window.checkAnswers = async function() {
    if (Play.timeUp() || Play.round?.ended || lost || checking || puzzleSolved || advancingPuzzle || !puzzles[currentPuzzle]?.answers) return;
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
      if (Play.timeUp() || lost) return;
      const words = pending.filter((word, i) => valid[i]);
      const invalid = pending.filter((word, i) => valid[i] === false);
      const messages = invalid.map(({ guess }) => `“${guess}” isn’t in the dictionary.`);
      if (valid.includes(null)) messages.push("Couldn’t verify a word. No penalty for it. Check your connection or try a different word.");
      status.textContent = messages.join(" ");
      if (!words.length) return;

      for (const {boxes,guess,answer} of words) {
        const i=Number(boxes[0].closest(".wordGroup").dataset.word);
        if (guess!==answer) Play.round.misses[i]++;
      }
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
        for (const {boxes,guess,answer} of words) {
          if (guess===answer) Play.celebrate(boxes[0].closest(".wordGroup"));
        }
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

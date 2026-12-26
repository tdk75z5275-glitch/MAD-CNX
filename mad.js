const GAME_MODE = Play.mode;
document.documentElement.dataset.gameMode = GAME_MODE;
const DAILY_DATE = Play.today;
const STATE_KEY = Play.key;
// Compare with what this tab actually loaded, including older unversioned saves.
// A delayed lookup or prefetch must never commit over another tab's newer game.
let savedSnapshot;
function activeSave() {
    if (GAME_MODE === "daily" && Play.rollover()) return false;
    if (savedSnapshot === undefined) return true;
    try {
        if (localStorage.getItem(STATE_KEY) === savedSnapshot) return true;
    } catch { return true; } // Allow play without storage.
    const warning = document.getElementById("newerGame");
    if (warning.hidden) {
        warning.hidden = false;
        warning.scrollIntoView?.({block:"nearest"});
    }
    for (const id of ["gameArea","keyboard","finish"]) document.getElementById(id).inert = true;
    return false;
}
let advanceTimer = null;
let scoredCurrent = false;

// =========================
// Game Variables
// =========================
let generatingPuzzles = false;
let currentGuesses = 0;

let totalGuesses = 0;

let puzzlesSolved = 0;

let currentStreak = 0;



let bestGuess = Infinity;
let currentPuzzle = 0;
let puzzleSolved = false;
let lastFocusedBox = null;
let wordClues = [];
let wordGuesses = [];
let historyWord = 0;

let puzzles = [];

let streak = 0;
let bestStreak = 0;
let totalSolved = 0;

let hintsUsedCurrent = 0;
let hintsUsedTotal = 0;

let connHintsUsed = 0;
let connHintsUsedTotal = 0;

// =========================
// Start Game
// =========================

window.onload = async function () {
    document.getElementById("refreshGame").onclick = () => location.reload();
    window.addEventListener("storage", event => {
        if (event.key === STATE_KEY || event.key === null) activeSave();
    });

    document
        .getElementById("submitBtn")
        .addEventListener("click", checkAnswers);


    document
        .getElementById("connectionBtn")
        .addEventListener("click", checkConnection);


    let hintBtn = document.getElementById("hintBtn");
    if(hintBtn) hintBtn.addEventListener("click", useHint);

    // Reset confirmation is handled by app.js.

    let connHintBtn = document.getElementById("connHintBtn");
    if(connHintBtn) connHintBtn.addEventListener("click", useConnectionHint);


    buildKeyboard();

    document.getElementById(Play.extra ? "moreTab" : GAME_MODE + "Tab").setAttribute("aria-current", "page");
    document.getElementById("modeLabel").textContent = GAME_MODE === "daily" ? "Daily · " + DAILY_DATE + " (UTC)" : "Infinite · keep playing";
    let saved = loadGameState();
    const resumed = saved?.round && saved.runId === Play.runId &&
        (GAME_MODE !== "infinite" || saved.currentPuzzle === 0) &&
        (GAME_MODE !== "daily" || saved.day === DAILY_DATE);
    if (Play.extra) saved = Play.prepare(saved);
    if (GAME_MODE === "infinite" && Array.isArray(saved?.puzzles)) {
        saved = await prepareInfiniteSave(saved);
    }
    if (GAME_MODE === "daily") {
        const today = dailyPuzzleFor(DAILY_DATE);
        if (!today) { document.querySelector(".question").textContent = "No daily puzzle is available today."; return; }
        if (!saved || saved.day !== DAILY_DATE || saved.puzzles?.[0]?.sentence !== today.sentence) {
            saved = { ...(saved || {}), day: DAILY_DATE, puzzles: [today], currentPuzzle: 0, currentGuesses: 0, puzzleSolved: false, scoredCurrent: !!(saved && saved.day === DAILY_DATE && (saved.scoredCurrent || saved.puzzleSolved)), hintsUsedCurrent: 0, connHintsUsed: 0, round: null, wordClues: [], wordGuesses: [], activeBoxId: null, boxStates: [], connectionBoxVisible: false };
        } else { saved.puzzles = [today]; saved.currentPuzzle = 0; }
    }

    if(saved && Array.isArray(saved.puzzles) && saved.puzzles.length > 0){

        restoreGameState(saved);

    } else {

        document.querySelector(".question").innerHTML = "Loading puzzles...";

        puzzles = await initialPuzzleBatch();
        Play.start();

        loadPuzzle();
        updateStats();
        saveGameState();

    }


    Play.ready(!!resumed);
    if (pendingFirstBatch) {
        pendingFirstBatch.then(queueFreshPuzzles);
        pendingFirstBatch = null;
    }
    document.addEventListener("keydown", function(e){

    if (Play.round?.ended || document.querySelector("dialog[open]") || e.isComposing) return;
    if(e.key !== "Enter"){
        return;
    }
    if (document.activeElement.closest("a, button, summary")) return;
    e.preventDefault();

    if(document.activeElement.id === "connectionGuess" || (!lastFocusedBox && document.getElementById("connectionBox").style.display === "block")){

        checkConnection();

    }
    else{

        checkAnswers();

    }

});

};


// =========================
// Fetch Puzzles from AI
// =========================

// Older Infinite saves predate topics. Restore a clue when we know the
// subject, without using the connection or a hidden answer as the title.
const legacyTopics = {
    hearing: "Listening closely", animals: "A lively chase",
    orchestra: "Concert rehearsal", light: "A bright display",
    aviation: "Preparing for takeoff", carpentry: "In the workshop",
    flower: "Inside a bloom", electronics: "Troubleshooting a device",
    fortification: "Defending a stronghold", emotion: "Under pressure",
    optics: "A light experiment", medicine: "At the hospital",
    sediment: "Pieces of the landscape", navigation: "Finding the way",
    game: "A friendly competition", meteorology: "Outside conditions",
    music: "In the concert hall", track: "Race day", tailoring: "Making an outfit",
    botany: "Life in the garden", maritime: "At the harbor",
    coding: "Building software", art: "A creative studio",
    astronomy: "Looking beyond Earth", geology: "Inside our planet",
    baking: "In the kitchen", mystery: "Solving a puzzle",
    equestrian: "At the riding school", physics: "A science experiment",
    oceanography: "Exploring the deep", geomorphology: "A changing landscape",
    physiology: "The body in action", construction: "On the job site",
    reflex: "Automatic reactions", strategy: "Planning the next move",
    chemistry: "In the laboratory", mythology: "Ancient legends",
    deciduous: "Seasons in the woods", dermatology: "At the clinic",
    automotive: "Inside the garage", judiciary: "A day in court",
    ophthalmology: "A vision exam", plant: "Growing outdoors",
    surgery: "In the operating room", accounting: "Checking the books",
    nautical: "At the docks", electromagnetism: "Inside a circuit"
};

const backupPuzzles = [
    { sentence: "A {clown} tossed a {ball} past a {juggler} under the big {tent}.", topic: "An afternoon show", connection: "circus", difficulty: "easy" },
    { sentence: "The {batter} swung at the {pitch} and ran to first {base} as the {crowd} cheered.", topic: "A day at the park", connection: "baseball", difficulty: "easy" },
    { sentence: "She put a {stamp} on the {envelope} and dropped the {letter} in the {box}.", topic: "Sending a note", connection: "mail", difficulty: "easy" },
    { sentence: "He polished his {boots}, tightened his {bindings} and rode the {lift} up the {slope}.", topic: "Winter break", connection: "skiing", difficulty: "easy" },
    { sentence: "The {actor} read the {script} while the {director} stood beside the {camera}.", topic: "Behind the scenes", connection: "film", difficulty: "easy" },
    { sentence: "A {hiker} checked her {map} before following the {trail} to the {summit}.", topic: "A steep climb", connection: "mountain", difficulty: "easy" },
    { sentence: "The {ear} heard a {sound} as the {voice} became an {echo}.", topic: "Listening closely", connection: "hearing", difficulty: "easy" },
    { sentence: "The {cat} chased the {mouse} while a {dog} watched a {bird}.", topic: "A lively chase", connection: "animals", difficulty: "easy" }
];

function infinitePuzzle(puzzle, restoreLegacy = false) {
    if (typeof puzzle?.sentence !== "string" || typeof puzzle.connection !== "string") return null;
    if (puzzle.sentence.length > 300 || /[{}]/.test(puzzle.sentence.replace(/\{[a-z]+\}/gi,""))) return null;
    if (/[<>]/.test(puzzle.sentence) || !/^[a-z]+$/i.test(puzzle.connection.trim())) return null;
    const connection = puzzle.connection.trim().toLowerCase();
    const answers = Array.from(puzzle.sentence.matchAll(/\{([^{}]+)\}/g), m => m[1].trim().toLowerCase());
    if (!connection || new Set(answers).size !== 4 || answers.length !== 4 || answers.includes(connection) || answers.some(word => !/^[a-z]+$/.test(word)) || (!restoreLegacy && isDailyPuzzle(puzzle))) return null;

    const spoilers = new Set([connection, ...answers]);
    function usableTopic(value) {
        if (typeof value !== "string") return false;
        const words = value.trim().toLowerCase().match(/[a-z]+/g) || [];
        return value.trim().length <= 80 && words.length > 0 &&
            !/^(?:topic )?(?:unavailable|not available|unknown|none|null|undefined|n a|tbd)(?: for this puzzle)?$/.test(words.join(" ")) &&
            !words.some(word => spoilers.has(word));
    }

    let topic = puzzle.topic;
    if (!usableTopic(topic)) {
        if (!restoreLegacy || !Object.hasOwn(legacyTopics, connection)) return null;
        topic = legacyTopics[connection];
        if (!usableTopic(topic)) return null;
    }
    return { ...puzzle, connection, topic: topic.trim(), difficulty: levels.includes(puzzle.difficulty) ? puzzle.difficulty : "easy" };
}

// Only record puzzles that actually reached the board. A discarded prefetch
// must never consume a puzzle. Persist this small history alongside the save.
const historyLimit = 400;
const connectionGap = 20;
let infiniteHistory = [];
function puzzleIdentity(p) {
    const lower = p.sentence.toLowerCase();
    return {
        words: Array.from(lower.matchAll(/\{([a-z]+)\}/g), m => m[1]).sort().join("|"),
        frame: lower.replace(/\{[a-z]+\}/g, " _ ").replace(/[^a-z_]+/g," ").trim(),
        link: p.connection.trim().toLowerCase()
    };
}
function rememberInfinite(p) {
    const identity = puzzleIdentity(p);
    if (infiniteHistory.at(-1)?.words === identity.words) return;
    infiniteHistory.push(identity);
    if (infiniteHistory.length > historyLimit) infiniteHistory.shift();
}
function freshSelector(reserved = []) {
    const queue = reserved.map(puzzleIdentity);
    const words = new Set([...infiniteHistory,...queue].map(p=>p.words));
    const recent = [...infiniteHistory.slice(-connectionGap),...queue];
    const frames = new Set(recent.map(p=>p.frame));
    const links = new Set(recent.map(p=>p.link));
    return function accept(p) {
        if (!p) return false;
        const id = puzzleIdentity(p);
        if (words.has(id.words) || frames.has(id.frame) || links.has(id.link)) return false;
        words.add(id.words);
        frames.add(id.frame);
        links.add(id.link);
        return true;
    };
}
async function prepareInfiniteSave(saved) {
    const index = saved.currentPuzzle || 0;
    const current = infinitePuzzle(saved.puzzles[index], true);
    infiniteHistory = Array.isArray(saved.infiniteHistory) ?
        saved.infiniteHistory.slice(-historyLimit).filter(r => r && typeof r.words==="string" &&
            typeof r.frame==="string" && typeof r.link==="string") : [];
    if (!infiniteHistory.length) {
        for (const old of saved.puzzles.slice(Math.max(0,index-historyLimit),index)) {
            if (old && typeof old.sentence==="string" && typeof old.connection==="string") rememberInfinite(old);
        }
    }
    const accept = freshSelector(current ? [current] : []);
    const upcoming = saved.puzzles.slice(index + 1).map(p => infinitePuzzle(p, true)).filter(p => p && !isDailyPuzzle(p) && accept(p));
    // Solved puzzles are already recorded in historyHTML. Only the current
    // puzzle and the remaining queue are needed to resume play.
    if (current) return { ...saved, currentPuzzle: 0, puzzles: [current, ...upcoming] };

    // Keep a recovery copy of an unrecognized legacy puzzle in progress.
    // Never attach its tiles or mistake count to a different sentence.
    if (saved.puzzles[index] && (saved.currentGuesses || saved.boxStates?.some(box => box.value))) {
        try {
            localStorage.setItem(STATE_KEY + "BeforeTopics", JSON.stringify(saved));
        } catch (error) {
            console.warn("Could not back up legacy puzzle", error);
        }
    }
    return {
        ...saved, puzzles: upcoming.length ? upcoming : await initialPuzzleBatch(),
        currentPuzzle: 0, currentGuesses: 0, puzzleSolved: false, scoredCurrent: false,
        hintsUsedCurrent: 0, connHintsUsed: 0, mistakes: 0, lost: false, limitPuzzle: null,
        round: null, wordClues: [], wordGuesses: [], activeBoxId: null,
        boxStates: [], connectionBoxVisible: false
    };
}

// Let a slow first request finish while the player starts a built-in round.
let pendingFirstBatch = null;
async function initialPuzzleBatch() {
    const request = fetchInfinitePuzzles(30000);
    let timer;
    const deadline = new Promise(resolve => { timer = setTimeout(() => resolve(null), 1500); });
    const early = await Promise.race([request, deadline]);
    clearTimeout(timer);
    if (early) return early;
    pendingFirstBatch = request;
    return builtInBatch();
}

function queueFreshPuzzles(batch) {
    if (!puzzles[currentPuzzle]?.backup || batch[0]?.backup) return;
    const remaining = puzzles.slice(currentPuzzle + 1).filter(p => !p.backup);
    const fresh = batch.filter(freshSelector([puzzles[currentPuzzle], ...remaining]));
    if (!fresh.length) return;
    // The player may have advanced while waiting. Leave all played tiles intact.
    puzzles.splice(currentPuzzle + 1, puzzles.length, ...fresh, ...remaining);
    saveGameState();
}

async function fetchInfinitePuzzles(timeout) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        if (navigator.onLine === false) throw new Error("Offline");
        const returning = puzzles.length || infiniteHistory.length;
        const response = await fetch("/generate-puzzles?count=5" + (returning ? "&new=true" : ""),
            {signal:controller.signal, cache:"no-store"});
        if (!response.ok) throw new Error("Puzzle request failed");
        const data = await response.json();
        if (Array.isArray(data)) {
            const batch = data.map(p => infinitePuzzle(p)).filter(freshSelector(puzzles.slice(currentPuzzle)));
            if (batch.length) return batch;
        }
    } catch (error) {
        console.warn("Could not fetch Infinite puzzles", error);
    } finally {
        clearTimeout(timer);
    }
    return builtInBatch();
}

function builtInBatch() {
    const accept = freshSelector(puzzles.slice(currentPuzzle));
    const pool = [...scenes, ...backupPuzzles];
    const batch = [];
    // Sample scenes without replacement. Try every variant before giving up
    // on a scene, even when the connection has been played many times.
    while (pool.length && batch.length < 6) {
        const scene = pool.splice(Math.floor(Math.random()*pool.length),1)[0];
        if (scene.sentence) {
            if (!isDailyPuzzle(scene) && accept(scene)) batch.push({...scene,backup:true});
            continue;
        }
        const start = Math.floor(Math.random()*81);
        for (let offset=0;offset<81;offset++) {
            const p = sparePuzzle(scenePuzzle(scene,(start+offset)%81));
            if (!isDailyPuzzle(p) && accept(p)) { batch.push(p); break; }
        }
    }
    return batch;
}

let morePuzzlesPromise = null;
let advancingPuzzle = false;
function loadMorePuzzles() {
    if (!morePuzzlesPromise) {
        morePuzzlesPromise = fetchInfinitePuzzles(30000).then(batch => {
            puzzles.push(...batch);
            saveGameState();
        }).finally(() => { morePuzzlesPromise = null; });
    }
    return morePuzzlesPromise;
}


// =========================
// Load Current Puzzle
// =========================

function loadPuzzle(){
    document.getElementById("connectionBox").style.display = "none";
    document.getElementById("statusMessage").textContent = "";

    document.getElementById("connectionStatus").textContent = "";
    let sentence = puzzles[currentPuzzle].sentence.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");

    let answers = [];

    sentence = sentence.replace(/\{(.*?)\}/g, function(match, word, offset, original){

        answers.push(word.toLowerCase());

        let html = `<span class="wordGroup" data-word="${answers.length - 1}" style="--letters:${word.length}">`;

        for(let i = 0; i < word.length; i++){

            let isFirst = word[i] !== word[i].toLowerCase() || (i === 0 && (!original.slice(0, offset).trim() || /[.!?]\s*$/.test(original.slice(0, offset))));

            html += `<input
                        maxlength="1"
                        class="letterBox"
                        data-first="${isFirst}"
                        autocomplete="off"
                        autocorrect="off"
                        autocapitalize="none"
                        spellcheck="false"
                        inputmode="none"
                        aria-label="Word ${answers.length}, letter ${i + 1} of ${word.length}"
                        id="word${answers.length-1}_letter${i}">`;

        }

        html += `</span>`;

        return html;

    });

    puzzles[currentPuzzle].answers = answers;
    if (GAME_MODE === "infinite") rememberInfinite(puzzles[currentPuzzle]);
    clearWordHistory(answers);
    lastFocusedBox = null;

    if(document.getElementById("currentDifficulty")) document.getElementById("currentDifficulty").hidden = GAME_MODE !== "infinite";
    if(document.getElementById("difficultyBar")) document.getElementById("difficultyBar").hidden = GAME_MODE !== "infinite";
    if(document.getElementById("currentDifficulty")) document.getElementById("currentDifficulty").textContent =
        "Difficulty: " + puzzles[currentPuzzle].difficulty.toUpperCase();

    if(document.getElementById("currentDifficulty")) document.getElementById("currentDifficulty").className =
        puzzles[currentPuzzle].difficulty.toLowerCase();

    document.getElementById("puzzleTopic").textContent = puzzles[currentPuzzle].topic;
    if (GAME_MODE === "infinite") document.getElementById("modeLabel").textContent =
        puzzles[currentPuzzle].backup ? "Infinite · Built-in puzzle" : "Infinite";

    if (Play.extra) {
        const p = puzzles[currentPuzzle];
        document.getElementById("modeLabel").textContent = Play.name +
            (GAME_MODE === "archive" ? " · "+Play.date : p.category && GAME_MODE!=="blind" ? " · "+p.category : "");
        if (GAME_MODE === "blind") document.getElementById("puzzleTopic").textContent = "Find the hidden topic";
        document.getElementById("currentDifficulty").hidden = !p.category;
    }
    document.querySelector(".question").innerHTML = sentence;

    document.getElementById("puzzleControls").removeAttribute("inert");
    setupLetterBoxes();
    document.querySelectorAll(".wordGroup").forEach((group, index) => {
        group.addEventListener("click", () => {
            if (!wordGuesses[index].length) return;
            showWordHistory(index);
            document.getElementById("guessHistory").open = true;
        });
    });
    renderTileFeedback();

    updateHintTracker();

    updateDifficulty();
    document.dispatchEvent(new Event("puzzle-ready"));
   
}

// =========================
// Letter Box Helpers
// =========================

function setTileStatus(box, status){
    const base = box.dataset.baseLabel || box.getAttribute("aria-label");
    box.dataset.baseLabel = base;
    box.dataset.status = status;
    const description = status === "correct" ? "correct spot" : status === "present" ? "wrong spot" : status === "wrong" ? "not in this word or an extra copy" : "";
    box.title = description;
    box.setAttribute("aria-label", base + (description ? ", " + description : ""));
    renderTileFeedback();
}
function renderTileFeedback(){
    const details = document.getElementById("feedbackDetails");
    const output = document.getElementById("letterFeedback");
    const scored = Array.from(document.querySelectorAll(".letterBox")).filter(box => box.dataset.status && box.value).map(box => box.dataset.baseLabel + ": " + box.value.toUpperCase() + " — " + box.title);
    details.hidden = scored.length === 0;
    output.textContent = scored.join(" · ");
}
function resetTileColor(box){

    box.classList.remove(
        "correct",
        "wrong",
        "present"
    );

    setTileStatus(box, "");

}

function clearWordHistory(answers) {
    wordClues = answers.map(() => ({}));
    wordGuesses = answers.map(() => []);
    historyWord = 0;
    const history = document.getElementById("guessHistory");
    history.ontoggle = () => {
        if (history.open) {
            const rows = document.getElementById("guessRows");
            rows.scrollTop = rows.scrollHeight;
            keepHistoryVisible();
        }
    };
    history.open = false;
    history.hidden = true;
    document.getElementById("guessRows").replaceChildren();
    const tabs = document.getElementById("guessWords");
    tabs.replaceChildren();
    answers.forEach((_, index) => {
        const button = document.createElement("button");
        button.textContent = "Word " + (index + 1);
        button.addEventListener("click", () => showWordHistory(index));
        tabs.appendChild(button);
    });
    document.querySelectorAll(".wordGroup.hasGuesses").forEach(group => group.classList.remove("hasGuesses"));
}

// When the mobile keyboard sticks to the bottom, the document viewport
// extends behind it. Bring the open panel just above the keyboard.
function keepHistoryVisible() {
    if (!matchMedia("(max-width:600px) and (min-height:511px)").matches) return;
    const history = document.getElementById("guessHistory");
    const keyboard = document.getElementById("keyboard");
    if (!history.open || history.hidden || keyboard.hidden) return;
    const bottom = history.getBoundingClientRect().bottom;
    const overflow = bottom + 10 - keyboard.getBoundingClientRect().top;
    if (overflow > 0) window.scrollBy(0,overflow);
}

// Only scored submissions enter the history. Re-score saved strings against
// this board so later edits and hints cannot change a previous row's colors.
function showWordHistory(index) {
    const history = document.getElementById("guessHistory");
    history.hidden = !wordGuesses.some(guesses => guesses.length);
    if (history.hidden) return;
    historyWord = index;
    const guesses = wordGuesses[index];
    document.getElementById("guessCount").textContent = "· Word " + (index + 1) + " (" + guesses.length + ")";
    const tabs = document.getElementById("guessWords").children;
    wordGuesses.forEach((list, i) => {
        tabs[i].setAttribute("aria-pressed", String(index === i));
        tabs[i].setAttribute("aria-label", "Word " + (i + 1) + ", " + list.length + (list.length === 1 ? " guess" : " guesses"));
    });
    const rows = document.getElementById("guessRows");
    rows.replaceChildren();
    rows.setAttribute("aria-label", "Previous guesses for word " + (index + 1));
    if (!guesses.length) rows.textContent = "No guesses yet for this word.";
    const descriptions = {correct:"correct spot",present:"wrong spot",wrong:"absent or extra"};
    guesses.forEach((guess, attempt) => {
        const row = document.createElement("div");
        row.className = "guessRow";
        row.setAttribute("role", "img");
        const scores = scoreLetters(guess, puzzles[currentPuzzle].answers[index]);
        const letters = Array.from(guess.toUpperCase());
        row.setAttribute("aria-label", "Guess " + (attempt + 1) + ", " + guess + ". " +
            letters.map((letter, i) => letter + " " + descriptions[scores[i]]).join(", "));
        letters.forEach((letter, i) => {
            const tile = document.createElement("b");
            tile.className = scores[i];
            tile.textContent = letter;
            row.appendChild(tile);
        });
        rows.appendChild(row);
    });
    rows.scrollTop = rows.scrollHeight;
    keepHistoryVisible();
}

function selectBox(box) {
    if (lastFocusedBox === box) return;
    lastFocusedBox?.classList.remove("active");
    lastFocusedBox = box;
    box?.classList.add("active");
    if (box) {
        const index = Number(box.closest(".wordGroup").dataset.word);
        if (index !== historyWord) showWordHistory(index);
    }
    refreshKeyboard();
}

function focusTile(box, preventScroll = false) {
    // Programmatic focus may not fire a focus event in an inactive tab.
    selectBox(box);
    const mobile = matchMedia("(max-width: 600px)").matches;
    box.focus({ preventScroll: mobile || preventScroll });
    if (!mobile || preventScroll) return;
    const rect = box.getBoundingClientRect();
    const keyboard = document.getElementById("keyboard").getBoundingClientRect();
    const bottom = keyboard.top > 0 && keyboard.top < window.innerHeight ? keyboard.top : window.innerHeight;
    if (rect.top < 24) window.scrollBy(0, rect.top - 24);
    else if (rect.bottom > bottom - 12) window.scrollBy(0, rect.bottom - bottom + 12);
}

function focusNextAvailable(boxes, fromIndex){

    for(let i = fromIndex + 1; i < boxes.length; i++){

        if(!boxes[i].disabled){

            focusTile(boxes[i]);
            return;

        }

    }

}

function focusPrevAvailable(boxes, fromIndex){

    for(let i = fromIndex - 1; i >= 0; i--){

        if(!boxes[i].disabled){

            focusTile(boxes[i]);
            return;

        }

    }

}
function setupLetterBoxes(){

    let boxes = document.querySelectorAll(".letterBox");
    if (matchMedia("(max-width: 600px) and (pointer: coarse)").matches) document.getElementById("connectionGuess").inputMode = "none";


    boxes.forEach(function(box,index){
        if (matchMedia("(max-width: 600px) and (pointer: coarse)").matches) box.inputMode = "none";


        box.addEventListener("input", function(){


            // Clear message when player starts a new guess
            document.getElementById("statusMessage").textContent = "";
            let message = document.getElementById("messageBox");

            if(message){

                message.innerHTML = "";

            }



            this.value = this.value.replace(/[^a-zA-Z]/g, "");



            if(this.dataset.first === "true"){

                this.value = this.value.toUpperCase();

            } 
            else {

                this.value = this.value.toLowerCase();

            }



            resetTileColor(this);


            if(this.value !== ""){

                focusNextAvailable(boxes,index);

            }


            saveGameState();


        });




        box.addEventListener("keydown",function(e){


            if(e.key === "Backspace" &&
               this.value === "" &&
               index > 0){


                focusPrevAvailable(boxes,index);


            }



            if(e.key === "ArrowRight"){

                focusNextAvailable(boxes,index);

            }



            if(e.key === "ArrowLeft"){

                focusPrevAvailable(boxes,index);

            }


        });




        box.addEventListener("focus", () => selectBox(box));
    });

    const first = Array.from(boxes).find(box => !box.disabled);
    if (first) focusTile(first, true);
}

// A tile loses its status when edited. Skip unchanged guesses (including
// previous misses) so they never cost another mistake on a later submit.
function pendingWords() {
    const answers = puzzles[currentPuzzle].answers;
    const words = [];
    document.querySelectorAll(".wordGroup").forEach((group, index) => {
        const boxes = Array.from(group.querySelectorAll(".letterBox"));
        if (boxes.some(box => !box.value)) return;
        if (!boxes.some(box => !box.disabled && !box.dataset.status)) return;
        const guess = boxes.map(box => box.value).join("").toLowerCase();
        words.push({ boxes, guess, answer: answers[index], repeated: wordGuesses[index].includes(guess) });
    });
    return words;
}

function scoreLetters(guess, answer) {
    const result = Array(answer.length).fill("wrong");
    const remaining = {};
    // Reserve exact matches first, so duplicate letters only count once per occurrence.
    for (let i = 0; i < answer.length; i++) {
        if (guess[i] === answer[i]) result[i] = "correct";
        else remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
    }
    for (let i = 0; i < guess.length; i++) {
        if (result[i] !== "correct" && remaining[guess[i]] > 0) {
            result[i] = "present";
            remaining[guess[i]]--;
        }
    }
    return result;
}

function revealWords(words) {
    let delay = 0;
    const reduce = document.documentElement.classList.contains("motion") || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const flipDuration = reduce ? 0 : 340;
    const stagger = reduce ? 0 : 44;
    const misses = [];

    for (const { boxes, guess, answer, repeated } of words) {
        const scores = scoreLetters(guess, answer);
        const group = boxes[0].closest(".wordGroup");
        if (!repeated) wordGuesses[group.dataset.word].push(guess);
        group.classList.add("hasGuesses");
        boxes.forEach((box, i) => {
            if (box.disabled) return;
            const status = scores[i];
            // Save the whole result together, even if the page reloads mid-flip.
            box.disabled = status === "correct";
            setTileStatus(box, status);
            if (!box.disabled) misses.push(box);
            box.classList.remove("correct", "present", "wrong", "flip", "shake");
            void box.offsetWidth;
            box.style.animationDelay = delay + "ms";
            box.classList.add("flip");
            setTimeout(() => box.classList.add(status), delay + flipDuration / 2);
            delay += stagger;
        });
        rememberClues(group);
    }

    return new Promise(resolve => setTimeout(() => {
        for (const box of misses) {
            box.style.animationDelay = "";
            box.classList.remove("flip");
            box.classList.add("shake");
            setTimeout(() => box.classList.remove("shake"), 400);
        }
        // Typing a final letter can auto-advance into a different word.
        // Bring the player back to the guess that needs work.
        if (misses.length) {
            focusTile(misses.includes(lastFocusedBox) ? lastFocusedBox : misses[0]);
        }
        const selected = lastFocusedBox?.closest(".wordGroup") || words[0].boxes[0].closest(".wordGroup");
        showWordHistory(Number(selected.dataset.word));
        refreshKeyboard();
        resolve();
    }, delay - stagger + flipDuration));
}

function showConnectionIfReady() {
    if (document.querySelector(".letterBox:not(:disabled)")) return false;
    document.getElementById("connectionBox").style.display = "block";
    selectBox(null);
    if (!puzzleSolved && !document.querySelector("dialog[open]")) document.getElementById("connectionGuess").focus({preventScroll:true});
    return true;
}


function connectionsMatch(guess, answer){

    const p=puzzles[currentPuzzle];
    if (guess === answer) return true;
    if (p?.answers?.includes(guess) || p?.topic?.toLowerCase().split(/[^a-z]+/).includes(guess)) return false;
    if (guess + "s" === answer || answer + "s" === guess) return true;
    return p?.connection === answer && validAliases(p).some(alias => guess === alias || guess === alias + "s");
}


function checkConnection(){

    let box = document.getElementById("connectionGuess");
    if (puzzleSolved || box.classList.contains("connectionCorrect") || advancingPuzzle) return;

    let guess = box.value
        .trim()
        .toLowerCase();
        if (!guess) return;

    box.classList.remove("connectionWrong");
    box.classList.remove("connectionCorrect");

    if (connectionsMatch(guess, puzzles[currentPuzzle].connection)) {
        box.classList.add("connectionCorrect");
        puzzleSolved = true; // Finished, including an assisted completion.
        document.getElementById("connectionStatus").textContent =
            Play.assisted() ? "Finished with hints." : "Correct connection!";
        if (!scoredCurrent && !Play.assisted()) {
            if (GAME_MODE !== "daily") streak++;
            totalSolved++;
            puzzlesSolved++;
            totalGuesses += currentGuesses;
            bestGuess = Math.min(bestGuess, currentGuesses);
            bestStreak = Math.max(streak, bestStreak);
            updateStats();
            addPuzzleToHistory(puzzles[currentPuzzle], currentGuesses);
        }
        scoredCurrent = true;
    } else {
        box.classList.add("connectionWrong");
        document.getElementById("connectionStatus").textContent = "Not quite. Try again.";
        if (GAME_MODE !== "daily") streak = 0;
        updateStats();

    }

}


async function nextPuzzle(){
    if (advancingPuzzle) return; advancingPuzzle = true; const nextIndex = currentPuzzle + 1; if (nextIndex >= puzzles.length) { const hint = document.getElementById("connectionHintText"); if (hint) hint.textContent = "Loading more puzzles..."; await loadMorePuzzles(); if (nextIndex >= puzzles.length) { if (hint) hint.textContent = "Couldn't load more puzzles. Try again."; let retry = document.getElementById("retryPuzzles"); if (!retry) { retry = document.createElement("button"); retry.id = "retryPuzzles"; retry.textContent = "Retry"; retry.onclick = nextPuzzle; document.getElementById("connectionBox").appendChild(retry); } advancingPuzzle = false; return; } } const retry = document.getElementById("retryPuzzles"); if (retry) retry.remove(); advancingPuzzle = false;


    currentPuzzle++;
    currentGuesses = 0;
    puzzleSolved = false;
    scoredCurrent = false;
    
    hintsUsedCurrent = 0;
    updateHintTracker();



    // If we are running low, generate more
    if(GAME_MODE === "infinite" && currentPuzzle >= puzzles.length - 2){


        loadMorePuzzles();


    }





    document.getElementById("connectionBox")
    .style.display = "none";


    let connBox = document.getElementById("connectionGuess");

    connBox.value = "";
    connBox.classList.remove("connectionCorrect", "connectionWrong");

    let hintDisplay = document.getElementById("connectionHintText");
    if(hintDisplay) hintDisplay.textContent = "";

    connHintsUsed = 0;


    loadPuzzle();


}


function buildKeyboard(){

    const rows = Play.layout()==="ABC" ? ["ABCDEFGHI","JKLMNOPQR","STUVWXYZ"] :
        Play.layout()==="AZERTY" ? ["AZERTYUIOP","QSDFGHJKLM","WXCVBN"] : [
        "QWERTYUIOP",
        "ASDFGHJKL",
        "ZXCVBNM"
    ];


    let keyboard = document.getElementById("keyboard");

    keyboard.innerHTML = "";
    const label = document.createElement("strong");
    label.id = "keyboardLabel";
    label.setAttribute("aria-live", "polite");
    label.style.cssText = "text-align:center;font-size:14px;line-height:1.2";
    keyboard.appendChild(label);



    rows.forEach(function(rowLetters, rowIndex){


        let row = document.createElement("div");

        row.className = "keyboardRow";



        rowLetters.split("").forEach(function(letter){


            let key = document.createElement("button");

            key.textContent = letter;

            key.className = "key";

            key.id = "key_" + letter;



            key.addEventListener("mousedown", function(e){

                e.preventDefault();

            });



            key.addEventListener("click", function(){

                typeLetter(letter);

            });



            row.appendChild(key);


        });



        // Bottom row buttons
        if(rowIndex === rows.length - 1){



            // ENTER BUTTON

            let enterKey = document.createElement("button");

            enterKey.textContent = "ENTER";

            enterKey.className = "key keyWide";



            enterKey.addEventListener("mousedown", function(e){

                e.preventDefault();

            });



            enterKey.addEventListener("click", function(){


                if(document.activeElement.id === "connectionGuess" || (!lastFocusedBox && document.getElementById("connectionBox").style.display === "block")){

                    checkConnection();

                }
                else{

                    checkAnswers();

                }


            });



            row.appendChild(enterKey);





            // BACKSPACE BUTTON

            let backspaceKey = document.createElement("button");

            backspaceKey.textContent = "⌫";

            backspaceKey.className = "key keyWide";



            backspaceKey.addEventListener("mousedown", function(e){

                e.preventDefault();

            });



            backspaceKey.addEventListener("click", function(){

                typeBackspace();

            });



            row.appendChild(backspaceKey);


        }



        keyboard.appendChild(row);


    });


}

function typeLetter(letter){
    if (document.activeElement.id === "connectionGuess" || (!lastFocusedBox && document.getElementById("connectionBox").style.display === "block")) { const box = document.getElementById("connectionGuess"); if (!box.disabled && !box.readOnly) { box.setRangeText(letter.toLowerCase(), box.selectionStart, box.selectionEnd, "end"); box.dispatchEvent(new Event("input", {bubbles:true})); } return; }

    if(lastFocusedBox && !lastFocusedBox.disabled && !lastFocusedBox.readOnly){

        lastFocusedBox.value = letter;

        lastFocusedBox.dispatchEvent(new Event("input"));

    }

}
function typeBackspace(){
    if (document.activeElement.id === "connectionGuess" || (!lastFocusedBox && document.getElementById("connectionBox").style.display === "block")) { const box = document.getElementById("connectionGuess"); const start = box.selectionStart, end = box.selectionEnd; if (!box.disabled && !box.readOnly && (start !== end || start > 0)) { box.setRangeText("", start === end ? start - 1 : start, end, "end"); box.dispatchEvent(new Event("input", {bubbles:true})); } return; }

    if(!lastFocusedBox || lastFocusedBox.readOnly) return;


    let boxes = Array.from(
        document.querySelectorAll(".letterBox")
    );


    let index = boxes.indexOf(lastFocusedBox);






    if(lastFocusedBox.value !== "" &&
       !lastFocusedBox.disabled){


        lastFocusedBox.value = "";



        resetTileColor(lastFocusedBox);


        refreshKeyboard();

        saveGameState();


        return;

    }




    for(let i = index - 1; i >= 0; i--){


        if(!boxes[i].disabled){


            focusTile(boxes[i]);


            boxes[i].value = "";



            resetTileColor(boxes[i]);





            refreshKeyboard();

            saveGameState();


            break;


        }


    }

}



// Each count is the most copies of a letter confirmed by a single guess.
// A gray letter counts as zero. Editing the tiles must not erase these clues.
function rememberClues(group) {
    const clues = wordClues[group.dataset.word];
    const counts = {};
    for (const box of group.querySelectorAll(".letterBox")) {
        const letter = box.value.toLowerCase();
        if (!box.dataset.status || !letter) continue;
        counts[letter] = (counts[letter] || 0) + (box.dataset.status === "wrong" ? 0 : 1);
    }
    for (const [letter, count] of Object.entries(counts)) {
        clues[letter] = Math.max(clues[letter] || 0, count);
    }
}

function refreshKeyboard() {
    const group = lastFocusedBox?.closest(".wordGroup");
    const label = document.getElementById("keyboardLabel");
    const index = Number(group?.dataset.word);
    const clues = wordClues[index];
    const position = group ? Array.from(group.querySelectorAll(".letterBox")).indexOf(lastFocusedBox) : -1;
    const placed = {};
    if (group && clues) {
        for (const box of group.querySelectorAll(".letterBox:disabled")) {
            if (box.dataset.status !== "correct") continue;
            const letter = box.value.toLowerCase();
            placed[letter] = (placed[letter] || 0) + 1;
        }
    }

    const title = clues ? `Word ${index + 1} of ${wordClues.length}` : "Connection";
    if (label.textContent !== title) label.textContent = title;

    for (const key of document.querySelectorAll("#keyboard .key[id]")) {
        const letter = key.textContent.toLowerCase();
        const count = clues?.[letter];
        const locked = placed[letter] || 0;
        // Yellow wins if another confirmed copy is still out of place.
        let status = "";
        if (count > locked) status = "present";
        else if (locked) status = "correct";
        else if (count === 0) status = "wrong";
        key.classList.remove("correct", "present", "wrong");
        if (status) key.classList.add(status);
        // Keep the key yellow and playable. The marker is specific to this
        // word and slot, even when another copy is already locked in.
        const ruledOut = status === "present" && wordGuesses[index].some(guess => guess[position] === letter);
        key.classList.toggle("ruledOut", ruledOut);
        key.title = ruledOut ? "Already tried here. Try another spot." : "";
        const hint = ruledOut ? "wrong spot here, try another position" :
            status === "present" ? "still needs a spot" :
            status === "correct" ? "in place" : status === "wrong" ? "not in this word" : "";
        key.setAttribute("aria-label", hint ? key.textContent + ", " + hint : key.textContent);
    }
}


function addPuzzleToHistory(puzzle, guesses){


    let filledSentence =
    puzzle.sentence.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replace(/\{(.*?)\}/g,function(match,word){

        return `<span class="filledWord">${word}</span>`;

    });



    let difficulty =
    levels.includes(puzzle.difficulty) ? puzzle.difficulty : "medium";



    let entry = document.createElement("div");


    entry.className =
    "historyEntry " +
    getDifficultyClass(difficulty);




    entry.innerHTML = `


        <div class="difficultyLabel">

            ${difficulty.toUpperCase()}

        </div>


        <div class="historySentence">

            ${filledSentence}

        </div>


        <div class="guessCount">

            🎯 Solved in ${Number(guesses)} guess${guesses === 1 ? "" : "es"}

        </div>


        <div class="historyConnection">

            🔗 Connection: ${puzzle.connection.replace(/[^a-z]/gi,"")}

        </div>


    `;



    document
    .getElementById("historyList")
    .prepend(entry);
    updateHistoryHeading();



    currentGuesses = 0;


}
function storageProblem() {
    const warning = document.getElementById("storageWarning");
    warning.hidden = false;
    warning.textContent = "Browser storage unavailable. Progress may not survive a reload.";
}

let wordList;
async function isRealWord(word) {
    const candidates = [word];
    if (word.endsWith("s") && word.length > 3) candidates.push(word.slice(0, -1));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4800);
    try {
        if (!wordList) wordList = fetch("words.txt", {signal:controller.signal})
            .then(response => response.ok ? response.text() : null)
            .then(text => text ? new Set(text.split(/\s+/)) : null)
            .catch(() => null);
        const local = await wordList;
        if (!local) wordList = null;
        if (local && candidates.some(candidate => local.has(candidate))) return true;
        if (!navigator.onLine) return null;
        for (const candidate of candidates) {
            const response = await fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(candidate),
                {signal:controller.signal,referrerPolicy:"no-referrer"});
            if (response.ok) return true;
            if (response.status !== 404) return null;
        }
        return false;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

function updateStats() {
    const stats = document.getElementById("statsBox");
    const average = puzzlesSolved ? (totalGuesses / puzzlesSolved).toFixed(1) : "–";
    const entries = [["Streak",streak],["Best streak",bestStreak],["Solved",totalSolved],
        ["Avg guesses",average],["Best solve",Number.isFinite(bestGuess) ? bestGuess : "–"]];
    stats.replaceChildren();
    for (const [title,value] of entries) {
        const item = document.createElement("div");
        const number = document.createElement("span");
        number.className = "statValue";
        number.textContent = value;
        item.append(number, title);
        stats.append(item);
    }
}

function getDifficultyClass(difficulty){

    if(difficulty === "easy"){

        return "easyDifficulty";

    }


    if(difficulty === "medium"){

        return "mediumDifficulty";

    }


    if(difficulty === "hard"){

        return "hardDifficulty";

    }


    if(difficulty === "expert"){

        return "expertDifficulty";

    }


    return "mediumDifficulty";

}


// =========================
// Persistence (localStorage)
// =========================

function saveGameState(){
    if (!activeSave()) return;

    try{

        let boxStates = [];

        document.querySelectorAll(".letterBox").forEach(function(box){

            boxStates.push({
                id: box.id,
                value: box.value,
                status: box.dataset.status || "",
                disabled: box.disabled
            });

        });

        let state = {
            runId: Play.runId,
            ...Play.limitState(),
            infiniteHistory: GAME_MODE === "infinite" ? infiniteHistory : undefined,
            round: Play.round,
            puzzles: puzzles,
            currentPuzzle: currentPuzzle,
            currentGuesses: currentGuesses,
            puzzleSolved,
            scoredCurrent,
            day: GAME_MODE === "daily" ? DAILY_DATE : null,
            puzzlesSolved,
            totalGuesses,
            bestGuess: Number.isFinite(bestGuess) ? bestGuess : null,
            streak: streak,
            bestStreak: bestStreak,
            totalSolved: totalSolved,
            hintsUsedCurrent: hintsUsedCurrent,
            hintsUsedTotal: hintsUsedTotal,
            connHintsUsed: connHintsUsed,
            connHintsUsedTotal: connHintsUsedTotal,
            boxStates: boxStates,
            wordClues,
            wordGuesses,
            activeBoxId: lastFocusedBox?.id,
            connectionBoxVisible:
                document.getElementById("connectionBox").style.display === "block",
            historyHTML: document.getElementById("historyList").innerHTML
        };

        const snapshot = JSON.stringify(state);
        if (!activeSave() || snapshot === savedSnapshot) return;
        localStorage.setItem(STATE_KEY, snapshot);
        savedSnapshot = snapshot;

    }catch(error){

        storageProblem();

    }

}

function loadGameState(){

    try{
        const raw = localStorage.getItem(STATE_KEY);
        savedSnapshot = raw;
        if (!raw) return null;
        const saved = JSON.parse(raw);
        if (!Array.isArray(saved?.puzzles)) return null;
        if(saved.round && (!Array.isArray(saved.round.misses) || saved.round.misses.length!==4 ||
             !Number.isFinite(saved.round.start) || (saved.round.ended && !Array.isArray(saved.round.ended.misses)))) saved.round=null;
        if(saved.round?.invite && !/^\?mode=match&run=[a-f0-9-]+#[A-Za-z0-9_-]+$/.test(saved.round.invite)) delete saved.round.invite;
        if (!Number.isInteger(saved.currentPuzzle) || saved.currentPuzzle < 0) saved.currentPuzzle = 0;
        saved.boxStates = Array.isArray(saved.boxStates) ? saved.boxStates.filter(tile =>
            typeof tile?.id === "string" && /^word[0-9]+_letter[0-9]+$/.test(tile.id) &&
            typeof tile.value === "string" && (!tile.status || ["correct","present","wrong"].includes(tile.status))
        ) : [];
        return saved;

    }catch(error){

        storageProblem();

        return null;

    }

}

function restoreGameState(state){

    puzzles = state.puzzles;
    currentPuzzle = state.currentPuzzle;
    currentGuesses = state.currentGuesses || 0;
    puzzleSolved = !!state.puzzleSolved;
    scoredCurrent = !!state.scoredCurrent || puzzleSolved;
    puzzlesSolved = state.puzzlesSolved || 0;
    totalGuesses = state.totalGuesses || 0;
    bestGuess = state.bestGuess ?? Infinity;
    streak = GAME_MODE === "daily" ? Play.dailyStreak() : state.streak || 0;
    bestStreak = Math.max(streak, state.bestStreak || 0);
    totalSolved = state.totalSolved || 0;
    hintsUsedCurrent = state.hintsUsedCurrent || 0;
    hintsUsedTotal = state.hintsUsedTotal || 0;
    connHintsUsed = state.connHintsUsed || 0;
    connHintsUsedTotal = state.connHintsUsedTotal || 0;

    Play.start(state.round);
    loadPuzzle();

    (state.boxStates || []).forEach(function(saved){

        let box = document.getElementById(saved.id);

        if(!box) return;

        box.value = saved.value;
        box.disabled = saved.disabled;

        if(saved.status){

            box.classList.add(saved.status);
            setTileStatus(box, saved.status);

        }

    });

    // Older saves contain only tile feedback. Recover their known clues too.
    const groups = document.querySelectorAll(".wordGroup");
    groups.forEach((group, index) => {
        wordClues[index] = { ...state.wordClues?.[index] };
        if (!state.wordClues?.[index]) rememberClues(group);
        const boxes = Array.from(group.querySelectorAll(".letterBox"));
        const guesses = state.wordGuesses?.[index];
        if (Array.isArray(guesses)) {
            wordGuesses[index] = guesses.filter(g => typeof g === "string" && g.length === boxes.length && /^[a-z]+$/.test(g));
        } else if (!hintsUsedCurrent && boxes.every(b => b.dataset.status && b.value)) {
            // Legacy saves only contain the last intact row.
            wordGuesses[index].push(boxes.map(b => b.value).join("").toLowerCase());
        }
        group.classList.toggle("hasGuesses", wordGuesses[index].length > 0);
    });
    if (!state.lost || state.connectionBoxVisible) {
        if (!showConnectionIfReady()) {
            const savedBox = document.getElementById(state.activeBoxId);
            const target = savedBox?.matches(".letterBox:enabled") ? savedBox :
                document.querySelector(".letterBox:enabled");
            focusTile(target, true);
        }
    }
    showWordHistory(Number(lastFocusedBox?.closest(".wordGroup").dataset.word ?? 0));
    refreshKeyboard();

    if(state.historyHTML){

        // Older saves include HTML. Rebuild only the display elements we use,
        // without event attributes, links or executable markup.
        const template=document.createElement("template");
        template.innerHTML=state.historyHTML;
        for(const node of template.content.querySelectorAll("*")){
            if(!["DIV","SPAN","BR","STRONG"].includes(node.tagName)){
                node.remove();
                continue;
            }
            for(const attr of Array.from(node.attributes))if(attr.name!=="class")node.removeAttribute(attr.name);
        }
        historyList.replaceChildren(template.content);
        updateHistoryHeading();
        historyList.querySelectorAll(".guessCount").forEach(el => el.textContent = el.textContent.replace("Solved in undefined guesses", "Guess count unavailable").replace("Solved in 1 guesses", "Solved in 1 guess"));

    }

    updateStats();
    updateHintTracker();

    if (puzzleSolved && GAME_MODE === "daily") document.getElementById("connectionStatus").textContent = "Daily puzzle solved! Come back tomorrow.";

}


// =========================
// Reset Puzzle
// =========================

function resetPuzzle(){
    if (GAME_MODE === "daily") return;
    clearTimeout(advanceTimer);
    advanceTimer = null;
    puzzleSolved = false;

    document.getElementById("connectionStatus").textContent = "";
    let boxes = document.querySelectorAll(".letterBox");

    boxes.forEach(function(box){

        box.value = "";
        box.disabled = false;
        resetTileColor(box);

    });

    Play.round.triedConnections = [];
    hintsUsedCurrent = 0;
    connHintsUsed = 0;

    document.getElementById("connectionBox").style.display = "none";

    let connBox = document.getElementById("connectionGuess");
    connBox.value = "";
    connBox.classList.remove("connectionCorrect", "connectionWrong");

    let connHint = document.getElementById("connectionHintText");
    if(connHint) connHint.textContent = "";

    document.getElementById("statusMessage").textContent = "";

    clearWordHistory(puzzles[currentPuzzle].answers);
    updateHintTracker();

    let first = document.querySelector(".letterBox");

    if (first) focusTile(first, true);
    refreshKeyboard();

    saveGameState();

}


// =========================
// Word Hints
// =========================

function revealBoxAnswer(box){

    let match = box.id.match(/word(\d+)_letter(\d+)/);

    if(!match) return;

    let w = Number(match[1]);
    let i = Number(match[2]);

    let answer = puzzles[currentPuzzle].answers[w];
    let letter = answer[i];

    box.value = box.dataset.first === "true" ? letter.toUpperCase() : letter;

    box.classList.remove("correct", "wrong", "present");
    box.classList.add("correct");
    setTileStatus(box, "correct");
    box.disabled = true;

}

function useHint(){
    if (GAME_MODE === "daily" || Play.round.ended || !activeSave()) return;

    let boxes = Array.from(document.querySelectorAll(".letterBox"));
    let unsolved = boxes.filter(box => !box.disabled);
    const target=lastFocusedBox?.closest(".wordGroup");
    const selected=unsolved.filter(b=>target?.contains(b));

    if(unsolved.length === 0) return;

    Play.round.hints++;
    hintsUsedCurrent++;
    hintsUsedTotal++;

    if(hintsUsedCurrent < 4){

        const choices = selected.length ? selected : unsolved;
        const yellow = choices.find(b=>b.dataset.status==="present");
        const group = yellow?.closest(".wordGroup");
        const answer = puzzles[currentPuzzle].answers[group?.dataset.word];
        const placement = yellow && choices.find(b=>group.contains(b) &&
            answer[Number(b.id.split("_letter")[1])] === yellow.value.toLowerCase());
        revealBoxAnswer(placement || choices[0]);

    } else {

        unsolved.forEach(revealBoxAnswer);

    }

    updateHintTracker();
    if (!showConnectionIfReady()) {
        const group = lastFocusedBox?.closest(".wordGroup");
        if (lastFocusedBox?.disabled) {
            focusTile(group.querySelector(".letterBox:enabled") || document.querySelector(".letterBox:enabled"));
        }
        refreshKeyboard();
    }

    saveGameState();

}

function updateHintTracker(){

    let tracker = document.getElementById("hintTracker");

    if(!tracker) return;

    tracker.textContent = `Word hints · ${hintsUsedCurrent}/4`;
    if (GAME_MODE === "infinite") {
        tracker.textContent += Play.assisted() ?
            " · Assisted · No streak or solve credit" : " · Use no hints to earn a solve";
    }

}


// =========================
// Connection Hints
// =========================

function useConnectionHint(){
    if (GAME_MODE === "daily" || !activeSave()) return;

    let answer = puzzles[currentPuzzle].connection;
    let hintDisplay = document.getElementById("connectionHintText");

    if (Play.round.ended || connHintsUsed >= 4) return;
    Play.round.hints++;
    connHintsUsed++;
    connHintsUsedTotal++;
    updateHintTracker();

    if(connHintsUsed >= 4){

        document.getElementById("connectionGuess").value = answer;

        if(hintDisplay){

            hintDisplay.textContent = answer.toUpperCase();

        }

    } else {

        let revealed = answer.slice(0, Math.min(answer.length,Math.ceil(answer.length*connHintsUsed/4)));
        let hidden = "_ ".repeat(answer.length - revealed.length).trim();

        if(hintDisplay){

            hintDisplay.textContent =
                revealed.toUpperCase().split("").join(" ") +
                (hidden ? " " + hidden : "");

        }

    }

    saveGameState();

}
function updateDifficulty(){

    const label =
    document.getElementById("difficultyLabel");

    if(!label) return;

    label.className = "";

    const difficulty =
    puzzles[currentPuzzle].difficulty.toLowerCase();

    label.classList.add(difficulty);

    label.textContent =
        difficulty.toUpperCase();

}
const historyToggle = document.getElementById("historyToggle");
const historyList = document.getElementById("historyList");
function updateHistoryHeading() {
    historyToggle.textContent = `📚 Solved Puzzles (${historyList.children.length}) ${historyList.style.display === "flex" ? "▲" : "▼"}`;
    }

historyToggle.addEventListener("click", function(){

    const open = historyList.style.display === "flex";

    if(open){

        historyToggle.setAttribute("aria-expanded","false");
        historyList.style.display = "none";
        historyToggle.innerHTML =
            `📚 Solved Puzzles (${historyList.children.length}) ▼`;

    }else{

        historyToggle.setAttribute("aria-expanded","true");
        historyList.style.display = "flex";
        historyToggle.innerHTML =
            `📚 Solved Puzzles (${historyList.children.length}) ▲`;

    }
    


});
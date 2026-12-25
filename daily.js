// Curated, deterministic daily schedule. Add a new version after this schedule ends; do not reorder entries.
const DAILY_TEMPLATES = [
    {sentence:"A {0} rested beside a {1} as a {2} rolled over the {3}.", choices:[["gull","seal","crab"],["shell","rock","pier"],["wave","tide","swell"],["sand","shore","coast"]], topic:"A day by the water", connection:"beach"},
    {sentence:"A {0} paused beside a {1} while a {2} crossed the {3}.", choices:[["deer","elk","moose"],["pine","maple","cedar"],["fox","bear","wolf"],["trail","path","clearing"]], topic:"A quiet walk outdoors", connection:"forest"},
    {sentence:"A {0} landed on a {1} near the {2} beside a {3}.", choices:[["bee","moth","butterfly"],["rose","lily","tulip"],["hedge","fence","tree"],["shovel","rake","hoe"]], topic:"A backyard visit", connection:"garden"},
    {sentence:"The {0} joined the {1} and {2} while the {3} kept time.", choices:[["piano","organ","keyboard"],["guitar","banjo","harp"],["violin","cello","flute"],["drum","triangle","tambourine"]], topic:"School talent show", connection:"instrument"},
    {sentence:"A {0} used a {1} to mark a {2} on the {3}.", choices:[["teacher","student","tutor"],["pencil","pen","marker"],["paper","worksheet","notebook"],["desk","table","lectern"]], topic:"A day in class", connection:"school"},
    {sentence:"A {0} stirred the {1} in a {2} with a {3}.", choices:[["chef","cook","baker"],["soup","sauce","stew"],["pot","pan","skillet"],["spoon","ladle","whisk"]], topic:"Preparing dinner", connection:"cooking"},
    {sentence:"A {0} fed the {1} before fixing the {2} beside the {3}.", choices:[["farmer","rancher","shepherd"],["cow","pig","horse"],["fence","gate","tractor"],["barn","stable","shed"]], topic:"Morning chores", connection:"farm"},
    {sentence:"A {0} lit a {1} near the {2} before unrolling a {3}.", choices:[["camper","hiker","scout"],["fire","lantern","candle"],["tent","cabin","trailer"],["blanket","mat","quilt"]], topic:"A night outdoors", connection:"camping"}
];
function dailyPuzzleFor(date) {
    let index = Math.floor((Date.parse(date + "T00:00:00Z") - Date.UTC(2026, 11, 25)) / 86400000);
    if (!Number.isFinite(index) || index < 0 || index >= DAILY_TEMPLATES.length * 81) return null;
    // Swap launch day with day 100 for a fresh puzzle on 2026-12-25.
    if (index === 0) index = 100; else if (index === 100) index = 0;
    const template = DAILY_TEMPLATES[index % DAILY_TEMPLATES.length];
    let variant = Math.floor(index / DAILY_TEMPLATES.length);
    const words = template.choices.map(options => { const word = options[variant % 3]; variant = Math.floor(variant / 3); return word; });
    return {sentence: template.sentence.replace(/\{(\d)\}/g, (_, i) => "{" + words[Number(i)] + "}"), topic: template.topic, connection: template.connection, difficulty: "easy"};
}
function isDailyPuzzle(puzzle) { const words = [...(typeof puzzle?.sentence === "string" ? puzzle.sentence : "").matchAll(/\{([^{}]+)\}/g)].map(m => m[1].trim().toLowerCase()); if (words.length !== 4) return false; return DAILY_TEMPLATES.some(({ choices }) => { function fits(slot, remaining) { return slot === 4 ? remaining.length === 0 : remaining.some((word, i) => choices[slot].some(choice => choice.trim().toLowerCase() === word) && fits(slot + 1, remaining.filter((_, j) => j !== i))); } return fits(0, words); }); }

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
    if (!Number.isFinite(index) || index < 0) return null;
    if (index >= 2) return scheduledPuzzle(index-2);
    // Swap launch day with day 100 for a fresh puzzle on 2026-12-25.
    if (index === 0) index = 100; else if (index === 100) index = 0;
    const template = DAILY_TEMPLATES[index % DAILY_TEMPLATES.length];
    let variant = Math.floor(index / DAILY_TEMPLATES.length);
    const words = template.choices.map(options => { const word = options[variant % 3]; variant = Math.floor(variant / 3); return word; });
    return {sentence: template.sentence.replace(/\{(\d)\}/g, (_, i) => "{" + words[Number(i)] + "}"), topic: template.topic, connection: template.connection, difficulty: "easy"};
}
function isDailyPuzzle(puzzle) { const words = [...(typeof puzzle?.sentence === "string" ? puzzle.sentence : "").matchAll(/\{([^{}]+)\}/g)].map(m => m[1].trim().toLowerCase()); if (words.length !== 4) return false; if (scenes.some(s => s.connection === puzzle.connection && s.variants.some(v=>v.every((w,i)=>w===words[i])))) return true; return DAILY_TEMPLATES.some(({ choices }) => { function fits(slot, remaining) { return slot === 4 ? remaining.length === 0 : remaining.some((word, i) => choices[slot].some(choice => choice.trim().toLowerCase() === word) && fits(slot + 1, remaining.filter((_, j) => j !== i))); } return fits(0, words); }); }

// Each scene has four independent sets of choices. Keep this order stable for
// shared puzzles and the archive. Rank combinations within each scene.
const scenes = `
Sports|basketball,hoops|At the buzzer|The {guard,player,forward} caught the {pass,lob,rebound} and aimed a {shot,jumper,layup} at the {rim,hoop,basket}.|The shooter finishes a play at the basket.
Sports|soccer,football|A roaring stadium|The {keeper,goalie,defender} blocked the {shot,kick,header} and sent the {ball,clearance,pass} down the {field,pitch,sideline}.|The defending side turns a shot on goal into a counterattack.
Sports|baseball,softball|Bottom of the ninth|The {batter,hitter,rookie} watched the {pitch,fastball,curveball}, gripped the {bat,handle,barrel} and drove a {hit,single,double}.|One swing can put a runner on base.
Sports|tennis|Match point|With a fresh {ball,grip,racket}, the {pro,player,champion} fired a {serve,volley,forehand} across the {net,court,baseline}.|The players trade strokes across a low net.
Sports|skiing,snowboarding|A winter getaway|From the {lift,lodge,summit}, we chose a {run,trail,route} through the {snow,powder,trees} and raced to the {base,valley,bottom}.|The route follows a snowy mountain downhill.
Sports|swimming,swim|The final lap|The {team,club,squad} watched the {race,relay,freestyle} from the {deck,stands,bleachers} as the leader touched the {wall,pad,touchpad}.|A touch at the end of a pool stops the clock.
Science|space,astronomy|Above the clouds|Through the {lens,scope,telescope}, we saw a {star,comet,planet} near the {moon,sun,horizon} and sketched its {path,orbit,position}.|Observers track celestial objects across the sky.
Science|chemistry,science|Safety goggles on|The {lab,class,chemist} mixed a {salt,powder,solution} with {water,acid,vinegar} in a glass {jar,flask,beaker}.|Mixing substances in glassware is a way to study reactions.
Science|electricity,electronics,circuit|The light comes on|A {cell,battery,generator} fed the {wire,cable,coil} through a {switch,relay,fuse} to power the {lamp,bulb,motor}.|Current travels from a power source through connected components.
Science|geology,rocks|On a field trip|The {guide,student,scientist} cracked the {rock,stone,sample} with a {pick,hammer,chisel} to expose a {gem,crystal,mineral}.|Breaking open stone reveals what the earth is made of.
Science|weather,meteorology|The afternoon forecast|A sudden {gust,breeze,squall} swept in from the {sea,coast,ocean}, bringing {rain,hail,sleet} and a drop in {heat,pressure,temperature}.|Wind and precipitation can signal a changing atmosphere.
Science|biology,microscopy|A closer look|A {cell,spore,bacterium} on the {slide,glass,sample} came into {view,focus,sight} under the {lens,scope,microscope}.|Magnification reveals tiny living structures.
Music|concert,show,gig|A packed arena|The {band,singer,headliner} took the {stage,platform,spotlight} as the {fans,crowd,audience} demanded another {song,tune,encore}.|A live performance brings musicians and fans together.
Music|drums,percussion,drumming|Keeping time|The {band,group,ensemble} followed the {beat,rhythm,tempo} as the {stick,brush,mallet} struck the {drum,snare,cymbal}.|Striking an instrument sets the pulse for the musicians.
Music|piano,keyboard|Black and white|At the {bench,stool,recital}, her {hand,finger,thumb} touched a single {key,note,chord} before the {tune,melody,prelude} began.|A player presses keys to make pitched sounds.
Music|recording,studio,production|Inside the sound booth|The {singer,artist,vocalist} adjusted the {mic,stand,headset} while the {crew,producer,engineer} replayed the {take,track,chorus}.|Performers and technicians capture sound for playback.
Music|orchestra,symphony,classical|The conductor nods|The {flute,oboe,clarinet} echoed the {horn,trumpet,trombone} while the {viola,cello,violin} carried the {tune,theme,melody}.|Woodwind, brass and string sections play a piece together.
Music|guitar,strings|Unplugged|The {pick,finger,thumb} brushed a {wire,string,strings} as the {player,artist,musician} leaned over the {neck,body,fretboard}.|A fretted string instrument can be played by hand or with a pick.
Movies|cinema,movie,film,theater|Friday night out|We bought a {ticket,pass,voucher}, grabbed some {soda,candy,popcorn} and found our {row,seat,section} before the {show,preview,feature}.|Admission, snacks and previews are part of going to the movies.
Movies|filming,cinema,film,production|Behind the scenes|The {actor,lead,performer} read the {line,script,dialogue} while the {crew,director,assistant} checked the {shot,camera,lighting}.|The cast and crew prepare a scene for the screen.
Movies|animation,cartoon|Frame by frame|The {artist,team,designer} drew a {face,figure,character} on each {page,sheet,layer} to create the illusion of {life,motion,movement}.|A sequence of drawings makes a character appear to move.
Movies|horror,scary,thriller|After midnight|A {ghost,shadow,monster} crept through the {door,attic,hallway} as a {scream,shriek,whisper} broke the {calm,quiet,silence}.|A hidden threat and a sudden sound build fear.
Movies|western,cowboy|Showdown at noon|The {sheriff,rider,outlaw} tied a {horse,mare,pony} outside the {bar,bank,saloon} in a dusty {town,village,settlement}.|Horses and frontier towns set the scene for this film genre.
Movies|editing,postproduction|The cutting room|The {team,crew,director} trimmed the {clip,scene,footage} and matched the {sound,audio,music} to the final {cut,shot,sequence}.|The footage and soundtrack come together after shooting.
Food|pizza|A slice to share|Spread the {sauce,pesto,puree} on the {base,crust,dough}, scatter {cheese,basil,pepperoni} on top and slide it into the {oven,grill,broiler}.|Toppings bake on a flat round of dough.
Food|baking,bakery,bake|Something smells good|The {cook,baker,chef} sifted the {flour,sugar,cocoa} into a {bowl,mixer,basin} before filling the {pan,tin,tray}.|Dry ingredients go into a mixture that will rise in the oven.
Food|coffee,cafe,espresso|The morning rush|The {barista,server,owner} filled a {cup,mug,tumbler} with a {latte,mocha,cappuccino} and added a swirl of {foam,cream,caramel}.|A café serves these drinks made with brewed beans.
Food|picnic|Lunch outdoors|We packed the {bread,fruit,sandwich} in a {bag,basket,cooler} and spread a {cloth,blanket,mat} under a {tree,willow,canopy}.|A packed meal is laid out outdoors.
Food|salad|A fresh side dish|Toss the {kale,spinach,lettuce} with sliced {onion,tomato,cucumber}, a splash of {oil,lemon,vinegar} and a pinch of {salt,pepper,oregano}.|Leafy greens and vegetables are tossed with dressing.
Food|soup,stew|A warm lunch|The {pot,pan,kettle} of {broth,stock,water} simmered with diced {beef,chicken,potato} and chopped {leek,celery,carrot}.|Ingredients cook slowly together in liquid.
Nature|ocean,sea,marine|Below the surface|A {shark,whale,dolphin} swam past a {reef,wreck,lagoon} while a {crab,ray,lobster} hid in the {sand,kelp,seaweed}.|These creatures share a saltwater habitat.
Nature|desert|An endless horizon|A {camel,lizard,scorpion} crossed the {sand,dune,plain} under a blazing {sun,sky,heat} in search of {water,shade,shelter}.|In dry habitats, animals must cope with heat and little water.
Nature|rainforest,jungle|Under a green roof|A {bird,parrot,toucan} perched on a {vine,branch,limb} above a {frog,snake,jaguar} in the damp {air,mist,undergrowth}.|Dense tropical vegetation shelters animals at different heights.
Nature|autumn,fall|A change of season|The {maple,oak,birch} dropped a {leaf,twig,branch} onto the {grass,lawn,path} as a cool {wind,breeze,gust} blew.|Deciduous trees shed leaves as temperatures cool.
Nature|pollination,pollen|A tiny visitor|A {bee,moth,butterfly} landed on a {rose,lily,blossom} and carried yellow {dust,pollen,grains} to the next {bud,bloom,flower}.|A visiting insect moves reproductive material between flowers.
Nature|volcano,eruption|A mountain awakens|A column of {ash,gas,smoke} rose from the {vent,peak,crater} as hot {rock,lava,magma} flowed toward the {sea,valley,village}.|Hot material escaping through a mountain opening signals an eruption.
Travel|airport,flight,flying,aviation|Ready for takeoff|The {pilot,crew,captain} boarded the {jet,plane,aircraft} at the {gate,ramp,terminal} before heading to the {strip,runway,taxiway}.|An aircraft moves from boarding to departure.
Travel|train,railway,railroad|All aboard|The {guard,porter,conductor} checked my {pass,ticket,reservation} as the {car,coach,carriage} rolled out of the {depot,station,terminal}.|A passenger rides in a carriage pulled along rails.
Travel|sailing,boat,boating|Out on the bay|The {crew,sailor,captain} raised the {sail,anchor,flag} and steered the {boat,yacht,vessel} away from the {dock,pier,harbor}.|A crew handles equipment as a vessel leaves port.
Travel|hotel,lodging|Checking in|The {clerk,host,receptionist} handed me a {key,card,pass} and pointed to the {lift,stairs,elevator} leading to my {room,suite,floor}.|A guest receives access to overnight accommodation.
Travel|hiking,hike,trekking|The long way up|The {guide,hiker,group} followed a {path,trail,route} past a {creek,stream,waterfall} and reached the {peak,ridge,summit}.|The group follows a walking route up a mountain.
Travel|driving,road,car|Crossing the country|The {driver,family,couple} stopped for {gas,fuel,food} at a {stop,station,diner} beside the {road,highway,freeway}.|Travel by car often includes stops along major roads.
Arts|painting,paint,art|A blank canvas|The {artist,student,painter} dipped a {brush,sponge,roller} into the {paint,color,pigment} and added a {line,stroke,layer}.|An artist builds an image by applying color to a surface.
Arts|pottery,ceramics|At the wheel|The {potter,artist,maker} shaped wet {clay,earth,mud} into a {cup,bowl,vase} and fired it in the {kiln,oven,furnace}.|Shaped clay becomes hard when heated.
Arts|photography,photo,camera|Golden hour|The {artist,student,photographer} adjusted the {lens,focus,aperture} and pressed the {key,button,shutter} to capture a {shot,photo,portrait}.|Light enters a camera to make a still image.
Arts|theater,theatre,drama,play|Opening night|The {cast,actor,lead} waited behind the {set,curtain,backdrop} for the {cue,signal,music} to start the final {act,scene,performance}.|Performers take their cues during a live stage production.
Arts|sewing,stitching,tailoring|A loose button|The {tailor,worker,designer} pulled the {thread,yarn,string} through the {eye,loop,hole} and repaired the {seam,hem,pocket}.|Thread joins fabric or mends a garment.
Arts|writing,book,literature|The final draft|The {author,writer,editor} rewrote the {line,page,chapter} to give the {hero,reader,story} a better {end,ending,conclusion}.|Revising prose can change the way a story finishes.
`.trim().split("\n").map((row,id)=>{
    const [category,links,topic,pattern,why]=row.split("|");
    const [connection,...aliases]=links.split(",");
    const choices=Array.from(pattern.matchAll(/\{([^}]+)\}/g),m=>m[1].split(","));
    const variants=Array.from({length:81},(_,n)=>choices.map((group,i)=>group[Math.floor(n/3**i)%3]));
    const weight=words=>words.join("").length;
    variants.sort((a,b)=>weight(a)-weight(b));
    return {id,category,connection,aliases,topic,pattern,why,variants};
});
const levels=["easy","medium","hard","expert"];
function scenePuzzle(scene,variant) {
    const words=scene.variants[variant];
    let i=0;
    return {sentence:scene.pattern.replace(/\{[^}]+\}/g,()=>"{"+words[i++]+"}"),
        connection:scene.connection, aliases:scene.aliases, topic:scene.topic, why:scene.why,
        difficulty:levels[Math.min(3,Math.floor(variant/20))], category:scene.category,scene:scene.id,variant};
}
function scheduledPuzzle(day) {
    const round=Math.floor(day/scenes.length);
    const i=(day*13+round*5)%scenes.length;
    return scenePuzzle(scenes[i],(round*37+i*23+7)%81);
}

// Reserve one new lead word per scene for Infinite. These combinations
// never enter the Daily calendar, even in an offline game.
const alternateLeads = [
 "rookie striker fan opponent cabin class",
 "eyepiece technician supply geologist storm microbe",
 "trio drummer lesson musician piccolo nail",
 "wristband star cartoonist phantom stranger producer",
 "butter apprentice manager cheese cabbage saucepan",
 "turtle snake monkey willow beetle steam",
 "copilot attendant skipper manager climber motorist",
 "illustrator sculptor reporter actress apprentice novelist"
].join(" ").split(" ");
function sparePuzzle(p) {
    return {...p, sentence:p.sentence.replace(/\{[a-z]+\}/i,"{"+alternateLeads[p.scene]+"}"),backup:true};
}

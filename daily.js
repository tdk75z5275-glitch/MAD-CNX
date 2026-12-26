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
    // The first two UTC dates have already been published. The curated
    // calendar starts December 27, 2026. Append new seasons before fallback.
    if (index >= 2) {
        const day = index - 2;
        if (day < dailyCalendar.length) return {...dailyCalendar[day]};
        return scheduledPuzzle(day - dailyCalendar.length);
    }
    // Swap launch day with day 100 for a fresh puzzle on 2026-12-25.
    if (index === 0) index = 100;
    const template = DAILY_TEMPLATES[index % DAILY_TEMPLATES.length];
    let variant = Math.floor(index / DAILY_TEMPLATES.length);
    const words = template.choices.map(options => { const word = options[variant % 3]; variant = Math.floor(variant / 3); return word; });
    return {sentence: template.sentence.replace(/\{(\d)\}/g, (_, i) => "{" + words[Number(i)] + "}"), topic: template.topic, connection: template.connection, difficulty: "easy"};
}
function isDailyPuzzle(puzzle) {
    const sentence = typeof puzzle?.sentence === "string" ? puzzle.sentence : "";
    const words = Array.from(sentence.matchAll(/\{([^{}]+)\}/g), m=>m[1].trim().toLowerCase());
    if (words.length!==4) return false;
    return dailyWordSets.has(words.sort().join("|"));
}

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
Music|guitar,strings|Unplugged|The {pick,finger,thumb} brushed the {wire,string,strings} as the {player,artist,musician} leaned over the {neck,body,fretboard}.|A fretted string instrument can be played by hand or with a pick.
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
// Keep alternate connections only when they are not visible on the board.
function validAliases({aliases, sentence, topic, connection}) {
    if (!Array.isArray(aliases)) return [];
    const visible = new Set([connection, ...((sentence+" "+topic).toLowerCase().match(/[a-z]+/g)||[])]);
    return [...new Set(aliases.filter(a => typeof a === "string" && /^[a-z]{1,20}$/.test(a) && !visible.has(a)))].slice(0,8);
}
function scenePuzzle(scene,variant) {
    const words=scene.variants[variant];
    let i=0;
    const puzzle = {sentence:scene.pattern.replace(/\{[^}]+\}/g,()=>"{"+words[i++]+"}"),
        connection:scene.connection, aliases:scene.aliases, topic:scene.topic, why:scene.why,
        difficulty:levels[Math.min(3,Math.floor(variant/20))], category:scene.category,scene:scene.id,variant};
    puzzle.aliases = validAliases(puzzle);
    return puzzle;
}
function scheduledPuzzle(day) {
    const round=Math.floor(day/scenes.length);
    const i=(day*13+round*5)%scenes.length;
    return scenePuzzle(scenes[i],(round*37+i*23+7)%81);
}

// Reserve one new lead word per scene for Infinite. These combinations
// never enter the Daily calendar, even in an offline game.
const alternateLeads = [
 "rookie fullback slugger canister cabin class",
 "eyepiece technician dynamo geologist storm microbe",
 "trio drummer lesson musician piccolo fingernail",
 "wristband star cartoonist phantom stranger producer",
 "marinara apprentice manager cheese cabbage saucepan",
 "turtle snake monkey willow beetle steam",
 "copilot attendant skipper manager climber motorist",
 "illustrator sculptor reporter actress apprentice novelist"
].join(" ").split(" ");
function sparePuzzle(p) {
    const [lead,second,third,last]=[...p.sentence.matchAll(/\{[a-z]+\}/g)].map(m=>m[0]);
    const first="{"+alternateLeads[p.scene]+"}";
    const lines={
        baseball:`The ${first} swung at the ${second}, connected with the ${third} and ran out a ${last}.`,
        tennis:`The ${second} opened a ${first} of balls and practiced a ${third} on the far side of the ${last}.`,
        electricity:`Power from a ${first} passed through the ${second} and a ${third} before reaching the ${last}.`,
        guitar:`The ${third} brushed the ${second} with a ${first} and felt the ${last} vibrate.`,
        driving:`The ${first} pulled off the ${last} and found ${second} near a roadside ${third}.`
    };
    const sentence = lines[p.connection] || p.sentence.replace(lead,first);
    const backup = {...p,sentence,backup:true};
    backup.aliases = validAliases(backup);
    return backup;
}

// Append only. Each row is one distinct dated puzzle, not a set of
// interchangeable nouns. Asterisks mark hidden words in the editorial copy.
const dailyCalendar = `
chess|A trap in two moves|My *knight jumped over a *pawn, forking the *king and *queen.|One move threatens two pieces on a checkered board.
bread,baking|Before dawn|We mixed *yeast into the *flour, kneaded the *dough and shaped a *loaf.
eclipse|Noon turns dark|The *moon slipped in front of the *sun, casting its *shadow across the *earth.
library|Due tomorrow|I took my *card to the *desk to renew a *book with a cracked *spine.
hockey|Thin ice|A *skate cut the ice as the *goalie blocked the *puck with a *stick.
circus|Under the big top|A *clown on a *unicycle circled the *ring beneath a swinging *trapeze.
fossil,paleontology|Older than stone tools|In a slab of *rock we found the *print of a *leaf beside a tiny *bone.
rainbow|After the shower|A bright *arc stretched across the *sky, with *red above and *violet below.
tailor,tailoring|Made to measure|He measured my *waist, shortened each *sleeve and took in the *seam of my *jacket.
harbor,port|Safe from the storm|A *tug guided the *ship past the *buoy and up to the *dock.
wedding,marriage|A walk down the aisle|The *bride handed off her *bouquet before the *groom slipped a *ring onto her finger.
clock,time|Almost midnight|The short *hand crept toward *twelve as the *pendulum swung with each *tick.
dinosaur|A giant puzzle|It took a *crane to lift the heavy *skull onto the long *neck of the giant *skeleton.|The museum is assembling the bones of a prehistoric giant.
laundry,washing|Spin cycle|A red *sock in the *washer turned my white *shirt pink before it reached the *dryer.
boxing|Last round|The *referee stopped the *fight when one red *glove hit the *canvas.
honey,bees,beekeeping|A sweet harvest|A worker *bee carried *nectar into the *hive and filled a cell in the *comb.
magic,illusion|Now you see it|With a wave of her *wand, she pulled a white *rabbit from an empty *hat and made it *vanish.
railroad,railway|Crossing gates|A warning *bell rang as the *engine pulled the last *car across the *tracks.
compass,direction,navigation|Lost in the woods|The red *needle points *north, so turn right for *east and left for *west.
birthday|Once a year|Make a *wish, blow out every *candle on the *cake and open your *gift.
rocket,launch|Three, two, one|The *countdown ended, the *fuel ignited and a *booster lifted the *capsule off the pad.
dentist,dentistry|Open wide|Using a little *mirror, she found a *cavity in a back *tooth and put in a *filling.
jazz|An improvised set|A muted *trumpet took the first *solo as the upright *bass kept a steady *swing.
castle,fortress|An unwelcome visitor|The *guard raised the *drawbridge over the *moat and hurried up the stone *tower.
recycling|Second life|We sorted each *can, glass *bottle and scrap of *paper into the correct *bin.
bowling|The last frame|My *ball rolled down the *lane, missed the *gutter and knocked over the last *pin.
island|Land in sight|From the *boat, the entire *shore looked like a circle of *sand surrounded by *water.
fireplace,fire|A cold evening|A *log cracked above the *grate, sending a *spark up the *chimney.
ballet,dance|On tiptoe|In a pink *tutu and satin *slippers, the *dancer spun into a perfect *pirouette.
subway,metro|Beneath the city|One tap at the *turnstile got me to the *platform just as my *train emerged from the *tunnel.
telescope,astronomy|A backyard observatory|After leveling the *tripod, I pointed the *tube at a distant *star and looked through the *eyepiece.
sandwich|Packed for lunch|Between two slices of *bread I layered *ham, a slice of *cheese and a little *mustard.
pirate,piracy|A flag with crossed bones|The *captain buried a *chest of *gold and marked the spot on a *map.
passport,travel|At the border|An *officer checked my *photo and *visa before pressing a *stamp onto a blank page.
kite|A windy afternoon|I unwound the *string from its *spool until the paper *diamond with a long *tail soared overhead.
museum|Please do not touch|Behind the *glass, a handwritten *label identified the oldest *artifact in the *exhibit.
golf|One stroke left|I lined up the *putter on the *green and tapped the *ball straight into the *hole.
lightning,thunderstorm,storm|Count the seconds|A sudden *flash split the *cloud, followed by a jagged *bolt and a roll of *thunder.
knitting|A winter project|Grandma looped the *yarn around a *needle and added one more *stitch to my *scarf.
aquarium|Through the glass|Bubbles rose from the *filter as a striped *fish slipped behind the *coral in our *tank.
graduation|Moving the tassel|Wearing a square *cap and black *gown, I crossed the *stage to receive my *diploma.
bridge|Getting across|Steel *cables hung from each *tower to support the *deck high above the *river.
breakfast|First meal of the day|While the *toast popped up, I flipped an *egg and poured orange *juice beside my *cereal.
detective,mystery|A missing necklace|One muddy *footprint gave the *inspector a new *clue and cleared the main *suspect.
marathon,running|Twenty-six miles and change|Near the last *mile, a tired *runner found the strength to cross the *finish and collect a *medal.
tide,tides|A changing coastline|At *dawn the *sea covered the *rocks, but six hours later the same stones lay high and *dry.
puppet,puppetry,marionette|A wooden performer|Pulling a *string lifted the wooden *arm and made the little *figure take a *bow.
camping,camp|Sleeping outside|We pitched a *tent, lit a *lantern and unrolled a sleeping *bag beside the *fire.
zoo|Feeding time|A *keeper tossed a *fish to a hungry *seal before visiting the *giraffe enclosure.
origami|A thousand cranes|Start with a *square, make a diagonal *fold and sharpen each *crease until a tiny *bird takes shape.|A crane is a classic model made by folding a single sheet.
carnival,fair|Bright lights on the midway|After a ride on the giant *wheel, we won a stuffed *bear at a *booth and shared cotton *candy.
microscope,microscopy|A hidden world|I put a drop of *water on the *slide and adjusted the *lens until a single *cell came into focus.
football|Fourth and goal|The *quarterback faked a *handoff and threw a *pass for the winning *touchdown.
lighthouse,beacon|A warning in the fog|From a tall *tower on the *cliff, a rotating *beam warned each *ship away from the rocks.
orchestra,symphony|A silent signal|The *conductor raised a *baton and the *violin section answered the lone *flute.
garden,gardening|Getting my hands dirty|I dug a small *hole in the *soil, dropped in a *seed and sprinkled it with *water.
elevator,lift|Going up|I pressed the *button for my *floor and watched the *doors slide shut before the *cabin rose.
archery|Aiming for the middle|She drew back the *string on her *bow and sent an *arrow into the *bullseye.
snowman|A visitor in the yard|We stacked three balls of *snow, added a *carrot for a nose and used *coal for eyes under an old *hat.
newspaper,journalism,news|Hot off the press|The *editor shortened the *headline so the *story would fit on the front *page.
tea|A quiet afternoon|I let the *leaves steep in the *pot before pouring a *cup and adding a slice of *lemon.
bicycle,cycling,bike|Two wheels|Each turn of the *pedal pulled the *chain around a *gear and spun the rear *wheel.
jigsaw,puzzle|The missing corner|I tried the last *piece against the straight *edge until the *tab slid into the only open *gap.
market,shopping|Saturday stalls|The *vendor weighed a bag of *apples, named a *price and counted out my *change.
coral|A colorful colony|A tiny *polyp builds a hard *skeleton that helps a *reef grow beneath the *waves.
radio,broadcasting|On the air|The *host leaned into a *microphone as I tuned the *dial to my favorite *station.
volleyball|Above the net|A clean *serve led to a quick *pass, a high *set and a powerful *spike.
candle|A tiny flame|A drop of *wax ran down the side as the *wick caught *fire from a single *match.
farm,farming|Morning chores|We milked a *cow in the *barn before driving a *tractor across the *field.
tornado,twister|A siren sounds|A dark *funnel stretched from the *cloud to the *ground, spinning dust in the *wind.
wallet|Inside my pocket|I tucked a *receipt behind a credit *card and folded the last *bill next to my *license.
opera|A dramatic high note|The *soprano sang a soaring *aria while the *orchestra played below the *stage.
surfing,surf|Catching a break|I paddled my *board past the *foam, caught a *wave and rode it back to *shore.
cards,magician|Sleight of hand|Pick a *card from the *deck, hide it in your *pocket and watch it appear in my *sleeve.
fishing|A quiet morning at the lake|I put *bait on the *hook, cast my *line and waited for a tug on the *rod.
printing,printer|A paper jam|The *roller caught a wrinkled *sheet just as the black *ink ran out of its *cartridge.
bakery|Fresh from the oven|Behind the *counter a *baker glazed a *donut and dusted a *croissant with sugar.
halloween|One spooky evening|In a ghost *costume and a white *mask, I collected *candy beside a glowing *pumpkin.
traffic|Rush hour|When the *light turned green, a *car changed *lanes and blocked the entire *intersection.
rain,storm|A wet walk home|A *drop hit my *umbrella as I stepped over a *puddle in rubber *boots.
piano|Black and white|The *pianist sat on the *bench, pressed the soft *pedal and struck a single *key.
firefighter,firefighting|An emergency call|With a heavy *hose over one shoulder, she climbed the *ladder through thick *smoke to reach the *flames.
yoga|A moment of calm|On my *mat, I held a tree *pose and slowed my *breathing to keep my *balance.
parachute,skydiving|A long way down|After a *jump from the *plane, I pulled the *cord and felt the *canopy open above me.
sandcastle|Building at low tide|My *bucket shaped each sandy *tower while a plastic *shovel carved a *moat around them.
cinema,movies,theater|Friday night out|We grabbed *popcorn, showed our *tickets and found a *seat facing the giant *screen.
washing,dishes,dishwashing|After dinner|A soapy *sponge took the last bit of *grease off the *pan in the kitchen *sink.
camera,photography|Perfect timing|I checked the *focus through the *viewfinder and pressed the *shutter just as the *flash fired.
skiing|A downhill run|At the top of the *lift, I adjusted each *pole and pointed my *skis down the steep *slope.
snail|A slow traveler|A silver *trail led across a *leaf to a tiny *creature tucked inside a spiral *shell.
bank,banking|A safe deposit|The *teller counted my *cash, checked my *account and locked the *vault.
anniversary|Counting the years|The couple returned to the *restaurant where they first met to celebrate a *decade of *marriage with a *toast.
medicine,pharmacy|Doctor’s orders|I took the *prescription to the *pharmacist, who explained the *dose printed on the *bottle.
rugby|Over the line|After winning the *scrum, our *team passed the oval *ball backward and scored a *try.
spider|A backyard trap|A single *thread shook when a *fly landed in the sticky *web between two *branches.
concert,gig|One more song|The *band returned to the *stage for an *encore as the *crowd roared.
pancake,pancakes|Flip it over|Pour the *batter onto a hot *griddle, turn it with a *spatula and drizzle with *syrup.
mail,post|A message from home|I folded the *letter into an *envelope, wrote the *address and added a *stamp.
baseball|Bottom of the ninth|With two strikes against him, the *batter hit the *pitch past third *base for a home *run.
geyser|A sudden eruption|Hot *water shot out of a narrow *vent in a towering *jet of spray and *steam.
pottery,ceramics|A spinning wheel|I shaped the wet *clay into a *vase, applied a blue *glaze and fired it in a *kiln.
violin|An intimate solo|She tucked the *instrument under her *chin and drew the *bow across a single *string.
campfire,bonfire|Toasted treats|A *marshmallow on a long *stick turned golden over the glowing *coals of our outdoor *fire.
classroom,education|Back in class|The *teacher wrote the *lesson on the *board while I opened my *notebook.
suitcase,luggage|A tight squeeze|I sat on the *lid to close the *zipper, attached my name *tag and grabbed the *handle.
battery|Running low|The red *icon showed one *percent, so I plugged in a *charger to restore *power.
painting,art|A splash of color|She mixed blue and yellow on her *palette and used a *brush to paint green *grass on the *canvas.
cricket|At the crease|The *bowler sent the *ball past the *bat and knocked a bail off the *wicket.
hurricane,storm|Tracking landfall|The *eye moved closer to the *coast as strong *winds pushed a dangerous *surge inland.
pine,evergreen|A walk among conifers|A fallen *cone lay on a bed of *needles beside a *tree dripping sticky *sap.
sushi|A perfect roll|The *chef wrapped seasoned *rice and raw *fish in a sheet of dark *seaweed.
pyramid,egypt|Ancient architecture|Each layer of stone *blocks grew smaller above the square *base until four triangular *faces met at a single *point.
race,racing|On the starting grid|The *driver pulled into the *pit for a fresh *tire before the final *lap.
giraffe|Reaching high|With a long *neck and a dark *tongue, the spotted *animal stripped *leaves from the tallest branch.
tightrope,acrobatics|A daring balance|An *acrobat crossed the high *wire with a long *pole above a safety *net.
cooking,kitchen|Dinner in a hurry|I chopped an *onion with a sharp *knife and tossed it into a hot *pan on the *stove.
satellite,space|Far above us|High in *orbit, a solar *panel powers the *antenna that beams a *signal to Earth.
umbrella|Caught in a shower|At the first hint of *rain I pushed the *button on the curved *handle and opened the waterproof *canopy.
rowing,crew|Eight in sync|At the call of the *coxswain, each *rower dipped an *oar and pulled through the *stroke.
guitar|Six strings|Before the show I used a *pick to strum a *chord with two *fingers on the third *fret.
skeleton,bones|From head to toe|The *skull sits above the *spine, the *ribs protect the chest and the *femur supports the thigh.
beach,seaside|A day by the water|I spread a *towel on the *sand and picked up a *shell before the next *wave rolled in.
lock|A stubborn door|The *key turned in the *cylinder but a bent *pin kept the *bolt from sliding back.
turtle|A journey to the sea|Fresh from its *egg, the tiny *hatchling dragged its *shell across the *sand on two front flippers.
restaurant,dining|A table for two|The *waiter brought a *menu, took our *order and later returned with the *bill.
journal,diary|Just for me|Before bed I wrote the *date above a private *entry and tucked the little *book under my *pillow.
fencing|A duel in white|Behind a wire *mask, I raised my *foil to *parry a sudden *lunge.
ice,freezing|Below zero|Inside the *freezer, the *water in each *tray became a solid *cube.
observatory|A clear night|The round *dome slid open so a powerful *telescope could track a distant *planet across the *sky.
drums,percussion|Keeping the beat|One *stick struck the *snare as a foot *pedal drove the beater and a *cymbal rang out.
butterfly,metamorphosis|A remarkable change|A tiny *egg hatched into a *caterpillar that formed a *chrysalis and later emerged with colorful *wings.
hospital|Visiting hours|A *nurse took the *patient down the *hall to a bed in the recovery *ward.
mural|Art on a grand scale|From a tall *scaffold, the *artist painted a huge *scene across the entire brick *wall.
tunnel|Through the mountain|Our *headlights lit the dark *passage until a patch of *daylight appeared at the far *exit.
softball|A game on the diamond|The *pitcher swung her *arm in a full *circle and released the *ball underhand.
cactus|A prickly neighbor|A thick green *stem stores *water beneath a waxy *skin protected by sharp *spines.
toast|Golden brown|A *slice of *bread popped up, ready for *butter and strawberry *jam.
hiking,trekking|Above the tree line|Our muddy *boots followed the winding *trail past a rocky *ridge to the *summit.
stadium,arena|A packed house|From the upper *deck, a sea of *fans watched the giant *scoreboard above the *field.
windmill|Grinding grain|The *wind turned four great *blades, driving a heavy *stone that ground wheat into *flour.
crossword|Across and down|A tricky *clue led me to fill the last white *square in the numbered *grid with the correct *letter.
customs|Anything to declare|An *agent opened my *bag at the *border and checked the value of my *goods.
ear,hearing|A familiar sound|A *wave travels down the *canal and vibrates the *eardrum before a *nerve sends the message onward.
climbing|A vertical challenge|I tightened my *harness, clipped the *rope to a *carabiner and reached for the next *hold.
butter|From the dairy|We poured thick *cream into a wooden *churn and worked the *handle until yellow *lumps formed.
woodpecker|A tapping sound|A bird with a strong *beak drilled a small *hole through the *bark of a dead *tree.
triangle,geometry|Three corners|Draw a straight *line from each *vertex to the next until three *sides enclose a single *shape.
cafe|An afternoon break|The *barista carried a frothy *latte and a flaky *pastry to my outdoor *table.
engine,motor|Under the hood|A tiny *spark ignites the *fuel inside a *cylinder and drives the *piston down.
pool,billiards|Eight in the corner|I rubbed *chalk on the *cue, lined up the striped *ball and sent it toward the corner *pocket.
oasis|A welcome sight|After miles of dry *sand, we found a fresh *spring shaded by a *palm in the middle of the *desert.
snowflake|A six-pointed wonder|A tiny *crystal of *ice fell from a *cloud and melted on my *glove.
musical|Broadway spotlight|Halfway through the *dialogue, the entire *cast burst into *song and performed a *dance.
shade|Out of the sun|We moved our *chairs beneath a leafy *tree to escape the afternoon *heat and stay *cool.
jam,jelly|Preserving summer|We crushed ripe *berries, stirred in *sugar and boiled the *fruit until the mixture set in a glass *jar.
scuba,diving|Below the waves|With an air *tank on my back, I adjusted my *mask, breathed through the *regulator and kicked my *fins.
roundabout|Going in circles|At the yield *sign, the *driver entered a circular *junction and took the third *exit.
crown,royalty|A royal ceremony|The *queen sat on the *throne as a golden *circle set with *jewels was placed on her head.
experiment,science|Testing an idea|To test a *hypothesis, we changed one *variable, recorded each *result and drew a *conclusion.
spring|A sign of warmer days|The last *snow melted, a green *bud opened and a *robin built a new *nest.
snowboarding|Riding sideways|I strapped both *boots onto one *board and carved a wide *turn through fresh *powder.
anchor|Holding steady|The *sailor let out a heavy *chain until the iron *hook caught on the rocky *bottom.
popcorn|A noisy snack|Every *kernel burst into a white *puff as I shook the covered *pot and melted the *butter.
diamond|A precious stone|The *jeweler examined each *facet of the sparkling *gem before setting it in a gold *ring.
frog|A leap from the pond|A *tadpole grew four *legs, lost its *tail and hopped onto a lily *pad.
chalkboard,blackboard|A dusty lesson|White *chalk squeaked against a dark *surface before an *eraser wiped away the math *problem.
travel,flight|A different time zone|My *plane crossed the date *line and landed a *day before the departure date on my *ticket.
monopoly|A booming neighborhood|A single *owner bought every *building on the *block and raised the monthly *rent.
skating|A frozen lake|I tightened my *laces, tested the *ice and glided on a steel *blade into a graceful *spin.
soup,stew|A winter warmer|A *ladle of hot *broth filled my *bowl with tender chunks of *chicken.
parade|Main Street celebration|A marching *band followed a flower-covered *float while the *crowd tossed colorful *confetti.
map,cartography|Finding the way|A tiny *symbol in the *legend showed a campsite, and the *scale measured our *distance to it.
robot,robotics|An automated factory|A *sensor told the mechanical *arm when to close its metal *claw around each new *part.
waffle|A patterned breakfast|We poured *batter into the hot *iron and filled every little *square with maple *syrup.
vampire|A midnight visitor|Count the sharp *fangs, look for a missing *reflection and keep *garlic close until *sunrise.
safari|A wildlife drive|From our open *jeep, we spotted a *lion watching a *zebra cross the grassy *plain.
kiln,ceramics|Turning up the heat|We stacked each glazed *pot on a *shelf inside the brick *oven and slowly raised the *temperature.
compost,composting|From scraps to soil|I buried a banana *peel beneath dry *leaves and let the *worms turn the *pile into rich soil.
tennis|Advantage server|A powerful *serve clipped the *net, but the next *rally ended with a winning *backhand.
fortress,siege|Behind the gates|A stone *wall protected the *city while defenders on the *ramparts watched the approaching *army.
submarine|Hidden depths|The *captain raised the *periscope while a *sonar operator listened for the faint *echo.
wax|A useful coating|The *candle maker used leftover material to seal a *letter, polish a *floor and waterproof a *coat.|A thin layer of this material can seal paper, shine wood or repel water.
jungle,rainforest|A canopy overhead|A *monkey swung from a *vine above a bright *parrot sheltering from the tropical *rain.
darts|At the pub|My first *throw hit the red *target near the center of the *board, just outside the *bullseye.
wool|A warm layer|The *sheep lost its thick *fleece, which we spun into *yarn for a winter *sweater.
hammock|An afternoon nap|I tied each end of the woven *bed to a palm *tree and let the *breeze gently *rock me.
spaceflight|Back to Earth|The *astronaut buckled into the *capsule for *reentry and splashed down in the *ocean.
theater,play,drama|Curtain call|After the final *act, the *cast returned to the *stage and bowed to loud *applause.
lacrosse|A net on a stick|The *attacker cradled the *ball in a mesh *pocket and fired past the *goalie.
bases,infield,diamond|All the way around|I sprinted past *first, rounded *second, tagged *third and slid into *home.|These four bases form the corners of the infield.
shadow|A silent companion|At *noon my dark *outline shrinks beneath my *feet, but by *sunset it stretches far ahead.
penguin|A bird in a tuxedo|With a black *back and a white *belly, it slid across the *ice and used its *flippers to swim.
book,reading|Lost in a story|I bent the *cover back, found my *bookmark and read the last *chapter before turning out the *light.
parasol|A portable patch of shade|The lace *canopy rested on thin *ribs above a carved *handle and blocked the afternoon *sun.
eagle|A sharp-eyed hunter|The bird with a white *head and hooked *beak swooped down and gripped a *fish in its *talons.
kitchen|A busy room|I took milk from the *fridge, set it on the *counter and rinsed a *cup in the *sink.
train,rail|A long journey|Our *conductor checked a paper *ticket before the *locomotive pulled us away from the *station.
blizzard|A winter whiteout|Heavy *snow fell so fast that the *wind buried the *road beneath a towering *drift.
yarn|A tangled mess|The *kitten chased a loose *strand across the *rug until the entire *ball unraveled.
driving,car|Behind the wheel|I checked the *mirror, released the *brake and pressed the *gas as the *light turned green.
croissant|A flaky crescent|Folding *butter between thin *layers of *dough makes this curved French *roll light and crisp.
archaeology|Secrets underground|The team marked a *grid at the dig *site and used a soft *brush to uncover a clay *fragment.
dragon|A legendary guardian|A beast with green *scales spread its *wings and breathed *fire over a mountain of *gold.
treadmill|Running in place|I increased the *speed and the *incline, but the moving *belt kept me in the same *spot.
cloud|A shape in the sky|Billions of tiny *drops of *water drift together in the *air until the *rain begins.
fountain|In the town square|A hidden *pump sent a *jet of *water high above the stone *basin.
swimming|The final length|At the end of my *lane, I made a flip *turn, pushed off the *wall and resumed my freestyle *stroke.
beehive,hive|A buzzing household|The *queen laid an *egg while a *worker built a six-sided *cell.
accordion|Street music|As the *musician squeezed the *bellows, air flowed past a *reed and a single *note rang out.
tractor|Out in the fields|The *farmer started the *engine and used two huge rear *tires to pull the heavy *plow.
scissors|A clean cut|With my *thumb through one *loop, I squeezed the two sharp *blades together to trim the *paper.
yacht,sailing|Wind at our backs|The *crew hoisted the *sail up the *mast and steered with the *rudder.
dolphin|An acrobatic mammal|A curved *fin broke the *surface as a playful *pod leaped beside our *boat.
skateboard,skateboarding|At the halfpipe|One *foot popped the *tail, lifting the wooden *deck and all four *wheels off the ramp.
prism|Splitting a beam|When white *light entered the triangular *glass, a bright *spectrum appeared on the opposite *wall.
band|On the road|The *singer shared a tour *bus with the *drummer and the lead *guitarist.
sewing|A quick repair|I threaded the *needle, tied a *knot and stitched the loose *button back onto my *coat.
donut,doughnut|A ring of dough|Before the round *pastry cooled, we dipped it in chocolate *glaze and scattered *sprinkles around the center *hole.
drought|A thirsty landscape|Months without *rain left deep *cracks in the *soil and dried up the village *well.
gravity|What goes up|A dropped *apple falls to the *ground, and the same invisible *force keeps the moon in *orbit.
identity,identification|Proof at the counter|She compared my *face with the *photo on my *license and checked my full *name.
crayon|A colorful box|My little *brother peeled off the paper *wrapper and used the blunt *wax tip to color a *picture.
chocolate|From bean to bar|Roasted *cocoa is blended with *sugar and *milk before being poured into a rectangular *mold.
station|Waiting to depart|Our *platform number appeared on the *board just as the *train pulled up beside the *clock.
tent|Home for the night|We slid a flexible *pole through the *fabric, drove a *stake into the ground and zipped the *flap shut.
nest|A cozy cradle|A *robin gathered dry *grass and tiny *twigs to make a soft bed for her *eggs.
goal|Between the posts|The *keeper lunged, but the *ball crossed the *line and hit the back of the *net.
ocean,sea|The deep blue|A huge *whale swam through salt *water far from the *shore, its back breaking the *surface.
volcano|A mountain awakens|Hot *lava flowed from the *crater while a dark *cloud of *ash rose overhead.
microphone|Check one, two|The *singer tilted the *stand, checked the *cable and spoke into the metal *grille.
voting,election,vote|Making a choice|Inside a private *booth I marked my *ballot beside a *candidate and dropped it into a sealed *box.
basketball|At the buzzer|The *guard caught the *pass and sank a three-point *shot through the *hoop.
checkers|Jump to the other side|A black *piece jumped a red one on the square *board and reached the last *row to become a *king.
telephone,phone|A familiar voice|I dialed the wrong *number and heard a *stranger answer my *call after one *ring.
glacier|A river that barely moves|A thick *mass of *ice moves slowly downhill, carving a wide *valley through solid *rock.
suit,formalwear|Dressed for an interview|A silk *tie matched the dark *jacket, pressed *trousers and polished *shoes.
dominoes,domino|A chain reaction|A light *push toppled the first *tile and sent the entire *row falling in *order.
potion|A witch’s recipe|Add one *drop of *venom to the bubbling *cauldron and stir with a wooden *spoon.
carpentry,woodworking|At the workbench|The *carpenter cut a *plank with a *saw and smoothed the edge with a *plane.
horoscope,astrology|Written in the stars|My *birth date determines my zodiac *sign, which I look up for a daily *prediction about *love.
binoculars|Faraway details|I lifted the twin *lenses to my *eyes and turned the center *wheel to watch a distant *bird.
fog,mist|A road disappears|A thick gray *blanket of tiny *droplets reduced *visibility to a few *feet.
knight|Ready for a joust|He lowered his *visor, raised a wooden *lance and rode his armored *horse toward an opponent carrying a *shield.
pizza|Delivery night|I opened the square *box and pulled a triangular *slice of melted *cheese from the thick *crust.
postcard|Wish you were here|A vacation *photo covered the front, leaving room for a short *message, an *address and a *stamp on the back.
astronaut|A walk outside the station|With a gold *visor on my *helmet and an oxygen *tank on my back, I floated outside the *spacecraft.
avalanche|Trouble on the mountain|A slab of *snow broke loose on the steep *slope and buried a *trail beneath tons of *debris.
magnet,magnetism|Opposites attract|The north *pole drew a small *iron clip across the *table without any physical *contact.
wrestling|Down for the count|The *referee watched both *shoulders touch the *mat and called a *pin.
bagel|A New York breakfast|A chewy *ring of boiled *dough tastes great with cream *cheese and smoked *salmon.
koala|An Australian nap|The furry *animal clung to a *branch, nibbled eucalyptus *leaves and went back to *sleep.
receipt|Proof of purchase|The *cashier handed me a narrow *strip of paper listing each *item and the final *total.
podcast|A commute companion|I downloaded the latest *episode and listened to the *host interview a special *guest through my *headphones.
sculpture,statue|A figure in stone|The *artist tapped a *chisel with a *hammer until a face emerged from the block of *marble.
canoe|Upstream|We knelt inside the open *boat, placed our *gear between us and used a single-bladed *paddle to cross the *lake.
glasses,eyeglasses|A sharper view|My new *frames sit on the bridge of my *nose, with a corrective *lens in front of each *eye.
banjo|Picking a tune|The player plucked five *strings stretched over a round *body with a tight *skin like a *drum.
waterfall|A curtain of spray|The *river spilled over a high *cliff into a deep *pool, filling the air with *mist.
biscuit|Fresh from the South|I split the warm *roll in half and covered its flaky *layers with sausage *gravy and black *pepper.
window|A view outside|I pulled back the *curtain, opened the *latch and slid the glass *pane up above the *sill.
globe|A world in miniature|I spun the painted *sphere on its tilted *axis and traced the *equator around the entire *planet.
dictionary|Looking it up|Beside each *word I found its *pronunciation, a short *definition and an example *sentence.
arch,architecture|A curved entrance|The wedge-shaped *keystone holds the curved *stones in place between two tall *pillars above the *doorway.
rhythm|Clap along|Tap a steady *beat with your *foot and repeat the same *pattern of long and short *sounds.
strawberry|Red and ripe|A green *cap sits on this red *fruit with tiny *seeds dotting the outside of its *skin.
magazine|At the newsstand|The latest *issue featured a glossy *cover, a fashion *spread and a long *interview.
toothbrush|Twice a day|I squeezed mint *paste onto the soft *bristles and scrubbed my *teeth just above the *gums.
igloo|Shelter in the Arctic|Curved *blocks of packed *snow form a low *dome with a narrow *entrance.
mitt,glove|Behind home plate|Soft *leather and thick *padding protect the *catcher each time a fast *pitch arrives.
ferry|A short crossing|We drove our *car onto the open *deck and watched the *boat carry us across the *bay.
mushroom,fungus|On the woodland floor|Under a broad *cap, delicate *gills release tiny *spores beside a slender *stalk.
steam|The kettle whistles|As *water begins to *boil, hot *vapor escapes through the narrow *spout.
unicycle|A balancing act|A rider sits on a high *seat and turns two *pedals attached to the single *wheel beneath the *frame.
quilt,quilting|A patchwork gift|We stitched colorful *squares of leftover *fabric around a soft inner *layer to make a warm *blanket.
ambulance|A fast response|A *paramedic lifted the *stretcher inside and switched on the *siren for the ride to the *hospital.
kayak,kayaking|Through the rapids|Sitting low in the *cockpit, I dipped one *blade of my double-ended *paddle into the rushing *river.
perfume,fragrance|A hint of roses|One quick *spray from the glass *bottle left a floral *scent on my *wrist.
pencil|Correcting a mistake|I sharpened the wooden *shaft to expose the dark *graphite and used the pink *eraser to remove a stray *mark.
keyboard,typing|Touch and type|My left *finger held the shift *key while my right *thumb hovered over the *spacebar.
eyes,vision,sight|Adapting to darkness|The *pupil grew larger to let more *light through the *lens and onto the *retina.
cheese|A dairy transformation|The maker separated the solid *curds from the liquid *whey and pressed them into a round *wheel with a firm *rind.
meteor|A fleeting visitor|A tiny *rock entered our *atmosphere and burned in a bright *streak across the *sky.
metronome|A practice companion|A swinging *arm clicks back and forth to keep a *musician at a steady *tempo while learning a new *piece.
club,clubs|Choosing an iron|The *caddie handed me a *driver for the first shot, then a *wedge and finally a *putter.
sandbox|A playground project|A wooden *frame keeps the *sand together while children dig with a *shovel and fill a *bucket.
home|A new address|After the *move, I unpacked the last *box, hung a family *photo and put the *key by the door.
baking|A sweet science|Measure the *flour, whisk in an *egg and pour the *batter into a tin before it goes into the *oven.
thunder|The sky speaks|A bright *flash came first, then a deep *rumble of *sound shook every *window.
delivery|A knock at the door|The *courier scanned the *barcode on my *package and asked for a *signature.
earthquake|A sudden jolt|A sudden *slip along a *fault sent seismic *waves through the *ground.
insect|Six tiny feet|The hard outer *shell covers a *head, a middle section called the *thorax and an *abdomen.
skyscraper|High above downtown|A tall *building with a steel *frame and glass *walls rose a hundred *stories above the street.
pearl|A treasure inside|The *oyster coated a tiny *object with smooth *layers until a lustrous *gem formed.
badminton|A feathered projectile|The *player swung a light *racket and sent the *shuttlecock sailing over the *net.
taxi,cab|Hail a ride|I waved to the *driver, watched the *meter climb and paid the *fare at my *destination.
comedy|A room full of laughs|The *comedian told a *joke and paused after the *punchline while the *audience laughed.
weather|A change in the air|The *forecast called for heavy *rain, strong *winds and a sharp drop in *temperature.
pollination|From bloom to bloom|As a *bee gathered *nectar, yellow *pollen brushed off onto another *flower.
pendulum|Back and forth|A heavy *weight on a long *string swings through an *arc, returning to its starting *point.
soap|A slippery bar|Rub it between wet *hands to create a foamy *lather that lifts *dirt before you *rinse.
needle|A tiny opening|I pushed the *thread through its little *eye and guided the sharp *point through the *cloth.
chameleon|A colorful reptile|Its swiveling *eyes tracked a *fly before the lizard shot out its long *tongue and changed *color.
burger,hamburger|Straight off the grill|Place the beef *patty on the toasted *bun and add a *pickle and a squirt of *ketchup.
soccer,football|A tense penalty|The *striker placed the *ball on the penalty *spot and fired past the *goalkeeper.
broom,sweeping|Cleaning up|I gripped the long *handle and pushed the stiff *bristles across the *floor toward the *dustpan.
toad|A bumpy amphibian|Under a flowerpot, a squat *creature with rough *skin and short *legs waited for an *insect.
whistle|A sharp signal|The *referee raised it to his *lips and blew a shrill *note to stop the *game.
planetarium|An indoor night sky|A *projector filled the curved *ceiling with bright *stars while the guide traced a *constellation.
choir,chorus|Many voices as one|The *soprano carried the *melody while the *alto and *tenor sang in harmony.
viaduct|High above the hillsides|A long row of stone *arches carries the *railway across a deep *valley between two steep *hills.
monsoon|A seasonal reversal|Each *summer, changing *winds carry moist *air inland and bring months of heavy *rain.
auction|Going once|I raised my *paddle to make a higher *bid before the *auctioneer brought down the *hammer.
balloon|Lighter than air|We filled a rubber *sphere with *helium and tied a *ribbon around its *neck.
hourglass|Time runs out|Tiny *grains of *sand trickle through a narrow *neck into the lower glass *bulb.
games,gaming|Family night|We unfolded the square *board, rolled the *dice and moved each colored *piece along a winding *path.
radar|Blips on a screen|A rotating *antenna sends out a radio *pulse and uses the returning *echo to locate an *aircraft.
zipper|Two rows meet|Pull the metal *tab and the *slider will join the two rows of tiny *teeth on your *jacket.
net|A big catch|The boat dragged a wide *mesh through the *water, trapping a shoal of silver *fish behind the weighted *rope.
organ|Music in a cathedral|The *player pressed a *key and air rushed through a tall *pipe above the *keyboard.
fridge,refrigerator|Keeping things cool|I closed the *door after putting fresh *milk on the top *shelf and lettuce in the bottom *drawer.
mountain|Thin air|The climb from the *base to the snowy *peak followed a narrow *ridge above a steep *cliff.
exam,test|A timed challenge|I read the first *question, filled in an *answer and checked the *clock before turning the *page.
smoke|An early warning|A wisp rose from the burned *toast and set off the *alarm on the *ceiling above the *stove.
notebook|A place for ideas|A spiral *wire holds the lined *pages together beneath a cardboard *cover with my *name on it.
sound|Good vibrations|A plucked *string makes the *air vibrate, sending a *wave to your *ear.
mirror,reflection|A familiar face|I lifted my left *hand and the *image in the shiny *glass appeared to lift its *right.
camp|A night under the stars|We chose a level *site, unpacked the *tent and gathered dry *wood before *dark.
river|Always downstream|From its mountain *source, the winding *stream passes between two *banks and enters the sea at its *mouth.
jewelry,jewellery|Inside a velvet box|A silver *ring lay beside a gold *chain, a pearl *necklace and a matching *bracelet.
buffet|Help yourself|I picked up a *plate, joined the *line and used the serving *spoon to scoop rice from a hot *tray.
orbit|Round and round|A small *moon circles a *planet along a curved *path held in place by *gravity.
escalator|Moving steps|I held the rubber *handrail and rode the metal *stairs up to the next *floor of the *mall.
treasure|Hidden for centuries|A faded *map led the crew to a buried *chest full of silver *coins and precious *stones.
novel|A long work of fiction|The opening *chapter introduces the main *character, but a sudden *twist completely changes the *plot.
purse,handbag|Over one shoulder|She adjusted the long *strap and slipped her *wallet and *keys into the small inner *pocket.
spice,spices|On the kitchen rack|One jar holds ground *cinnamon, another has whole *cloves, and two more contain *pepper and *nutmeg.
referee|A close call|The official blew a *whistle, stopped the *match and showed a yellow *card for the *foul.
ironing|Smooth it out|Spread the wrinkled *shirt on the padded *board and press the hot *iron over each *crease.
pen|A handwritten note|A small *reservoir feeds blue *ink to the split metal *nib as I sign my *name.
sword|Ready for battle|The warrior gripped the *hilt, drew the long *blade from its *sheath and raised a *shield.
cocoa|A winter drink|Stir the dark *powder into hot *milk and float a *marshmallow on top of the steaming *mug.
backpack|Carry it yourself|I tightened each shoulder *strap and tucked my *bottle into a side *pocket before lifting the heavy *pack.
movie,film|Lights and action|The *director called for another *take when the *actor looked straight into the *camera.
earth,planet|Our home in space|About seventy percent of the *surface is covered by *water, and one *moon circles our blue *world.
fingerprint|Unique evidence|The *detective dusted the *glass with black *powder to reveal a pattern of tiny *ridges.
clown|A funny face|With a red *nose, white *makeup and oversized *shoes, the performer made the children *laugh.
art,drawing|A quick sketch|I used a charcoal *pencil to trace the *outline, then added *shading to give the face *depth.
sourdough|A tangy loaf|Feed the living *starter with *flour and *water before mixing it into the *dough.
atlas|The world in a book|Each *page shows a different *map, with an *index at the back to help locate any *city.
stoplight|Three colors|The *driver slowed at *yellow, stopped at *red and waited for *green.
watch|Checking the time|I fastened the leather *strap around my *wrist and checked the tiny *hands beneath the glass *face.
raincoat|Staying dry|I pulled the waterproof *hood over my *head and zipped my yellow *jacket against the pouring *rain.
fireworks|A night celebration|A bright *rocket rose into the night *sky and burst into a shower of colored *sparks with a loud *bang.
vacuum|Cleaning the carpet|The electric *motor creates *suction that pulls *dust through a long flexible *hose.
lemonade|A summer stand|We squeezed fresh *lemons, stirred in *sugar and sold each cold *glass for a *quarter.
moon|Changing phases|A slim *crescent grew to a bright full *disk, lighting the *sky above the sleeping *town.
diving|A perfect ten|The athlete bounced off a spring *board, performed a *twist and entered the *water with barely a *splash.
harvest|Ripe for picking|By late *summer, the *farmer was ready to gather the golden *wheat and store the *grain.
ladder|A step above|I leaned two long *rails against the *wall and climbed one *rung at a time to the *roof.
spelling|A contest on stage|At the school *bee, I asked for the *word in a *sentence before saying the first *letter.
package|Fragile contents|We wrapped the glass *vase in soft *paper, sealed the cardboard *box with *tape and sent it away.
paddling|A quiet crossing|With one *hand on the grip and the other on the *shaft, I pulled the *blade through the *water.
heart|A steady pulse|Every *beat pumps *blood through a *valve and out into an *artery.
measuring,measurement|How long is it|I lined the *ruler up with the *edge and read the *length to the nearest *inch.
water,cycle|From sea to sky|The *sun warms the *ocean, vapor forms a *cloud, and *rain falls back to the ground.
`.trim().split("\n").map(row => {
    const [links, topic, text, why] = row.split("|");
    const [connection, ...aliases] = links.split(",");
    const sentence = text.replace(/\*([a-z]+)/g, "{$1}");
    return {connection,aliases,topic,sentence,why,difficulty:"medium"};
});

// Reserve the same four words even when a generated prompt changes their order.
const dailyWordSets = new Set(dailyCalendar.map(p =>
    Array.from(p.sentence.matchAll(/\{([a-z]+)\}/g),m=>m[1]).sort().join("|")));
for (const scene of scenes) {
    for (const variant of scene.variants) dailyWordSets.add([...variant].sort().join("|"));
}
for (const template of DAILY_TEMPLATES) {
    let sets=[[]];
    for (const choices of template.choices) sets=sets.flatMap(set=>choices.map(word=>[...set,word]));
    for (const set of sets) dailyWordSets.add(set.sort().join("|"));
}

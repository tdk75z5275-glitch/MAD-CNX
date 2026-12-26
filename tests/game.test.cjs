const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync('index.html','utf8');
const date='2026-12-26';
const dailyKey='madConexDailyState';
const fresh=()=>new Map([['madCnxPreferences',JSON.stringify({motion:true,seenPractice:true})]]);

async function open(t,route='?mode=daily',store=fresh()){
  let reloads=0;
  const virtualConsole=new VirtualConsole();
  virtualConsole.on('jsdomError',error=>{
    if(error.message.startsWith('Not implemented: navigation')) reloads++;
    else throw error;
  });
  const dom=new JSDOM(html,{virtualConsole,url:'https://example.test/'+route,runScripts:'outside-only',pretendToBeVisual:true});
  t.after(()=>dom.window.close());
  const w=dom.window;
  await new Promise(resolve=>w.addEventListener('load',resolve,{once:true}));
  let now=Date.parse(date+'T12:00:00Z');
  w.Date=class extends Date{
    constructor(...args){super(...(args.length?args:[now]))}
    static now(){return now}
  };
  Object.assign(w,{matchMedia:()=>({matches:false}),TextDecoder,TextEncoder,scrollTo(){},scrollBy(){}});
  Object.defineProperty(w,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  w.HTMLDialogElement.prototype.close=function(){this.open=false};
  w.fetch=async url=>url==='words.txt'?{ok:true,text:async()=>'river\nright\nwrong\ncat\nact'}:
    {ok:true,json:async()=>[{topic:'In the backyard',sentence:'A {cat} met a {dog} near a {rat} and a {bird}.',connection:'animals',difficulty:'easy'}]};
  const run=source=>vm.runInContext(source,dom.getInternalVMContext());
  for(const script of w.document.scripts)run(fs.readFileSync(script.getAttribute('src'),'utf8'));
  await w.onload();
  const id=k=>w.document.getElementById(k);
  const read=k=>JSON.parse(store.get(k));
  const state=()=>read(run('STATE_KEY'));
  const enter=(i,text)=>w.document.querySelectorAll('.wordGroup')[i].querySelectorAll('input').forEach((box,j)=>{
    if(!box.disabled){box.value=text[j];box.dispatchEvent(new w.Event('input'))}
  });
  const answers=async()=>{run('puzzles[currentPuzzle].answers').forEach((a,i)=>enter(i,a));await w.checkAnswers()};
  const submit=(guess=run('puzzles[currentPuzzle].connection'))=>{id('connectionGuess').value=guess;w.checkConnection()};
  return {w,id,run,state,enter,answers,submit,read,reloads:()=>reloads,advance:ms=>{now+=ms}};
}

test('entry points agree and all built-in puzzles avoid answer leaks',()=>{
  assert.equal(fs.readFileSync('mad.html','utf8'),html);
  const context=vm.createContext({});
  vm.runInContext(fs.readFileSync('daily.js','utf8'),context);
  const puzzles=vm.runInContext('dailyCalendar',context);
  assert.equal(puzzles.length,365);
  assert.equal(new Set(puzzles.map(p=>p.connection)).size,365);
  const check=p=>{
    const answers=[...p.sentence.matchAll(/{([a-z]+)}/gi)].map(m=>m[1]);
    assert.equal(answers.length,4);
    assert.equal(new Set(answers).size,4);
    const visible=[...answers,...p.topic.toLowerCase().match(/[a-z]+/g)];
    for(const name of [p.connection,...p.aliases])assert(!visible.includes(name),p.topic+' '+name);
  };
  puzzles.forEach(check);
  for(let i=0;i<3888;i++){
    const p=context.scheduledPuzzle(i);check(p);check(context.sparePuzzle(p));
  }
});

test('old tabs cannot change a completed game or score it twice',async t=>{
  const store=fresh();
  const a=await open(t,undefined,store),b=await open(t,undefined,store);
  await a.answers();a.submit();
  const before=store.get(dailyKey);
  b.enter(0,'deer');await b.w.checkAnswers();
  assert.equal(store.get(dailyKey),before);
  assert.equal(b.id('newerGame').hidden,false);
  assert.equal(b.read('madProgress').wins,1);
  const c=await open(t,undefined,store);
  assert.equal(c.state().puzzleSolved,true);
  assert.equal(c.id('finish').hidden,false);
});

test('only new guesses cost mistakes, even after retyping and reloading',async t=>{
  const store=fresh();
  const a=await open(t,undefined,store);
  assert(!a.id('resetBtn')&&!a.id('hintBtn')&&!a.id('connHintBtn'));
  a.enter(3,'river');await a.w.checkAnswers();
  const b=await open(t,undefined,store);
  b.enter(3,'river');b.enter(0,'deer');await b.w.checkAnswers();
  assert.equal(b.state().mistakes,1);
  assert.deepEqual(b.state().wordGuesses,[['deer'],[],[],['river']]);
  b.enter(3,'right');await b.w.checkAnswers();
  b.enter(3,'river');await b.w.checkAnswers();
  assert.equal(b.state().mistakes,2);
  await b.answers();b.submit('wrong');b.submit(' WRONG ');
  assert.equal(b.state().mistakes,3);
  const c=await open(t,undefined,store);c.submit('wrong');assert.equal(c.state().mistakes,3);
  c.submit();assert.equal(c.state().totalSolved,1);
});

test('daily streak is consecutive UTC wins everywhere, with a gap or connection miss',async t=>{
  for(const gap of [1,3]){
    const store=fresh();
    const previous=new Date(Date.parse(date)-gap*86400000).toISOString().slice(0,10);
    store.set('madProgress',JSON.stringify({days:{[previous]:true},events:[],xp:25,best:{},badges:[]}));
    store.set(dailyKey,JSON.stringify({day:previous,puzzles:[{sentence:'old'}],streak:5,totalSolved:5,bestStreak:5}));
    const a=await open(t,undefined,store);
    await a.answers();a.submit('wrong');a.submit();
    const expected=gap===1?2:1;
    assert.equal(a.state().streak,expected);
    assert.equal(a.id('progressBody').querySelector('.records strong').textContent,String(expected));
    assert.equal(a.state().bestStreak,5);
  }
});

test('a loss ends the daily streak and opening another day starts fresh',async t=>{
  const store=fresh();
  store.set('madProgress',JSON.stringify({days:{'2026-12-25':true},events:[],xp:25,best:{},badges:[]}));
  const a=await open(t,undefined,store);
  await a.answers();for(let i=0;i<8;i++)a.submit('wrong'+i);
  assert.equal(a.state().lost,true);assert.equal(a.run('Play.dailyStreak()'),0);
  assert.equal(a.run('Play.rollover()'),false);
  a.advance(43200000);
  a.w.dispatchEvent(new a.w.Event('focus'));
  assert.equal(a.reloads(),1);
  assert.equal(a.run('Play.rollover()'),true);
  assert.equal(a.run('activeSave()'),false);
});

test('Infinite reset restores the budget but cannot manufacture a flawless solve',async t=>{
  const store=fresh(),a=await open(t,'?mode=infinite',store);
  a.enter(0,'act');await a.w.checkAnswers();assert.equal(a.state().mistakes,1);
  a.w.resetPuzzle();
  const b=await open(t,'?mode=infinite',store);
  assert.equal(b.state().mistakes,0);
  assert.equal(b.state().round.priorMistakes,1);
  await b.answers();b.submit();
  assert.equal(b.state().totalSolved,1);
  assert.equal(b.id('resultTag').textContent,'Solved');
  assert(!b.read('madProgress').badges.includes('Flawless'));
  assert.equal(b.state().round.ended.xp,23);
});

test('Infinite hint remains assisted after reset and reload',async t=>{
  const store=fresh(),a=await open(t,'?mode=infinite',store);
  a.w.useHint();a.w.resetPuzzle();
  const b=await open(t,'?mode=infinite',store);await b.answers();b.submit();
  assert.equal(b.state().totalSolved,0);
  assert.equal(b.state().round.ended.assisted,true);
});

test('shared puzzles accept the same safe aliases as the source',async t=>{
  const a=await open(t);
  const link=a.run("Play.link(scenePuzzle(scenes.find(s=>s.connection==='sailing'),0))");
  const b=await open(t,link);
  assert.equal(b.run('Play.mode'),'match');
  assert.equal(b.w.connectionsMatch('boating','sailing'),true);
  assert.equal(b.w.connectionsMatch('boat','sailing'),false);
  await b.answers();b.submit('boating');assert.equal(b.state().puzzleSolved,true);
});

test('delayed word checks never overwrite progress from another tab',async t=>{
  const store=fresh(),a=await open(t,undefined,store),b=await open(t,undefined,store);
  let finish;
  a.w.isRealWord=()=>new Promise(resolve=>{finish=resolve});
  a.enter(3,'river');
  const pending=a.w.checkAnswers();
  // Open a new tab with that partial guess, then finish the puzzle there.
  const newer=await open(t,undefined,store);
  await newer.answers();newer.submit();
  const before=store.get(dailyKey);
  finish(true);await pending;
  assert.equal(store.get(dailyKey),before);
  assert.equal(b.state().mistakes,0);
  assert.equal(b.state().puzzleSolved,true);
});

test('archive result shares the puzzle date and a spoiler-free archive URL',async t=>{
  const a=await open(t,'?mode=archive&date=2026-12-25');
  await a.answers();a.submit();
  let text;
  a.w.navigator.share=async data=>{text=data.text};
  a.id('shareScore').click();
  assert.match(text,/Archive · 2026-12-25/);
  assert.match(text,/\?mode=archive&date=2026-12-25$/);
  assert(!text.includes('#'));
});

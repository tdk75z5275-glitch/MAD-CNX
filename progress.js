"use strict";
(() => {
 const el=id=>document.getElementById(id);
 const mode=Play.mode;
 const dateAt=n=>new Date(Date.parse(Play.today)-86400000*n).toISOString().slice(0,10);
 const set=(id,text)=>el(id).textContent=text;
 const clock=seconds=>Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
 const hintSummary=r=>mode==="daily"&&!r.hints?"":" · "+r.hints+" hint"+(r.hints===1?"":"s");
 const xpLabel=d=>"Level "+(1+Math.floor(d.xp/100))+" · "+d.xp+" XP";
 const streakLength=d=>{
   const start=Object.hasOwn(d.days, Play.today)?0:1;
   let n=0;
   while(d.days[dateAt(start+n)]) n++;
   return n;
 };
 Play.dailyStreak=()=>streakLength(Play.data());
 // Dates, the Daily puzzle and the leaderboard all use UTC. Check again
 // when a suspended phone resumes, before any old game can be written.
 const midnight = Date.parse(Play.today) + 86400000;
 let rolling = false;
 Play.rollover=()=>{
   if(mode!=="daily" || Date.now()<midnight) return false;
   if(!rolling){rolling=true;location.reload();}
   return true;
 };
 function dailyClock(){
   if(Play.rollover())return;
   const minutes=Math.ceil((midnight-Date.now())/60000);
   set("dailyClock","Next in "+Math.floor(minutes/60)+"h "+minutes%60+"m");
 }
 if(mode==="daily"){
   el("dailyClock").hidden=false;
   dailyClock();
   setInterval(dailyClock,30000);
   setTimeout(Play.rollover,Math.max(0,midnight-Date.now()+50));
   window.addEventListener("pageshow",dailyClock);
   window.addEventListener("focus",dailyClock);
   document.addEventListener("visibilitychange",dailyClock);
 }
 const badgeRules=[
   ["First link",d=>d.wins>=1,"Solve one puzzle"],
   ["Flawless",(_,r)=>r.won&&!r.mistakes&&!r.priorMistakes&&!r.hints,"No mistakes or hints"],
   ["Quick thinker",(_,r)=>r.won&&r.seconds<60&&!r.hints,"Under a minute without hints"],
   ["Hat trick",d=>streakLength(d)>=3,"Three daily wins in a row"],
   ["In the dark",(_,r)=>r.mode==="blind"&&r.won,"Solve a Blind puzzle"],
   ["Survivor",d=>d.best.survival>=5,"Five in Survival"],
   ["Weekly sweep",(_,r)=>r.mode==="weekly"&&r.solved===5,"Win all five weekly puzzles"],
   ["Century",d=>d.wins>=100,"Solve 100 puzzles"]
 ];
 let audio,interval;
 function enableSound() {
   if(!el("sounds").checked || !window.AudioContext) return;
   try { audio ||= new AudioContext(); if(audio.state==="suspended")audio.resume().catch(()=>{}); } catch {}
 }
 document.addEventListener("pointerdown",enableSound,{passive:true});
 document.addEventListener("keydown",enableSound);
 function effect(pitch) {
   if(el("buzz").checked) navigator.vibrate?.(28);
   if(!audio||!el("sounds").checked)return;
   const tone=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime;
   tone.frequency.setValueAtTime(pitch,t);
   tone.frequency.exponentialRampToValueAtTime(pitch*1.3,t+.09);
   gain.gain.setValueAtTime(.04,t);
   gain.gain.exponentialRampToValueAtTime(.0001,t+.14);
   tone.connect(gain).connect(audio.destination);tone.start(t);tone.stop(t+.15);
 }
 Play.celebrate=group=>{
   group.classList.add("celebrate");
   setTimeout(()=>group.classList.remove("celebrate"),500);
   effect(440);
 };
 Play.timeUp=()=>{
   const r=Play.round;
   if(mode!=="speed"||!r?.deadline||r.deadline>Date.now())return false;
   if(!r.ended)Play.expire();
   return true;
 };
 function runBar(){
   const r=Play.round;
   const labels={
     weekly:"Puzzle "+(currentPuzzle+1)+" of 5 · "+totalSolved+" solved",
     survival:"Survival · "+totalSolved+" solved · Mistakes carry over",
     speed:"Speed · "+clock(Math.max(0,Math.ceil((r.deadline-Date.now())/1000)))+" left · "+totalSolved+" solved",
     match:"Head-to-head · Fewest mistakes wins"
   };
   el("runBar").hidden=!labels[mode];
   if(labels[mode])set("runBar",labels[mode]);
   if(Play.timeUp()) {
     clearInterval(interval);
     if(r.ended) {
       set("continueGame","New run");
       set("runBar","Time’s up · "+totalSolved+" solved");
     }
   }
 }
 Play.assisted=()=>mode==="infinite" && Play.round?.hints>0;
 Play.start=(saved,advance=false)=>{
   clearInterval(interval);
   const now=Date.now();
   Play.round=saved || {start:now,hints:advance?0:hintsUsedCurrent+connHintsUsed,misses:[0,0,0,0],
     deadline:mode==="speed"?(advance?Play.round.deadline:now+180000):null};
   if (!advance) Play.round.hints=Math.max(Number(Play.round.hints)||0,hintsUsedCurrent+connHintsUsed);
   if (advance) updateHintTracker();
   el("finish").hidden=true;el("keyboard").hidden=false;el("puzzleControls").hidden=false;
   if(advance) {
     runBar();
     if(mode==="speed")interval=setInterval(runBar,500);
     focusTile(document.querySelector(".letterBox:enabled"));
   }
 };
 Play.ready=(resumed=false)=>{
   runBar();
   if(mode==="speed"&&!Play.timeUp())interval=setInterval(runBar,500);
   if(Play.invalid)set("statusMessage","This puzzle link is invalid. You can play today’s puzzle here.");
   if(["category","speed","blind","survival"].includes(mode)){
     Play.write("madResume",location.search);refreshResume();
   }
   if(!resumed&&!Play.round.ended)saveGameState();
   if(Play.shared && !Play.round.ended) {
     const by=el("runBar");
     by.hidden=false;
     by.textContent=(mode==="match"?"Head-to-head":"Created puzzle")+" · Player-created link";
   }
 };
 function award(r) {
   const d=Play.data();
   if(mode==="daily" && Object.hasOwn(d.days,Play.today))return;
   if(mode==="daily"){
     d.days[Play.today]=r.won;
     streak=streakLength(d);
     bestStreak=Math.max(bestStreak,streak);
     updateStats();
   }
   if(mode==="survival"||mode==="speed")d.best[mode]=Math.max(d.best[mode]||0,r.solved);
   if(r.won) {
     if (!r.assisted) d.wins=(d.wins||0)+1;
     r.xp=mode==="custom"||mode==="archive"||mode==="match"?0:Math.max(5,25-(r.mistakes+r.priorMistakes)*2-r.hints*3);
     d.xp+=r.xp;
     if(!r.hints && r.xp) d.best.time=Math.min(r.seconds,d.best.time||Infinity);
   }
   r.badges=[];
   for(const [name,test] of badgeRules)if(!d.badges.includes(name)&&test(d,r)){
     d.badges.push(name);r.badges.push(name);
   }
   d.events=[...d.events,r].slice(-100);
   Play.write("madProgress",d);
   set("xpLabel",xpLabel(d));profile();
 }
 function replayable(r){
   if(mode==="weekly")return currentPuzzle<4;
   if(mode==="survival")return r.won;
   if(mode==="speed")return !Play.timeUp();
   return ["category","blind","infinite"].includes(mode);
 }
 Play.finish=(won,mistakes,restoring=false)=>{
   if(!activeSave())return;
   const round=Play.round,p=puzzles[currentPuzzle];
   const first=!round.ended;
   if(first) {
     const expired = mode==="speed"&&round.deadline<=Date.now();
     round.ended={mode,day:mode==="archive"?Play.date:Play.today,priorMistakes:round.priorMistakes||0,won,assisted:Play.assisted(),expired,mistakes,solved:totalSolved,hints:round.hints,
       seconds:Math.max(1,Math.round((Date.now()-round.start)/1000)),misses:[...round.misses],xp:0};
     if(!restoring) { award(round.ended);effect(won?735:165); }
     saveGameState();
   }
   const r=round.ended;
   el("finish").hidden=false;
   for(const box of document.querySelectorAll(".letterBox"))box.readOnly=true;
   el("keyboard").hidden=true;
   el("puzzleControls").hidden=true;
   el("connectionBox").style.display="none";
   set("statusMessage","");
   set("resultTag",r.won&&r.assisted?"Assisted · No solve or streak credit":r.expired?"Time’s up":won?(r.mistakes||r.priorMistakes||r.hints?"Solved":"Perfect solve"):"Out of mistakes");
   set("reward",[r.xp?"+"+r.xp+" XP":"",...(r.badges||[])].filter(Boolean).join(" · "));
   set("resultTitle","The connection was "+p.connection.toUpperCase());
   set("explain",p.sentence.replace(/[{}]/g,"")+(typeof p.why==="string"?" "+p.why:""));
   set("recap",clock(r.seconds)+" · "+r.mistakes+" / 8 mistakes"+(r.priorMistakes?" · "+r.priorMistakes+" before reset":"")+hintSummary(r));
   const peak=Math.max(...r.misses);
   set("breakdown",peak?"Most retries · "+r.misses.flatMap((n,i)=>n===peak?[p.answers[i]]:[]).join(", ")+" ("+peak+")":
      !r.hints&&!r.priorMistakes&&won?"All four words without a miss":"Word misses · "+r.misses.join(" / "));
   set("shareStatus","");
   set("continueGame",replayable(r)?"Next puzzle":mode==="survival"||mode==="speed"?"New run":"Play more");
   if(first&&!restoring)el("resultTitle").focus();
   el("challenge").hidden=mode==="match"||r.expired;
   if(mode==="weekly")set("runBar","Weekly · "+r.solved+" solved out of "+(currentPuzzle+1));
   if(mode==="survival")set("runBar","Survival · "+r.solved+" solved");
   if(["speed","survival"].includes(mode))el("challenge").hidden=true;
   Play.socialResult?.(r,first&&!restoring);
 };
 el("continueGame").onclick=()=>{
   if(replayable(Play.round.ended))return nextPuzzle();
   if(["survival","speed"].includes(mode))return start(mode);
   Play.open("modes");
 };
 async function share(text,id,send=false) {
   if(send&&navigator.share){
     try {await navigator.share({text});return;} catch(e){if(e.name==="AbortError")return;}
   }
   try{await navigator.clipboard.writeText(text);set(id,"Copied. Ready to share.");}
   catch{el("copyText").value=text;Play.open("manualCopy");el("copyText").select();}
 }
 Play.share=share;
 el("shareScore").onclick=()=>{
   const r=Play.round.ended;
   const grid=r.misses.map((n,i)=>document.querySelectorAll(".wordGroup")[i].querySelector("input:not(.correct)")?"⬜":n?"🟨":"🟩").join("");
   const url=new URL(location.pathname,location.origin);
   if(mode==="weekly")url.search="?mode=weekly";
   if(mode==="archive")url.search="?mode=archive&date="+Play.date;
   const text=["MAD-CNX · "+Play.name+" · "+(mode==="archive"?Play.date:r.day),grid+" "+(r.won?(r.assisted?"Assisted":"Solved"):"Unsolved"),
     (8-r.mistakes)+"/8 left"+(r.priorMistakes?" · "+r.priorMistakes+" before reset":"")+hintSummary(r)+" · "+clock(r.seconds),
     ["speed","survival","weekly"].includes(mode)?r.solved+" solved":null,url.href].filter(Boolean).join("\n");
   share(text,"shareStatus",true);
 };
 el("challenge").onclick=()=>{
   const p=puzzles[currentPuzzle];
   if(!Play.clean(p))return set("shareStatus","This puzzle cannot be shared. Try a new match in Friends.");
   const round=Play.round;
   if(!round.invite) {
     const invite=new URL(Play.link(p));
     round.invite=invite.search+invite.hash;
     saveGameState();
   }
   Play.socialResult(round.ended,false);
   share("Try my MAD-CNX puzzle\n"+location.origin+location.pathname+round.invite,"shareStatus",true);
 };
 function start(kind){
   const params=new URLSearchParams({mode:kind});
   if(kind!=="weekly"){
     params.set("category",el("category").value);params.set("level",el("level").value);
     params.set("run",crypto.randomUUID());
   }
   location.search=params.toString();
 }
 document.querySelectorAll("[data-start]").forEach(button=>button.onclick=()=>start(button.dataset.start));
 function refreshResume(){
   const u=Play.read("madResume","");
   el("resumeRun").hidden=!/^\?mode=(speed|survival|blind|category)&/.test(u);
   if(!el("resumeRun").hidden){
     const m=new URLSearchParams(u).get("mode");
     set("resumeRun","Resume "+m);
     el("resumeRun").onclick=()=>{location.search=u;};
   }
 }
 refreshResume();
 el("oldDate").max=dateAt(1);
 el("oldDate").value=dateAt(1);
 function playDate(date){
   if (!Play.isPast(date))return set("dateStatus","Choose a previous Daily from December 25, 2026 onward.");
   location.search="?mode=archive&date="+date;
 }
 el("openDate").onclick=()=>playDate(el("oldDate").value);
 for(let i=1;i<=7&&Play.isPast(dateAt(i));i++){
   const button=document.createElement("button");
   button.textContent=dateAt(i);button.onclick=()=>playDate(dateAt(i));
   el("pastDays").append(button);
 }
 el("makePuzzle").onsubmit=e=>{
   e.preventDefault();el("made").hidden=true;
   const p=Play.clean({topic:el("topic").value.trim(),sentence:el("line").value.trim(),connection:el("linkWord").value.trim()});
   if(!p)return set("creatorNote","Use four different {words} of 1–20 letters, a one-word connection and a topic that gives away no answers.");
   el("tryMade").href=Play.link(p,"custom");
   el("made").hidden=false;set("creatorNote","Ready to play or share.");
 };
 el("copyMade").onclick=()=>share(el("tryMade").href,"creatorNote");
 el("newMatch").onclick=()=>{
   el("playMatch").href=Play.link(Play.pick(true));el("matchLinks").hidden=false;
   set("friendNote","Send the invite, then open Play match. Each player gets their own timer.");
 };
 el("copyMatch").onclick=()=>share(el("playMatch").href,"friendNote");
 el("remind").onclick=()=>{
   if(!el("remindTime").value)return el("remindTime").focus();
   const when=new Date();when.setHours(...el("remindTime").value.split(":").map(Number),0,0);
   if(when<Date.now())when.setDate(when.getDate()+1);
   const local=new Date(when-when.getTimezoneOffset()*60000);
   const stamp=d=>d.toISOString().slice(0,19).replace(/[-:]/g,"");
   const calendar=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Mad CNX//Daily//EN","BEGIN:VEVENT",
     "UID:madcnx-daily@mad-conex.vercel.app","DTSTAMP:"+stamp(new Date())+"Z","DTSTART:"+stamp(local),"DURATION:PT5M",
     "RRULE:FREQ=DAILY","SUMMARY:Play MAD-CNX","URL:"+location.origin+"/?mode=daily","BEGIN:VALARM","TRIGGER:PT0M",
     "ACTION:DISPLAY","DESCRIPTION:Your Daily puzzle is ready","END:VALARM","END:VEVENT","END:VCALENDAR",""].join("\r\n");
   const a=document.createElement("a");a.download="MAD-CNX.ics";a.href=URL.createObjectURL(new Blob([calendar],{type:"text/calendar"}));a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 el("player").value=Play.read("madName","Player");
 el("player").onchange=()=>Play.write("madName",el("player").value.trim().slice(0,18)||"Player");
 function profile(){
   const d=Play.data();
   set("xpLabel",xpLabel(d));
   const body=el("progressBody");
   body.innerHTML='<h3></h3><progress max="100" aria-label="Level progress"></progress><div class="records"></div><h3>Daily wins · Last 28 days</h3><div class="calendar"></div><h3>Achievements</h3><div class="badges"></div>';
   body.querySelector("h3").textContent=xpLabel(d);
   body.querySelector("progress").value=d.xp%100;
   for(const [key,value] of [["Daily streak",streakLength(d)],["Fastest unaided",d.best.time?clock(d.best.time):"—"],["Best survival",d.best.survival||0],["Best speed",d.best.speed||0]]){
     const span=document.createElement("span"),strong=document.createElement("strong");
     strong.textContent=value;span.append(strong,key);body.querySelector(".records").append(span);
   }
   for(let i=27;i>=0;i--){
     const date=dateAt(i),span=document.createElement("span");
     span.textContent=(d.days[date]?"✓ ":"")+Number(date.slice(-2));
     if(d.days[date])span.className="won";
     span.title=date+(d.days[date]?" solved":"");span.setAttribute("aria-label",span.title);
     body.querySelector(".calendar").append(span);
   }
   for(const [name,,desc] of badgeRules){
     const div=document.createElement("div");const earned=d.badges.includes(name);
     div.textContent=(earned?"✓ ":"")+name;
     if(earned)div.className="earned";
     div.append(document.createElement("br"),desc);
     body.querySelector(".badges").append(div);
   }
 }
 profile();
})();

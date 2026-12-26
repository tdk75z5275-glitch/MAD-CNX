"use strict";
Play.results=(()=>{
  const el=id=>document.getElementById(id);
  function add(parent,tag,text,cls=""){
    const node=document.createElement(tag);
    node.textContent=text;
    if(cls) node.className=cls;
    parent.append(node);
    return node;
  }
  const time=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
  const rate=n=>Math.round(n*100)+"%";
  const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
  const mistakes=r=>r.boardMistakes??(r.mistakes+(r.priorMistakes||0));
  function summary(rounds){
    const wins=rounds.filter(r=>r.won);
    const errors=rounds.filter(r=>r.mode!=="survival"||Number.isFinite(r.boardMistakes))
      .map(mistakes).filter(Number.isFinite);
    const times=wins.map(r=>r.seconds).filter(Number.isFinite);
    return {played:rounds.length,won:wins.length,rate:rounds.length?wins.length/rounds.length:null,
      errors:mean(errors),seconds:mean(times)};
  }
  function breakdown(rounds){
    const topics=new Map();
    const ranked=rounds.map(r=>{
      // Only Daily has a deterministic puzzle for an older result's date.
      if(r.mode==="daily" && !r.topic && r.day>= "2026-12-25" && r.day<=Play.today){
        const p=dailyPuzzleFor(r.day);
        if(p)return {...r,topic:p.topic,difficulty:p.difficulty};
      }
      return r;
    });
    const byLevel=el("difficultyResults");
    byLevel.replaceChildren();
    for(const level of levels){
      const stats=summary(ranked.filter(r=>r.difficulty===level));
      if(!stats.played)continue;
      const row=add(byLevel,"div","","difficultyRow");
      add(row,"span",level[0].toUpperCase()+level.slice(1));
      const meter=add(row,"div","","rateTrack");
      meter.setAttribute("aria-hidden","true");
      add(meter,"i","").style.width=rate(stats.rate);
      add(row,"span",stats.won+"/"+stats.played);
      add(row,"strong",rate(stats.rate));
    }
    if(!byLevel.children.length)add(byLevel,"p","No difficulty recorded for these rounds.","muted");
    for(const r of ranked){
      if(!r.topic||typeof r.topic!=="string")continue;
      if(!topics.has(r.topic))topics.set(r.topic,[]);
      topics.get(r.topic).push(r);
    }
    const list=Array.from(topics,([name,items])=>({name,...summary(items)}));
    const compare=(a,b)=>b.rate-a.rate||(a.errors??Infinity)-(b.errors??Infinity)||
      (a.seconds??Infinity)-(b.seconds??Infinity);
    list.sort(compare);
    const target=el("topicResults");
    target.replaceChildren();
    const best=list[0],last=list.at(-1);
    if(!best)return add(target,"p","Play a round with a recorded topic to see it here.","muted");
    const highlight=(title,item)=>{
      const card=add(target,"div","","topicRow");
      add(card,"span",title);
      add(card,"strong",item.name);
      add(card,"small",item.won+"/"+item.played+" won"+(item.errors===null?"":" · "+item.errors.toFixed(1)+" avg mistakes"));
    };
    if(list.length===1)highlight("One topic so far",best);
    else if(!compare(best,last))add(target,"p","Your "+list.length+" topics are tied.","muted");
    else {highlight("Strongest",best);highlight("Most challenging",last);}
  }
  const filter=el("statsMode");
  function stats(d){
    const selected=d.events.slice(-100).filter(r=>r && typeof r.won==="boolean" &&
      (filter.value==="all" || r.mode===filter.value));
    const rounds=selected.filter(r=>!r.assisted);
    const assisted=selected.length-rounds.length;
    const s=summary(rounds);
    const cards=el("statCards");
    cards.replaceChildren();
    el("statDetails").hidden=!s.played;
    const losses=s.played-s.won;
    const record=s.won+(s.won===1?" win":" wins")+" · "+losses+(losses===1?" loss":" losses");
    el("statSummary").textContent=(s.played?record:"No scored rounds yet")+
      (assisted?" · "+assisted+" assisted":"");
    for(const [label,value] of [
      ["Win rate",s.played?rate(s.rate):"—"],["Rounds",s.played],
      ["Avg mistakes",s.errors===null?"—":s.errors.toFixed(1)],
      ["Avg solve time",s.seconds===null?"—":time(Math.round(s.seconds))]
    ]){
      const card=add(cards,"div","");
      add(card,"strong",value);add(card,"span",label);
    }
    breakdown(rounds);
  }

  const monthStart=Play.today.slice(0,7);
  let month=monthStart;
  function calendar(d){
    const first=new Date(month+"-01T00:00:00Z");
    const size=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    el("monthTitle").textContent=first.toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"});
    el("prevMonth").disabled=month<="2026-12";
    el("nextMonth").disabled=month>=monthStart;
    const days=el("calendarDays");
    days.replaceChildren();
    for(const day of ["Su","Mo","Tu","We","Th","Fr","Sa"])add(days,"small",day);
    for(let i=0;i<first.getUTCDay();i++)add(days,"div","");
    let won=0,lost=0;
    for(let n=1;n<=size;n++){
      const date=month+"-"+String(n).padStart(2,"0");
      const result=d.days[date];
      const outside=date<"2026-12-25" || date>Play.today;
      const status=outside?"outside":result===true?"won":result===false?"lost":"unplayed";
      if(status==="won")won++;
      if(status==="lost")lost++;
      const day=add(days,"span",n,status);
      const label=date+" · "+(outside?"unavailable":status);
      day.title=label;
      day.setAttribute("role","img");
      day.setAttribute("aria-label",label);
      if(date===Play.today)day.setAttribute("aria-current","date");
      add(day,"b",outside?"":result===true?"✓":result===false?"×":"·");
    }
    el("monthSummary").textContent=won+" solved · "+lost+" lost"+(won+lost?" · "+rate(won/(won+lost))+" wins":"");
  }
  for(const [id,delta] of [["prevMonth",-1],["nextMonth",1]]){
    el(id).onclick=()=>{
      const first=new Date(month+"-01T00:00:00Z");
      first.setUTCMonth(first.getUTCMonth()+delta);
      month=first.toISOString().slice(0,7);
      calendar(Play.data());
    };
  }
  for(const [value,title] of Object.entries(Play.labels))filter.add(new Option(title,value));
  filter.onchange=()=>stats(Play.data());
  const tabs=document.querySelectorAll(".profileNav button");
  for(const button of tabs)button.onclick=()=>{
    for(const tab of tabs){
      tab.setAttribute("aria-pressed",String(button===tab));
      el(tab.getAttribute("aria-controls")).hidden=button!==tab;
    }
  };
  function render(d){stats(d);calendar(d)}

  // Build both share formats from the same public fields. Keep answers,
  // invite fragments, player IDs and typed text out of both payloads.
  const colors={correct:"🟩",present:"🟨",wrong:"⬛",empty:"⬜"};
  function publicResult(){
    const r=Play.round.ended;
    const date=Play.mode==="archive"?Play.date:r.day;
    const number=Math.round((Date.parse(date)-Date.UTC(2026,11,25))/86400000)+1;
    const title=Play.mode==="daily"?"Daily #"+number:Play.name;
    const url=new URL(location.pathname,location.origin);
    if(Play.mode==="weekly"||Play.mode==="infinite")url.search="?mode="+Play.mode;
    if(Play.mode==="archive")url.search="?mode=archive&date="+date;
    const grid=puzzles[currentPuzzle].answers.map((answer,i)=>{
      const first=wordGuesses[i]?.[0];
      return first?scoreLetters(first,answer):Array(answer.length).fill("empty");
    });
    const status=r.assisted&&r.won?"Assisted finish":r.won?"Connection solved":r.expired?"Time’s up":"Unsolved";
    const left=(8-r.mistakes)+"/8";
    const streakLabel=Play.mode==="daily"?"day streak":"streak";
    const showStreak=Number.isInteger(r.streak)&&["daily","infinite"].includes(Play.mode);
    const run=["speed","survival","weekly"].includes(Play.mode);
    const notes=[r.hints?r.hints+(r.hints===1?" hint":" hints"):null,
      r.priorMistakes?r.priorMistakes+(r.priorMistakes===1?" miss":" misses")+" before reset":null].filter(Boolean).join(" · ");
    const text=["MAD-CNX · "+title+" · "+date,"First guesses",
      ...grid.map(row=>row.map(x=>colors[x]).join("")),
      "🧩 "+status,"❤️ "+left+" left · ⏱️ "+time(r.seconds),
      showStreak?"🔥 "+r.streak+(Play.mode==="daily"?"-day streak":" streak"):null,
      run?r.solved+" solved":null,notes,"Can you beat me?",url.href].filter(Boolean).join("\n");
    const third=showStreak?[r.streak,streakLabel]:run?[r.solved,"solved"]:[r.hints,r.hints===1?"hint":"hints"];
    return {title,date,grid,status,notes,text,metrics:[[left,"left"],[time(r.seconds),"time"],third]};
  }

  function paintCard(data){
    const canvas=el("scoreImage");
    const c=canvas.getContext("2d");
    if(!c)throw Error("Canvas unavailable");
    const accent="#c8acff",white="#faf8ff",muted="#c6bfd7",gold="#ffda75";
    const palette={correct:"#80e0ac",present:gold,wrong:"#575167",empty:"#302c41"};
    const rect=(x,y,width,height,r,fill)=>{
      c.fillStyle=fill;c.beginPath();c.roundRect(x,y,width,height,r);c.fill();
    };
    const line=(text,x,y,size,color=white,weight=700,align="center",limit=944)=>{
      c.fillStyle=color;c.textAlign=align;c.font=weight+" "+size+"px system-ui, sans-serif";
      c.fillText(String(text),x,y,limit);
    };
    const wash=c.createLinearGradient(0,0,1080,1080);
    wash.addColorStop(0,"#302047");wash.addColorStop(.56,"#171320");wash.addColorStop(1,"#191329");
    c.fillStyle=wash;c.fillRect(0,0,1080,1080);
    const icon=document.querySelector("#header img");
    if(icon.complete&&icon.naturalWidth)c.drawImage(icon,64,52,82,82);
    line("MAD-CNX",165,111,50,white,850,"left");
    line(data.title,1012,108,36,accent,700,"right",510);
    rect(68,163,944,2,1,"#51445f");
    line(data.status,540,254,70);
    line("FIRST GUESSES",540,318,26,muted,700);
    const widest=Math.max(...data.grid.map(row=>row.length));
    const side=Math.min(76,Math.floor(850/widest)-9);
    data.grid.forEach((row,i)=>{
      const left=(1080-row.length*(side+9)+9)/2;
      row.forEach((state,j)=>{
        const x=left+j*(side+9),y=349+i*88+(76-side)/2;
        rect(x,y,side,side,side*.18,palette[state]);
        if(state==="correct")rect(x+side*.22,y+side*.72,side*.56,4,2,"#216744");
        if(state==="present")for(const offset of [.62,.76])rect(x+side*.22,y+side*offset,side*.56,3,1,"#805503");
        if(state==="wrong")line("×",x+side/2,y+side*.71,side*.62,"#e0d9eb");
        if(state==="empty")rect(x+side*.4,y+side*.4,side*.2,side*.2,side*.1,muted);
      });
    });
    line(data.notes||" ",540,743,28,gold,600);
    rect(68,774,944,159,30,"#312a41");
    data.metrics.forEach(([value,label],i)=>{
      const x=226+i*314;
      if(i)rect(x-157,805,2,98,1,"#544c67");
      line(value,x,853,56,white,750,"center",270);
      line(label.toUpperCase(),x,900,25,muted);
    });
    line("mad-conex.vercel.app",68,1016,32,accent,650,"left");
    line(data.date,1012,1016,30,muted,550,"right");
    canvas.setAttribute("aria-label",data.text);
  }
  function bindSharing(share){
    el("shareScore").onclick=()=>share(publicResult().text,"shareStatus",true);
    el("copyScore").onclick=()=>share(publicResult().text,"shareStatus");
    el("scorePreview").ontoggle=()=>{
      if(!el("scorePreview").open||!Play.round?.ended)return;
      const data=publicResult();
      try{
        paintCard(data);
        el("scoreImage").hidden=false;
        el("saveScore").hidden=false;
        el("scoreCaption").textContent="First guesses only. Dots mark missing guesses. No letters or answers.";
      }catch{
        el("scoreImage").hidden=true;
        el("saveScore").hidden=true;
        el("scoreCaption").textContent=data.text;
      }
    };
    el("saveScore").onclick=()=>{
      const a=document.createElement("a");
      a.download="MAD-CNX-"+Play.mode+"-"+publicResult().date+".png";
      try{
        a.href=el("scoreImage").toDataURL("image/png");a.click();
        el("shareStatus").textContent="Image ready. Check your downloads.";
      }catch{el("shareStatus").textContent="Couldn’t save the image. Try Copy text.";}
    };
  }
  return {render,bindSharing};
})();

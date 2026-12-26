"use strict";
const Play = (() => {
  const read = (key, fallback = null) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key,JSON.stringify(value)); } catch { storageProblem(); }
  };
  const labels = {daily:"Daily",infinite:"Infinite",blind:"Blind",category:"Categories",
    survival:"Survival",speed:"Speed",weekly:"Weekly",archive:"Archive",custom:"Created puzzle",match:"Head-to-head"};
  const categories = [...new Set(scenes.map(s=>s.category))];
  const query = new URLSearchParams(location.search);
  const today = new Date().toISOString().slice(0,10);
  const week = Math.floor((Date.parse(today)/86400000 + 3)/7);
  let mode = query.get("mode");
  if (!Object.hasOwn(labels,mode)) mode = "daily";
  const date = query.get("date");
  const isPast = d => /^\d{4}-\d\d-\d\d$/.test(d) && d >= "2026-12-25" && d < today &&
    Number.isFinite(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
  if (mode === "archive" && !isPast(date)) mode="daily";
  const pack = obj => btoa(Array.from(new TextEncoder().encode(JSON.stringify(obj)),n=>String.fromCharCode(n)).join(""))
    .replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  const unpack = str => {
    if (!str || str.length>3200) return null;
    try {return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(str.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0))));}
    catch{return null;}
  };
  const clean = p => {
    if (!p || ![p.sentence,p.connection,p.topic].every(v=>typeof v==="string" && v.trim() && !/[<>\x00-\x1f]/.test(v))) return null;
    const {sentence,topic}=p;
    const connection=p.connection.trim().toLowerCase();
    const words=Array.from(sentence.matchAll(/\{([a-z]{1,20})\}/gi),m=>m[1].toLowerCase());
    if (words.length!==4 || new Set(words).size!==4 || words.includes(connection) ||
      !/^[a-z]{1,20}$/.test(connection) || /[{}]/.test(sentence.replace(/\{[a-z]+\}/gi,"")) ||
      sentence.length>300 || topic.length>80 || !/[a-z]/i.test(topic)) return null;
    if ((topic.toLowerCase().match(/[a-z]+/g)||[]).some(w=>words.includes(w)||w===connection)) return null;
    const puzzle = {sentence,topic,connection,difficulty:"custom"};
    let aliases=p.aliases;
    // Older invites carried no aliases. Recover only exact built-in boards.
    if (aliases === undefined) {
      const exact=q=>q.connection===connection && q.sentence===sentence;
      aliases=dailyCalendar.find(exact)?.aliases;
      const scene=scenes.find(q=>q.connection===connection);
      if (!aliases && scene) {
        for(let i=0;i<scene.variants.length;i++) {
          const variant=scenePuzzle(scene,i);
          if(exact(variant)||exact(sparePuzzle(variant))){aliases=scene.aliases;break;}
        }
      }
    }
    puzzle.aliases=validAliases({...puzzle,aliases});
    return puzzle;
  };
  let shared = null, invalid=false;
  const payload=location.hash.slice(1);
  if (["custom","match"].includes(mode)) {
    shared=clean(unpack(payload));
    if (!shared) {invalid=true;mode="daily";}
  }
  const extra = !["daily","infinite"].includes(mode);
  const options = read("madCnxPreferences",{});
  const category = categories.includes(query.get("category")) ? query.get("category") : "all";
  const level = levels.includes(query.get("level")) ? query.get("level") : "adaptive";
  const id = /^[a-z0-9-]{1,48}$/i.test(query.get("run")||"") ? query.get("run") : "default";
  const runId = mode==="weekly" ? String(week) : mode==="archive" ? date : mode==="custom" || mode==="match" ? id+payload : id;
  const key = extra ? "madGame."+mode : mode==="daily" ? "madConexDailyState" : "madConexState";
  const recentKey="madRecentScenes";
  const data=()=>read("madProgress",{events:[],xp:0,days:{},best:{},badges:[]});
  function pick(fresh=false) {
    if (!fresh && shared) return {...shared};
    if (!fresh && mode==="archive") return dailyPuzzleFor(date);
    const recent=read(recentKey,[]);
    const pool=scenes.filter(s=>category==="all"||s.category===category);
    const available=pool.filter(s=>!recent.slice(-Math.min(pool.length-1,18)).some(r=>r.scene===s.id));
    const scene=available[Math.floor(Math.random()*available.length)]||pool[0];
    let rank=levels.indexOf(level);
    if (rank<0) {
      const last=data().events.slice(-5);
      const mean=last.reduce((a,r)=>a+(r.won?r.mistakes+r.hints:10),0)/last.length;
      rank=!last.length?0:mean>=6?0:mean>=3?1:mean>=1||last.length<4?2:3;
    }
    const group=scene.variants.map((_,i)=>i).filter(i=>Math.min(3,Math.floor(i/20))===rank);
    const unused=group.filter(i=>!recent.some(r=>r.scene===scene.id && r.variant===i));
    const variants=unused.length?unused:group;
    const variant=variants[Math.floor(Math.random()*variants.length)];
    write(recentKey,[...recent,{scene:scene.id,variant}].slice(-160));
    return scenePuzzle(scene,variant);
  }
  function prepare(save) {
    if(save?.runId===runId && save.puzzles?.[save.currentPuzzle]){
      if (shared) save.puzzles=[{...shared}];
      if (mode==="weekly") save.puzzles=Array.from({length:5},(_,i)=>scheduledPuzzle(week*5+i+132));
      return save;
    }
    const puzzles=mode==="weekly"?Array.from({length:5},(_,i)=>scheduledPuzzle(week*5+i+132)): [pick()];
    return {puzzles,runId,currentPuzzle:0};
  }
  function link(p,kind="match") {
    const {sentence,topic,connection}=p;
    const u=new URL(location.pathname,location.origin);
    u.searchParams.set("mode",kind);
    u.searchParams.set("run",crypto.randomUUID());
    u.hash=pack({sentence,topic,connection,aliases:validAliases(p)});
    return u.href;
  }
  return {mode,labels,name:labels[mode],extra,category,level,key,runId,read,write,data,pick,prepare,
    today,date,categories,clean,link,isPast,pack,unpack,invalid,shared,
    layout:()=>read("madCnxPreferences",options).layout,round:null};
})();

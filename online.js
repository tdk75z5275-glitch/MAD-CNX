"use strict";
(() => {
 const el=id=>document.getElementById(id);
 const db=Play.read,write=Play.write;
 const bytes=length=>crypto.getRandomValues(new Uint8Array(length));
 const hex=a=>Array.from(a,n=>n.toString(16).padStart(2,"0")).join("");
 const utf=s=>new TextEncoder().encode(s);
 const digest=async a=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",a)));
 const encode=buf=>{
   let str="";
   for(let i=0;i<buf.length;i+=8192)str+=String.fromCharCode(...buf.subarray(i,i+8192));
   return btoa(str).replaceAll("+","-").replaceAll("/","_");
 };
 const decode=s=>Uint8Array.from(atob(s.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
 const localId=db("madDevice",null)||hex(bytes(32));
 write("madDevice",localId);
 const account=()=>db("madAccount",null);
 const say=(id,text)=>el(id).textContent=text;
 async function request(data,code=account()?.code){
   const token=code?await digest(utf("auth."+code)):localId;
   const response=await fetch("/api/social",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
     body:JSON.stringify(data),signal:AbortSignal.timeout(14000),cache:"no-store"});
   const body=await response.json().catch(()=>null);
   if(!response.ok||!body)throw Error(body?.error||"Online services unavailable. Try again later.");
   return body;
 }
 function bind(id,status,fn){
   const button=el(id);
   button.onclick=async()=>{
     button.disabled=true;
     say(status,"Connecting…");
     try {await fn();}catch(e){say(status,e.message||"Try again when online.");}
     finally{button.disabled=false;}
   };
 }
 const saveKeys=["madName","madCnxPreferences","madProgress","madConexDailyState","madConexState","madGame.weekly","madFriends"];
 function snapshot(){
   const save={};
   for(const key of saveKeys){
     const value=db(key);
     if(value===null)continue;
     if(key==="madConexState") {
       value.puzzles=value.puzzles.slice(value.currentPuzzle,value.currentPuzzle+8);value.currentPuzzle=0;
     }
     if(value.historyHTML?.length>48000)delete value.historyHTML;
     save[key]=value;
   }
   return save;
 }
 // The recovery code never leaves the device. An independently derived
 // authorization value locates the encrypted data in the private store.
 async function encryptionKey(code){
   return crypto.subtle.importKey("raw",decode(code+"="),"AES-GCM",false,["encrypt","decrypt"]);
 }
 async function sync(){
   el("applyRestore").hidden=true;
   const a=account()||{code:encode(bytes(32)).replace(/=+$/,""),version:null};
   const iv=bytes(12),plain=utf(JSON.stringify(snapshot()));
   const cipher=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await encryptionKey(a.code),plain));
   const payload=encode(iv)+"_"+encode(cipher);
   const {version,updated,id}=await request({action:"sync",payload,version:a.version},a.code);
   if(!version)throw Error("Could not verify the backup. Try again.");
   write("madAccount",{...a,version,id,updated});
   accountView();
   say("cloudStatus","Saved. Keep your private code to load this game on another device.");
 }
 function accountView(){
   const a=account();
   say("cloudSave",a?"Save to cloud":"Create account & save");
   el("accountForget").hidden=!a;el("showCode").hidden=!a;el("cloudRestore").hidden=!a;
   el("deleteCloudSave").hidden=!a;
   el("recovery").hidden=true;el("recovery").value="";
   say("cloudInfo",a?"Player ID "+a.id+" · Saved "+new Date(a.updated).toLocaleString():"Play as a guest or save a private backup with a recovery code.");
 }
 function stage(code){
   el("applyRestore").hidden=true;
   code=code.trim();
   if(!/^[\w-]{43}$/.test(code))throw Error("Enter the 43-character private code.");
   return request({action:"load"},code).then(async({version,id,value})=>{
     const payload=value.payload;
     const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:decode(payload.slice(0,16))},await encryptionKey(code),decode(payload.slice(17)));
     const data=JSON.parse(new TextDecoder().decode(plain));
     if(!Object.keys(data||{}).some(k=>saveKeys.includes(k)))throw Error("The backup has no saved games.");
     if (data.madProgress && (!Array.isArray(data.madProgress.events) || !Array.isArray(data.madProgress.badges) ||
        !data.madProgress.best || !data.madProgress.days || !Number.isFinite(data.madProgress.xp)))
       throw Error("This backup uses an unsupported profile format.");
     if(data.madFriends && !Array.isArray(data.madFriends))throw Error("Invalid friends list.");
     const restore=el("applyRestore");
     say("cloudStatus","Backup from "+new Date(value.updated).toLocaleString()+". Replace matching local saves, player and preferences? Save your current code first.");
     restore.hidden=false;
     restore.onclick=()=>{
       const before=Object.fromEntries([...saveKeys,"madAccount"].map(k=>[k,db(k)]));
       try {
         localStorage.setItem("madBeforeRestore",JSON.stringify(before));
         for(const key of saveKeys)if(Object.hasOwn(data,key))localStorage.setItem(key,JSON.stringify(data[key]));
         localStorage.setItem("madAccount",JSON.stringify({code,version,id,updated:value.updated}));
         location.reload();
       }catch{say("cloudStatus","Not enough local storage. Previous data is kept in the recovery snapshot.");}
     };
   });
 }
 bind("cloudSave","cloudStatus",sync);
 bind("cloudRestore","cloudStatus",()=>stage(account().code));
 bind("findBackup","cloudStatus",()=>stage(el("privateCode").value));
 el("showCode").onclick=()=>{
   const input=el("recovery");
   input.hidden=!input.hidden;input.value=input.hidden?"":account().code;
   if(!input.hidden)input.select();
 };
 el("cloud").addEventListener("close",()=>{
   el("recovery").value="";el("recovery").hidden=true;el("privateCode").value="";
   el("applyRestore").hidden=true;el("applyRestore").onclick=null;say("cloudStatus","");
 });
 accountView();
 const friends=()=>db("madFriends",[]);
 let lastBoard;
 function renderBoard(board,match=false){
   if(!match)lastBoard=board;
   const all=board.rows;
   const filtered=!match&&el("onlyFriends").checked;
   const rows=filtered?all.filter(r=>r.id===board.id||friends().includes(r.id)):all;
   const target=el(match?"matchTable":"socialBoard");
   target.replaceChildren();
   function add(tag,text){
     const item=document.createElement(tag);item.textContent=text;target.append(item);
   }
   if(match){
     const tied=rows.length===2&&["won","seconds","mistakes","hints"].every(k=>rows[0][k]===rows[1][k]);
     add("h3",rows.length<2?"Waiting for both results":tied?"Draw":rows[0].name+" wins");
   } else {
     add("h3",filtered?"Friends · "+board.day:"Global Daily · "+board.day);
     const wins=rows.filter(r=>r.won).length;
     const misses=[0,1,2,3].map(i=>rows.reduce((n,r)=>n+r.misses[i],0));
     add("p",rows.length?wins+" of "+rows.length+" solved · "+Math.round(100*wins/rows.length)+"% win rate":"No shared results yet.");
     if(rows.length)add("p","Misses by word · "+misses.map((n,i)=>"#"+(i+1)+" "+n).join(" / "));
     add("p","Your player ID · "+board.id);
   }
   const list=document.createElement("ol");
   for(const r of rows){
     const li=document.createElement("li");
     li.textContent=r.name+(r.id===board.id?" (you)":"")+" · "+(r.won?"Solved":"Lost")+" · "+r.mistakes+" misses"+(match||r.hints?" · "+r.hints+" hints":"")+" · "+r.seconds+"s";
     if(!match&&r.id!==board.id){
       const b=document.createElement("button"),followed=friends().includes(r.id);
       b.textContent=followed?"Remove":"Add friend";
       b.onclick=()=>{write("madFriends",followed?friends().filter(f=>f!==r.id):[...friends(),r.id]);renderBoard(board);};
       li.append(" ",b);
     }
     list.append(li);
   }
   target.append(list);
 }
 async function scores(post,match){
   const room=match?(await digest(utf(matchIdentity()))).slice(0,32):"daily";
   const r=match?Play.round?.ended:db("madConexDailyState")?.round?.ended;
   if(post&&(!r||(!match&&r.day!==Play.today)))throw Error("Finish today’s Daily to post a score.");
   const name=el("player").value.trim()||"Player";
   if(post&&!/^[a-zA-Z0-9 _.-]{1,18}$/.test(name))throw Error("Use letters, digits, spaces, dots, hyphens or underscores in your player name.");
   const body={room,action:post?"post":"scores"};
   if(post){
     const {won,day,seconds,mistakes,hints,misses}=r;
     Object.assign(body,{name,score:{won,day,seconds,mistakes,hints,misses}});
   }
   const board=await request(body);
   say(match?"matchStatus":"friendNote",post?"Result posted.":"Updated.");
   renderBoard(board,match);
 }
 bind("loadDaily","friendNote",()=>scores(false,false));
 bind("postDaily","friendNote",()=>scores(true,false));
 el("onlyFriends").onchange=()=>lastBoard&&renderBoard(lastBoard);
 bind("postMatch","matchStatus",()=>scores(true,true));
 bind("loadMatch","matchStatus",()=>scores(false,true));
 const invite=()=>Play.mode==="match"?location.href:location.origin+location.pathname+Play.round.invite;
 function matchIdentity(){
   const u=new URL(invite());
   return u.searchParams.get("run")+u.hash.slice(1);
 }
 Play.socialResult=r=>{
   el("matchPanel").hidden=r.mode!=="match"&&!Play.round.invite;
   el("matchTable").replaceChildren();
   say("matchStatus","");
   el("openDaily").hidden=r.mode!=="daily";
   if(!el("matchPanel").hidden)say("postMatch","Submit as "+(el("player").value||"Player"));
 };
 el("openDaily").onclick=()=>Play.open("friends");
 el("matchInvite").onclick=()=>Play.share(invite(),"matchStatus");
 bind("deleteCloudSave","cloudStatus",async()=>{const a=account();if(!a?.code)throw Error("No cloud account is connected.");const latest=await request({action:"load"},a.code);if(account()?.code!==a.code)throw Error("Account changed. Try again.");if(!confirm("Permanently delete the cloud backup? Local game data and posted scores remain. Another device can save again.")){say("cloudStatus","Deletion canceled.");return;}const result=await request({action:"deleteSave",version:latest.version},a.code);if(!result.deleted)throw Error("Deletion could not be verified.");if(account()?.code===a.code){localStorage.removeItem("madAccount");accountView();el("applyRestore").hidden=true;el("applyRestore").onclick=null;}say("cloudStatus","Cloud backup deleted. Local data and posted scores remain.");});
 el("accountForget").onclick=()=>{
   if(!account())return;
   if(!confirm("Disconnect this device? Keep your recovery code to load the account again. Local game progress will stay here."))return;
   localStorage.removeItem("madAccount");accountView();el("applyRestore").hidden=true;
   say("cloudStatus","Disconnected. Your local game is still here.");
 };
 el("friends").addEventListener("toggle",()=>say("postDaily","Post Daily as "+(el("player").value||"Player")));
})();

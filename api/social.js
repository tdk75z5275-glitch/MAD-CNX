// The Blob store is private. Names and scores are submitted separately
// from opaque cloud saves. Only the server uses storage credentials.
const {get,put,del,BlobPreconditionFailedError}=require("@vercel/blob");
const {createHash}=require("node:crypto");
const digest=s=>createHash("sha256").update(s).digest("hex");
const access="private";
async function read(path) {
  const file=await get(path,{access,useCache:false});
  if(!file)return null;
  return {version:file.blob.etag,value:await new Response(file.stream).json()};
}
async function save(path,value,previous) {
  const options={access,contentType:"application/json",addRandomSuffix:false};
  if(previous) options.ifMatch=previous.version;
  return (await put(path,JSON.stringify(value),options)).etag;
}
const integer=(a,max)=>Number.isInteger(a)&&a>=0&&a<=max;
const goodScore=r=>r && typeof r.won==="boolean" && integer(r.seconds,31536000)&&r.seconds>0&&
  integer(r.hints,1000)&&integer(r.mistakes,8)&&(r.won?r.mistakes<8:r.mistakes===8)&&
  Array.isArray(r.misses)&&r.misses.length===4&&r.misses.every(n=>integer(n,8));
module.exports=async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");
  function fail(code,error){return res.status(code).json({error});}
  if(req.method!=="POST")return fail(405,"Use POST.");
  const origin=req.headers.origin;
  if(origin && origin!=="https://"+req.headers.host &&
    !(process.env.NODE_ENV!=="production" && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)))return fail(403,"Open the game directly.");
  if(!/^application\/json\b/i.test(req.headers["content-type"]||""))return fail(415,"Use JSON.");
  const token=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if(!token)return fail(401,"Missing player key.");
  const {action,room,score,name,payload,version}=req.body||{};
  const owner=digest("save:"+token),id=digest("player:"+token).slice(0,12);
  const today=new Date().toISOString().slice(0,10);
  try {
    if(action==="deleteSave"){const path="accounts/"+owner+".json";const existing=await read(path);if(!existing)return res.json({deleted:true});if(typeof version!=="string"||version!==existing.version)return fail(409,"Backup changed. Load the latest backup before deleting.");await del(path,{ifMatch:existing.version});return res.json({deleted:true});}
    if(action==="load"||action==="sync"){
      const path="accounts/"+owner+".json";
      const existing=await read(path);
      if(action==="load")return existing?res.json({id,...existing}):fail(404,"No backup found for this code.");
      if(typeof payload!=="string" || payload.length>450000 || !/^[a-zA-Z0-9_=-]{48,}$/.test(payload))
        return fail(400,"Save too large or invalid.");
      if((existing?.version??null)!==version)return fail(409,"Another device saved changes. Load the latest backup before saving.");
      const updated=Date.now();
      return res.json({id,updated,version:await save(path,{payload,updated},existing)});
    }
    if(!["scores","post"].includes(action))return fail(400,"Unknown action.");
    const daily=room==="daily";
    if(!daily && !(typeof room==="string"&&/^[a-f0-9]{32}$/.test(room)))return fail(400,"Invalid match.");
    const path=daily?"boards/"+today+".json":"matches/"+room+".json";
    const existing=await read(path);
    const rows=existing?.value||[];
    if(action==="post"&&!rows.some(r=>r.id===id)){
      if(!goodScore(score)||typeof name!=="string"||!/^[a-zA-Z0-9 _.-]{1,18}$/.test(name)||!name.trim()||
        (daily && score.day!==today))return fail(400,"Check the player name and puzzle date.");
      if(rows.length>=(daily?1000:2))return fail(409,"This board is full.");
      const {won,mistakes,seconds,hints,misses}=score;
      rows.push({id,name:name.trim(),won,mistakes,seconds,hints,misses});
      await save(path,rows,existing);
    }
    rows.sort((a,b)=>Number(b.won)-Number(a.won)||a.mistakes-b.mistakes||a.hints-b.hints||a.seconds-b.seconds);
    return res.json({id,rows,day:today});
  } catch(error) {
    if(error instanceof BlobPreconditionFailedError || /already exists/i.test(error.message))
      return fail(409,"Someone else just saved. Refresh and retry.");
    console.error("Storage request failed",error.name);
    return fail(503,"Online services unavailable. Your game still works locally.");
  }
};

"use strict";
// Local playlist. Saved audio belongs to the existing Vault; this extra key stores ordering/selection only.
const musicPrefsKey="after-hours-web-music-v1";
let musicPrefs={order:[],hidden:[],selected:"",continue:false};
try{const x=JSON.parse(localStorage.getItem(musicPrefsKey)||"null");if(x&&Array.isArray(x.order)&&Array.isArray(x.hidden))musicPrefs={order:x.order.filter(v=>typeof v==="string"),hidden:x.hidden.filter(v=>typeof v==="string"),selected:typeof x.selected==="string"?x.selected:"",continue:x.continue===true}}catch{}
let musicTracks=[],musicSavedLibrary=[],musicSelected="",musicSaving=false,musicRefreshToken=0;
const acceptedMusic=blob=>blob&&(/^(audio\/)/.test(blob.type)||blob.type==="video/mp4");
const playlistSaved=()=>musicTracks.filter(t=>t.saved);
const musicMessage=t=>set("musicStatus",t);
function prefsSave(){try{localStorage.setItem(musicPrefsKey,JSON.stringify({order:playlistSaved().map(t=>t.id),hidden:musicPrefs.hidden,selected:musicTracks.find(t=>t.id===musicSelected&&t.saved)?musicSelected:"",continue:$("continuePlaylist").checked}));return true}catch{return false}}
$("continuePlaylist").checked=musicPrefs.continue;
$("continuePlaylist").onchange=prefsSave;
function musicTimeLabel(n){n=Number.isFinite(n)?Math.max(0,Math.floor(n)):0;return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")}
function paintMusicNow(){
 const t=musicTracks.find(x=>x.id===musicSelected),selected=!!t;
 set("musicTrackName",t?t.name:"No track selected");
 $("musicTrackName").title=t?.name||"";
 set("musicSummary",t?t.name:"No track selected");
 $("musicSummary").title=t?.name||"";
 set("musicTrackState",!t?"Ready":music.error?"Can't play this file":music.ended?"Finished":!music.paused?"Playing":music.currentTime>0?"Paused":"Ready to play");
 set("musicTime",musicTimeLabel(music.currentTime)+" / "+musicTimeLabel(music.duration));
 const n=musicTracks.findIndex(x=>x.id===musicSelected);
 $("musicPrevious").disabled=n<=0;$("musicNext").disabled=n<0||n>=musicTracks.length-1;$("musicPlaySelected").disabled=!selected;
}
function buildMusicList(){
 const root=$("musicPlaylist"),q=$("musicSearch").value.trim().toLowerCase();root.replaceChildren();
 for(const [index,t] of musicTracks.entries()){
  if(q&&!t.name.toLowerCase().includes(q))continue;
  const row=element("div",undefined,"playlist-track");row.dataset.track=t.id;row.classList.toggle("selected-track",t.id===musicSelected);
  const copy=element("div",undefined,"playlist-title");copy.append(element("strong",(index+1)+". "+t.name),element("span",t.saved?"Saved in Vault":"Loaded · not saved"));row.append(copy);
  const controls=element("div",undefined,"playlist-actions");
  const select=button(t.id===musicSelected?"Selected":"Select",()=>{chooseMusic(t.id);musicMessage("Selected "+t.name+". Press Play music when ready.")});select.disabled=t.id===musicSelected;controls.append(select);
  if(!t.saved){let save=button("Save",()=>saveLocalMusic([t.id]));save.disabled=musicSaving;controls.append(save)}
  let up=button("↑",()=>moveMusic(t.id,-1)),down=button("↓",()=>moveMusic(t.id,1));up.setAttribute("aria-label","Move "+t.name+" up");down.setAttribute("aria-label","Move "+t.name+" down");up.disabled=index===0;down.disabled=index===musicTracks.length-1;
  const remove=button("Remove",()=>removeMusic(t.id));remove.setAttribute("aria-label","Remove "+t.name+" from playlist");controls.append(up,down,remove);row.append(controls);root.append(row)
 }
 if(!root.children.length)root.append(element("p",musicTracks.length?"No matching track names.":"No tracks yet. Load music files or add saved tracks from the Vault.","muted"));
 set("musicCount",musicTracks.length+" loaded · "+playlistSaved().length+" saved");
 $("saveMusicAll").disabled=musicSaving||!musicTracks.some(t=>!t.saved);
 $("stageMusicSaved").replaceChildren(new Option("Choose a saved track",""),...musicSavedLibrary.filter(t=>t&&t.saved).map(t=>new Option(t.name,t.id)));
 paintMusicNow()
}
function dropMusicSource(){music.pause();if(musicURL)URL.revokeObjectURL(musicURL);musicURL=null;music.removeAttribute("src");music.load();musicSelected="";paintMusicNow()}
function chooseMusic(idValue){
 const track=musicTracks.find(t=>t.id===idValue);if(!track)return false;
 if(musicSelected===track.id&&musicURL){paintMusicNow();return true}
 dropMusicSource();musicSelected=track.id;musicURL=URL.createObjectURL(track.blob);music.src=musicURL;music.load();prefsSave();buildMusicList();return true
}
function moveMusic(trackId,d){const i=musicTracks.findIndex(t=>t.id===trackId),j=i+d;if(i<0||j<0||j>=musicTracks.length)return;[musicTracks[i],musicTracks[j]]=[musicTracks[j],musicTracks[i]];prefsSave();buildMusicList()}
function removeMusic(trackId){
 const t=musicTracks.find(x=>x.id===trackId);if(!t)return;
 musicTracks=musicTracks.filter(x=>x.id!==trackId);
 if(t.saved&&!musicPrefs.hidden.includes(trackId))musicPrefs.hidden.push(trackId);
 if(musicSelected===trackId){dropMusicSource();if(musicTracks.length)chooseMusic(musicTracks[0].id)}
 prefsSave();buildMusicList();musicMessage(t.saved?"Removed from the playlist only. The saved file is still in Comedy Vault.":"Removed this unsaved track from the playlist; your original file is unchanged.")
}
async function refreshMusicLibrary(){
 const token=++musicRefreshToken;
 try{
  const saved=(await tx(s=>s.getAll())).filter(t=>t.role==="Music"&&!t.recovery&&acceptedMusic(t.blob)).map(t=>({...t,saved:true}));
  if(token!==musicRefreshToken)return;
  musicSavedLibrary=saved;const local=musicTracks.filter(t=>!t.saved);
  // Maintain current ordering, then the saved order, then new Vault tracks.
  let byId=new Map([...saved,...local].map(t=>[t.id,t]));
  const ids=[...musicTracks.map(t=>t.id),...musicPrefs.order,...saved.map(t=>t.id),...local.map(t=>t.id)];
  musicTracks=[...new Set(ids)].map(id=>byId.get(id)).filter(t=>t&&(!t.saved||!musicPrefs.hidden.includes(t.id)));
  if(musicSelected&&!musicTracks.some(t=>t.id===musicSelected))dropMusicSource();
  if(!musicSelected&&musicTracks.length)chooseMusic(musicTracks.find(t=>t.id===musicPrefs.selected)?.id||musicTracks[0].id);
  prefsSave();buildMusicList()
 }catch(e){musicMessage("Saved music library unavailable. You can still play a loaded local file. "+e.message)}
}
const musicTypes={mp3:"audio/mpeg",wav:"audio/wav",m4a:"audio/mp4",aac:"audio/aac",ogg:"audio/ogg",flac:"audio/flac",mp4:"video/mp4",webm:"audio/webm"};
function typedMusicFile(file){if(acceptedMusic(file))return file;const ext=file.name.split(".").pop()?.toLowerCase();if(!file.type&&musicTypes[ext])return new File([file],file.name,{type:musicTypes[ext],lastModified:file.lastModified});return null}
$("musicFile").onchange=async e=>{
 const files=[...e.target.files];e.target.value="";let count=0,rejected=0,bytes=musicTracks.filter(t=>!t.saved).reduce((sum,t)=>sum+t.blob.size,0);let first="";
 for(const f of files){const typed=typedMusicFile(f);if(!typed||!typed.size||typed.size>150*1024*1024||bytes+typed.size>300*1024*1024||musicTracks.length>=100){rejected++;continue}
 const t={id:id(),name:typed.name.slice(0,240),blob:typed,saved:false,when:new Date().toISOString(),role:"Music",folder:"Music"};
 musicTracks.push(t);if(!first)first=t.id;count++;bytes+=typed.size}
 if(!musicSelected&&first)chooseMusic(first);buildMusicList();
 musicMessage(count+" track"+(count===1?"":"s")+" loaded. Select Save loaded music to keep them in your playlist."+(rejected?" "+rejected+" unsupported or oversized files skipped.":""))
};
async function saveLocalMusic(ids){
 if(musicSaving)return;musicSaving=true;buildMusicList();let count=0;
 try{for(const trackId of ids){const t=musicTracks.find(x=>x.id===trackId&&!x.saved);if(!t)continue;// Make an independent byte copy before storing; never retain a temporary file handle.
 const copied=new Blob([await t.blob.arrayBuffer()],{type:t.blob.type});const row={id:t.id,name:t.name,blob:copied,when:t.when,role:"Music",folder:"Music"};await tx(s=>s.add(row),true);t.blob=copied;t.saved=true;musicSavedLibrary.push({...row,saved:true});count++}
 const ok=prefsSave();musicMessage(count+" track"+(count===1?"":"s")+" saved to Comedy Vault."+(ok?" Your playlist is ready for your next show.":" Playlist ordering could not be saved. Tracks remain in the Vault."));
 }catch(e){prefsSave();musicMessage(count+" saved before a storage error: "+e.message+". Keep your original files; remaining loaded tracks are still available.")}
 finally{musicSaving=false;buildMusicList()}
}
$("saveMusicAll").onclick=()=>saveLocalMusic(musicTracks.filter(t=>!t.saved).map(t=>t.id));
$("musicSearch").oninput=buildMusicList;$("stageMusicRefresh").onclick=refreshMusicLibrary;
$("stageMusicLoad").onclick=()=>{const key=$("stageMusicSaved").value,t=musicSavedLibrary.find(x=>x.id===key);if(!t){musicMessage("Choose a saved track first.");return}musicPrefs.hidden=musicPrefs.hidden.filter(id=>id!==key);if(!musicTracks.some(s=>s.id===key))musicTracks.push(t);chooseMusic(key);prefsSave();buildMusicList();musicMessage("Selected "+t.name)};
async function playSelectedMusic(){
 if(!musicSelected&&musicTracks.length)chooseMusic(musicTracks[0].id);
 const t=musicTracks.find(x=>x.id===musicSelected);
 try{if(!t||!musicURL)throw Error("Load music or choose a saved track first.");await audio();await music.play();musicMessage("Playing "+t.name);status("Music playing: "+t.name)}
 catch(e){musicMessage(e.message);status("Music: "+e.message)}finally{paintMusicNow()}
}
$("playMusic").onclick=$("musicPlaySelected").onclick=playSelectedMusic;
function stopPlaylistMusic(){music.pause();if(music.readyState)music.currentTime=0;musicMessage("Music stopped.");status("Music stopped. Mic and recording are unchanged.");paintMusicNow()}
$("stopMusic").onclick=$("musicStopSelected").onclick=stopPlaylistMusic;
$("pauseMusic").onclick=()=>{music.pause();musicMessage("Music paused.");status("Music paused.");paintMusicNow()};
async function jumpMusic(delta,autoplay=false){const i=musicTracks.findIndex(t=>t.id===musicSelected),t=musicTracks[i+delta];if(!t)return false;const playing=!music.paused&&!music.ended;chooseMusic(t.id);if(playing||autoplay)await playSelectedMusic();else musicMessage("Selected "+t.name);return true}
$("musicPrevious").onclick=()=>jumpMusic(-1);$("musicNext").onclick=()=>jumpMusic(1);
music.addEventListener("ended",async()=>{if(currentRoom==="stage"&&$("continuePlaylist").checked){if(await jumpMusic(1,true))return}musicMessage("Track finished.");status("Music finished. Mic and recording remain unchanged.");paintMusicNow()});
for(const type of ["loadedmetadata","timeupdate","play","pause","emptied"])music.addEventListener(type,paintMusicNow);
music.addEventListener("error",()=>{if(!musicURL)return;const t=musicTracks.find(x=>x.id===musicSelected);musicMessage("Can't play "+(t?.name||"this file")+" in this browser. Try an MP3 or WAV.");paintMusicNow()});
$("openMusicStudio").onclick=()=>{$("stageMusicPanel").open=!$("stageMusicPanel").open;if($("stageMusicPanel").open){refreshMusicLibrary();$("stageMusicPanel").scrollIntoView({block:"nearest",behavior:"smooth"})}};
$("stageMusicPanel").addEventListener("toggle",()=>{$("openMusicStudio").setAttribute("aria-expanded",String($("stageMusicPanel").open));if($("stageMusicPanel").open)refreshMusicLibrary()});
window.addEventListener("studio-room",e=>{if(e.detail==="stage")refreshMusicLibrary()});
buildMusicList();

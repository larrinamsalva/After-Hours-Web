"use strict";
// Beginner Quick Start. Navigation and user-confirmed progress only; it never starts devices,
// records, writes a draft, saves, uploads, or claims a hardware test passed.
const guideSteps=[
 {room:"writer",title:"Write your first joke",instruction:"Type a joke in Your routine. Need an idea? Enter a topic, select Generate joke starter, then Add to draft. When you like it, select Save to Vault.",success:"You should see “Routine saved.”",action:"Open Writing Desk"},
 {room:"stage",title:"Rehearse your joke",instruction:"Open Teleprompter & read aloud and practice your script at your own pace. You can rehearse silently or choose an available local read-aloud voice.",success:"Your rehearsal text should appear in the teleprompter.",action:"Open Practice Studio"},
 {room:"stage",title:"Choose how to record",instruction:"Use the Mode menu below the video to choose Video + audio, Audio only, or Silent video. If you want a camera preview, select Start cam and allow access when asked.",success:"For video, you should see your picture in the stage box. Audio-only does not need a camera.",action:"Show recording controls"},
 {room:"stage",title:"Start a short recording",instruction:"Choose Start rec. Confirm everyone agrees to be recorded and allow the camera or microphone if your browser asks. Try a short joke or silent performance.",success:"The tally should say ON AIR and the timer should begin counting.",action:"Show recording controls"},
 {room:"stage",title:"Stop and save the take",instruction:"Select Stop & save when you're ready. Wait for the recording to finish saving before leaving the studio.",success:"You should see “Take saved in this browser's Vault.” If saving fails, use Download take instead.",action:"Show recording controls"},
 {room:"stage",title:"Watch and keep your recording",instruction:"Open Latest recording & playback. Play your take, then use Download take to keep your own copy. You can rename it in the Vault.",success:"Your video or audio should play back. Nothing is posted automatically.",action:"Open latest recording"}
];
let guideIndex=-1;
const guideSessionKey="after-hours-beginner-guide";
function rememberGuide(){try{if(guideIndex<0)sessionStorage.removeItem(guideSessionKey);else sessionStorage.setItem(guideSessionKey,String(guideIndex))}catch{}}
function activeRecording(){return !!(recorder&&recorder.state==="recording")||starting}
function paintGuide(){
 const root=$("beginnerGuide");root.hidden=guideIndex<0;
 if(guideIndex<0)return;
 const step=guideSteps[guideIndex];
 if(!step){
   set("guideStep","Guide complete");set("guideTitle","You found the basics!");set("guideInstruction","Explore the other rooms when you’re ready. If you recorded a take, download a copy before clearing browser data.");set("guideSuccess","You can restart this guide anytime from the Lobby. No hardware tests have been marked passed.");$("guideGo").textContent="Return to Lobby";$("guideNext").textContent="Finish guide";$("guideBack").disabled=false;$("guideProgress").value=guideSteps.length;return
 }
 set("guideStep","Step "+(guideIndex+1)+" of "+guideSteps.length);
 set("guideTitle",step.title);set("guideInstruction",step.instruction);set("guideSuccess",step.success);
 $("guideGo").textContent=step.action;$("guideNext").textContent=guideIndex===guideSteps.length-1?"Finish guide":"Next step →";
 $("guideBack").disabled=guideIndex<=0;$("guideProgress").value=guideIndex+1
}
function openGuideStep(){
 if(guideIndex<0)return;
 const step=guideSteps[guideIndex];if(!step){if(!activeRecording())show("lobby");else set("guideSuccess","Stop and save your current take before leaving the stage.");return}
 if(step.room!=="stage"&&activeRecording()){set("guideSuccess","Stop and save your current take before leaving the stage.");return}
 if(step.room==="stage"){
   if(currentRoom!=="stage"){
     // Copy the user's current routine only when following the rehearsal step; no saved text is altered.
     if(guideIndex===1&&$("script").value.trim()){$("cue").value=$("script").value;updateCue()}
     show("stage")
   }
   if(guideIndex===1)$("prompterPanel").open=true;
   if(guideIndex===5)$("latestPanel").open=true;
 }else if(currentRoom!==step.room)show(step.room);
 paintGuide();window.scrollTo(0,0)
}
function beginGuide(){if(activeRecording()){status("Stop and save your current recording before restarting the guide.");return}guideIndex=0;rememberGuide();paintGuide();openGuideStep()}
$("startGuide").onclick=$("startGuideHelp").onclick=beginGuide;
$("guideGo").onclick=openGuideStep;
$("guideBack").onclick=()=>{if(guideIndex<=0)return;if(guideIndex===1&&activeRecording()){set("guideSuccess","Stop and save your current take first.");return}guideIndex--;rememberGuide();paintGuide();openGuideStep()};
$("guideNext").onclick=()=>{
 if(guideIndex<0)return;
 if(guideIndex===guideSteps.length){guideIndex=-1;rememberGuide();paintGuide();return}
 // A user can skip optional actions, but cannot be pushed past a still-active recording.
 if(guideIndex>=4&&activeRecording()){set("guideSuccess","Select Stop & save first, then wait for the take to finish.");return}
 guideIndex++;rememberGuide();paintGuide();if(guideIndex<guideSteps.length)openGuideStep()
};
$("guideExit").onclick=()=>{guideIndex=-1;rememberGuide();paintGuide()};
try{const saved=sessionStorage.getItem(guideSessionKey);if(saved!==null&&/^\d+$/.test(saved)&&Number(saved)<=guideSteps.length){guideIndex=Number(saved);paintGuide()}}catch{}
window.addEventListener("studio-room",paintGuide);
$("downloadGuide").onclick=()=>{
 const howto=[...document.querySelectorAll("#howToRooms article")].map(a=>a.querySelector("h3").textContent+"\n"+a.querySelector("p").textContent).join("\n\n");
 const lines=guideSteps.map((s,i)=>(i+1)+". "+s.title+"\n"+s.instruction+"\nWhat to expect: "+s.success).join("\n\n");
 const intro="AFTER HOURS COMEDY STUDIO · 18+\nBeginner Quick Start\nhttps://larrinamsalva.github.io/After-Hours-Web/\n\nOpen the link and confirm you are 18 or older. No installation or account required. Use a current supported browser. All work stays in your browser unless you download and share it.\n\n";
 textFile(intro+lines+"\n\nHOW TO USE EVERY ROOM\n\n"+howto+"\n\nOnly record or share with permission from everyone involved. Keep downloaded backups of important writing and recordings. If camera access is blocked, use First-time setup & device check in the Lobby. The public web edition uses writing prompts, not live AI; desktop-only tools and remote guest calls are not included.\n","After-Hours-Beginner-Guide.txt")
};

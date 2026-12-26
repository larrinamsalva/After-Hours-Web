"""Synthetic browser smoke tests; never opens a physical user's devices."""
from pathlib import Path
import subprocess,sys,time,urllib.request, tempfile, wave
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
server=subprocess.Popen([sys.executable,"-m","http.server","8765","--bind","127.0.0.1","--directory",str(root)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for _ in range(50):
        try: urllib.request.urlopen("http://127.0.0.1:8765/",timeout=1).close();break
        except OSError:time.sleep(.1)
    else:raise RuntimeError("Fixture server unavailable")
    with sync_playwright() as pw:
        b=pw.chromium.launch(headless=True,args=["--no-sandbox","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
        context=b.new_context(permissions=["camera","microphone"],viewport={"width":1280,"height":850},accept_downloads=True)
        page=context.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)));page.on("dialog",lambda d:d.accept())
        page.goto("http://127.0.0.1:8765/")
        page.locator("#enter").click();assert page.locator(".hero-art img").evaluate("(img)=>img.complete && img.naturalWidth>0")
        assert page.locator(".door-card").count()==11
        for key in ["writer","meeting","atlas","notebook","vault","planner","dressing","stage","editing","production","publishing"]:
            page.locator(f"nav [data-room={key}]").click()
            assert page.locator(f"#{key}").is_visible()
        page.locator("nav [data-room=meeting]").click()
        page.locator("#meetingTopic").fill("Fixture meeting")
        page.locator("#pitchStart").click()
        assert page.locator("#pitchList .entry").count()==3
        page.locator("#pitchList button").first.click();assert "1 votes" in page.locator("#pitchWinner").inner_text()
        page.locator("#meetingSave").click()
        assert "saved" in page.locator("#meetingStatus").inner_text()
        page.locator("nav [data-room=atlas]").click();page.get_by_role("button",name="Try Callback").click();assert "refrigerator mayor" in page.locator("#atlasExercise").inner_text()
        page.locator("nav [data-room=dressing]").click()
        page.locator("#performer").fill("Test performer")
        page.locator("#saveProfile").click();assert "saved" in page.locator("#profileStatus").inner_text()
        with page.expect_download() as poster:page.locator("#profilePoster").click()
        assert Path(poster.value.path()).read_bytes()[:8]==b"\x89PNG\r\n\x1a\n"
        page.locator("nav [data-room=lobby]").click();page.locator("#setupPanel summary").click();page.locator("#checkSetup").click()
        page.wait_for_function("document.querySelector('#setupResult').textContent.includes('NOT tested')")
        page.locator("nav [data-room=dressing]").click();assert page.locator("#performer").is_visible()
        page.locator("nav [data-room=writer]").click()
        page.locator("#topic").fill("Coffee mug at an open mic");page.locator("#joke").click();page.locator("#addPrompt").click();page.locator("#title").fill("Fixture routine");page.locator("#saveDraft").click()
        assert "saved" in page.locator("#writerStatus").inner_text()
        page.reload();page.locator("nav [data-room=vault]").click();assert page.get_by_text("Fixture routine · Routine",exact=True).is_visible()
        page.locator("nav [data-room=planner]").click();page.locator("#bit").fill("Opener");page.locator("#addBit").click();assert "3 minutes" in page.locator("#total").inner_text()
        page.locator("nav [data-room=writer]").click();page.locator("#sendStage").click();assert "Coffee mug" in page.locator("#cue").input_value()
        assert page.locator("#prompterPanel").evaluate("(e)=>e.open")
        # Compact stage desk: primary controls are directly beneath the video; advanced sections need not be opened.
        layout=page.evaluate("""() => {
          const stage=document.querySelector('.stage-shell').getBoundingClientRect(), controls=document.querySelector('.compact-console').getBoundingClientRect();
          const ids=['camera','stopCam','mic','startRecord','stopRecord','seatLess','seatMore','scene','performers','timerMinutes','mode','playMusic','stopMusic','playEffect','stopEffect','zoomReadout','micVolReadout','musicVolReadout','effectVolumeReadout'];
          return {gap:controls.top-stage.bottom, top:controls.top, bottom:Math.max(...ids.map(id=>document.getElementById(id).getBoundingClientRect().bottom)), closed:[...document.querySelectorAll('.console-settings details')].every(d=>!d.open)}
        }""")
        assert 0<=layout["gap"]<=8 and layout["bottom"]-layout["top"]<185 and layout["closed"],layout
        for key,expected in [("zoom","110%"),("micVol","85%"),("musicVol","40%"),("effectVolume","75%")]:
            old=page.locator("#"+key).input_value()
            page.locator(f'[data-adjust="{key}"][data-dir="1"]').click()
            assert page.locator("#"+key+"Readout").inner_text()==expected
            assert float(page.locator("#"+key).input_value())>float(old)
            page.locator(f'[data-adjust="{key}"][data-dir="-1"]').click()
            assert float(page.locator("#"+key).input_value())==float(old)
        page.locator("#seatMore").click();assert page.locator("#seatReadout").inner_text()=="2 seats"
        assert page.locator("#performers").input_value()=="two"
        page.locator("#seatLess").click();assert page.locator("#seatReadout").inner_text()=="1 seat"
        page.locator('[data-position="right"]').click();assert page.locator("#frameX").input_value()=="10"
        page.locator('[data-position="reset"]').click();assert page.locator("#positionReadout").inner_text()=="Position 0, 0"
        assert page.locator("#scene option").count()==12
        for value in ["velvet","brick","neon","theater","backyard","saloon","jazz","arena","campfire","cosmic","pickle","gold"]:
            page.locator("#scene").select_option(value);page.wait_for_function("value => { const c=document.querySelector('#stageCanvas');return c.dataset.background==='photo' && c.dataset.scene===value; }",arg=value)
        page.locator("#scene").select_option("neon");page.locator("#camera").click();page.wait_for_function("document.querySelector('#sourceCam').videoWidth>0")
        assert page.locator("#stopCam").is_enabled()
        page.locator("#stopCam").click();assert page.locator("#stopCam").is_disabled()
        page.locator("#camera").click();page.wait_for_function("document.querySelector('#sourceCam').videoWidth>0")
        page.locator("#mic").click();page.wait_for_function("document.querySelector('#mic').textContent==='Mute mic'")
        page.locator("#startRecord").click();page.wait_for_function("document.querySelector('#tally').classList.contains('on')")
        page.wait_for_timeout(1400);page.locator("#mic").click();page.wait_for_timeout(500);page.locator("#stopRecord").click()
        page.locator("#saveTake").wait_for(state="visible");page.wait_for_function("!document.querySelector('#saveTake').disabled && document.querySelector('#stageStatus').textContent.includes('Take saved')")
        assert page.evaluate("async()=>{ const d=await db();return await tx(s=>s.count())===1 }")
        with page.expect_download() as d:page.get_by_role("button",name="Download take",exact=True).click()
        assert Path(d.value.path()).stat().st_size>1000
        page.locator("#takeName").fill("Fixture take");page.locator("#saveTake").click();page.wait_for_function("document.querySelector('#stageStatus').textContent.includes('Take saved')")
        page.locator("nav [data-room=vault]").click();page.wait_for_function("document.querySelector('#takeList').textContent.includes('Fixture take')")
        page.reload();page.locator("nav [data-room=publishing]").click();page.wait_for_function("document.querySelector('#publishTakes').textContent.includes('Fixture take')")
        page.locator("#subtitleText").fill("0 | 1.5 | Hello")
        with page.expect_download() as sub:page.locator("#subtitleDownload").click()
        assert "00:00:00,000 --> 00:00:01,500" in Path(sub.value.path()).read_text()
        page.locator("nav [data-room=editing]").click()
        page.wait_for_function("document.querySelector('#editSource').options.length > 1")
        page.locator("#editSource").select_option(index=1)
        page.wait_for_function("document.querySelector('#editVideo').readyState >= 2")
        page.locator("#editStart").fill("0");page.locator("#editEnd").fill("0.7")
        page.locator("#editName").fill("Fixture trimmed clip")
        page.locator("#editExport").click();page.wait_for_function("!document.querySelector('#editExport').disabled",timeout=30000);assert "Export saved" in page.locator("#editStatus").inner_text(),page.locator("#editStatus").inner_text()
        page.locator("#editTimeline").click();page.wait_for_function("document.querySelector('#prodTimeline').textContent.includes('Fixture take')")
        page.locator("#prodName").fill("Fixture show");page.locator("#prodSave").click();page.locator("#prodRender").click()
        page.wait_for_function("!document.querySelector('#prodRender').disabled",timeout=30000);assert "Export saved" in page.locator("#prodStatus").inner_text(),page.locator("#prodStatus").inner_text()
        page.locator("nav [data-room=vault]").click();page.wait_for_function("document.querySelector('#takeList').textContent.includes('Fixture show') && document.querySelector('#takeList').textContent.includes('Fixture trimmed clip') && document.querySelector('#takeList').textContent.includes('Fixture take')")
        assert page.get_by_text("Fixture routine · Routine",exact=True).is_visible()
        page.reload();page.locator("nav [data-room=production]").click()
        assert "Fixture take" in page.locator("#prodTimeline").inner_text()
        page.locator("nav [data-room=dressing]").click()
        assert page.locator("#savedProfiles option").count()==2
        page.locator("nav [data-room=lobby]").click()
        with page.expect_download() as guide_file:page.locator("#downloadGuide").click()
        guide_text=Path(guide_file.value.path()).read_text()
        assert "Beginner Quick Start" in guide_text and "HOW TO USE EVERY ROOM" in guide_text and "Stop and save the take" in guide_text
        page.locator("#howToRooms summary").click()
        assert page.locator("#howToRooms article").count()==11
        page.locator("#startGuide").click()
        assert page.locator("#writer").is_visible()
        assert page.locator("#guideStep").inner_text()=="Step 1 of 6"
        assert "Routine saved" in page.locator("#guideSuccess").inner_text()
        page.locator("#guideNext").click()
        assert page.locator("#stage").is_visible()
        assert page.locator("#guideStep").inner_text()=="Step 2 of 6"
        assert page.locator("#prompterPanel").evaluate("(e)=>e.open")
        assert page.locator("#stopCam").is_disabled()
        page.locator("#guideNext").click();assert "Choose how to record" in page.locator("#guideTitle").inner_text()
        page.locator("#guideBack").click();assert "Rehearse" in page.locator("#guideTitle").inner_text()
        page.locator("#guideNext").click();page.locator("#guideNext").click();assert "ON AIR" in page.locator("#guideSuccess").inner_text()
        assert page.locator("#tally").inner_text()=="OFF AIR"
        page.locator("#guideNext").click();page.locator("#guideNext").click()
        assert page.locator("#latestPanel").evaluate("(e)=>e.open")
        page.locator("#guideNext").click();assert page.locator("#guideStep").inner_text()=="Guide complete"
        page.locator("#guideNext").click();assert not page.locator("#beginnerGuide").is_visible()
        page.locator("nav [data-room=lobby]").click();page.locator("#startGuideHelp").click()
        assert page.locator("#guideStep").inner_text()=="Step 1 of 6"
        page.reload();assert page.locator("#guideStep").inner_text()=="Step 1 of 6"
        page.locator("#guideExit").click();assert not page.locator("#beginnerGuide").is_visible()
        # Local music panel: multiple loaded names, explicit save, persistent playlist, auto-advance and non-destructive removal.
        page.locator("nav [data-room=stage]").click()
        page.locator("#openMusicStudio").click()
        assert page.locator("#stageMusicPanel").evaluate("(d)=>d.open")
        with tempfile.TemporaryDirectory() as tmp:
            files=[]
            for name,seconds in [("Fixture intro.wav",1.0),("Fixture second.wav",2.5)]:
                path=Path(tmp)/name
                with wave.open(str(path),"wb") as w:
                    w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000);w.writeframes(b"\\x00\\x00"*int(seconds*16000))
                files.append(str(path))
            page.locator("#musicFile").set_input_files(files)
            page.wait_for_function("document.querySelectorAll('#musicPlaylist .playlist-track').length===2")
            assert "Fixture intro.wav" in page.locator("#musicPlaylist").inner_text()
            assert "Fixture second.wav" in page.locator("#musicPlaylist").inner_text()
            page.locator("#saveMusicAll").click()
            page.wait_for_function("document.querySelector('#musicCount').textContent.includes('2 saved')")
        page.reload();page.locator("nav [data-room=stage]").click();page.locator("#openMusicStudio").click()
        page.wait_for_function("document.querySelector('#musicCount').textContent.includes('2 saved')")
        try:
            page.wait_for_function("document.querySelector('#music').readyState>=1",timeout=8000)
            page.locator("#playMusic").click()
            page.wait_for_function("document.querySelector('#music').currentTime>0",timeout=8000)
        except Exception:
            print("MUSIC DEBUG",page.evaluate("""()=>({status:document.querySelector('#musicStatus').textContent,stage:document.querySelector('#stageStatus').textContent,selected:document.querySelector('#musicTrackName').textContent,src:!!document.querySelector('#music').src,ready:document.querySelector('#music').readyState,paused:document.querySelector('#music').paused,duration:document.querySelector('#music').duration,error:document.querySelector('#music').error?.message,context:ac?.state})"""),errors);raise
        page.wait_for_function("document.querySelector('#musicTrackState').textContent==='Finished'")
        assert "Fixture intro.wav" in page.locator("#musicTrackName").inner_text()
        page.locator("#continuePlaylist").check()
        page.locator("#playMusic").click()
        page.wait_for_function("document.querySelector('#musicTrackName').textContent.includes('Fixture second.wav')",timeout=15000)
        page.locator("#stopMusic").click()
        assert page.evaluate("document.querySelector('#music').paused && document.querySelector('#music').currentTime<.1")
        page.get_by_role("button",name="Remove Fixture second.wav from playlist").click()
        assert page.locator("#musicPlaylist .playlist-track").count()==1
        assert page.evaluate("async()=> (await tx(s=>s.getAll())).filter(t=>t.role==='Music').length===2")
        page.locator(".music-vault-picker summary").click()
        page.locator("#stageMusicSaved").select_option(label="Fixture second.wav")
        page.locator("#stageMusicLoad").click()
        assert page.locator("#musicPlaylist .playlist-track").count()==2
        assert "Fixture second.wav" in page.locator("#musicTrackName").inner_text()
        assert page.locator("#stopCam").is_disabled()
        assert not errors,errors
        page.set_viewport_size({"width":390,"height":844});page.locator("nav [data-room=stage]").click();assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        for key in ["camera","mic","startRecord","stopRecord","playMusic","stopMusic","playEffect","stopEffect"]:
            assert page.locator("#"+key).is_visible()
        assert page.locator('[data-adjust="micVol"][data-dir="1"]').bounding_box()["height"]>=39
        b.close()
    print("PASS: multi-file local music playlist, persistent Vault saves, playback and auto-advance, non-destructive removal; downloadable beginner guide, six-step walkthrough and room help; RTRN button strip, separate camera controls, seat and position arrows, functional level steppers, automatic take save; all eleven visual doors, meeting, Atlas, profiles, setup, original writing and stages, synthetic recording, media exports, subtitle and poster downloads, plan persistence and mobile layout.")
finally:
    server.terminate();server.wait(timeout=5)

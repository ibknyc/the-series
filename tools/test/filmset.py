"""Filming a set in a session, with a made-up camera (it can't say how an iPhone behaves): in frame, the count, the
clip, watching it back on the rest, saving and throwing away, the last set, and a refused camera.
  python3 tools/test/filmset.py"""
import asyncio, sys
from lib import page, state, OUT
from playwright.async_api import async_playwright
bad = []
def ok(what, got, want=True):
    print("ok  " if got == want else "FAIL", what, "" if got == want else f"{got!r}, wanted {want!r}", flush=True); got == want or bad.append(what)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        async def opened(typ, loc):
            pg, errs, ev = await page(b, state(typ, loc, sound=1, eq={"machines": True, "bench": True}))
            await pg.evaluate("""()=>{ window.CAMS=[]; 
              /* upright, as an iPhone's is; Chromium's own is wide */
              const c=document.createElement('canvas'); c.width=720; c.height=1280; const g=c.getContext('2d'); let n=0;
              setInterval(()=>{ n++; g.fillStyle='#39445c'; g.fillRect(0,0,720,1280); g.fillStyle='#262e40'; g.fillRect(0,960,720,320); g.fillStyle='#8fa3cc'; const y=60*Math.sin(n/15);
                g.beginPath(); g.arc(360,330+y,70,0,7); g.fill(); g.fillRect(300,410+y,120,330); g.fillRect(300,740+y,45,380-y); g.fillRect(375,740+y,45,380-y); }, 33);
              navigator.mediaDevices.getUserMedia=async q=>{ window.ASK=q; const s=c.captureStream(30); CAMS.push(s); return s; };
              navigator.canShare=()=>true; navigator.share=async o=>{ window.SHARED=[o.files[0].name, o.files[0].size]; window.RAN=(await import('/js/player/state.js')).P.run; }; }""")
            await pg.click("#startBtn"); await pg.wait_for_timeout(1300); return pg, errs, ev
        live = lambda pg: pg.evaluate("CAMS.flatMap(s=>s.getTracks()).filter(t=>t.readyState==='live').length")
        see = lambda pg, q: pg.is_visible(q)
        # to the last step of a set that a rest follows, just before its rep 1
        to = "const k=P.steps.findIndex((s,i)=>s.unit&&(P.steps[i+1]||{}).isRest&&!P.steps[i+1].tail); X.go(k); P.gap=0;"
        fast = "const s=P.steps[P.i]; P.t=s.dur-%s"

        pg, errs, ev = await opened("strength", "home"); await ev(to); await pg.wait_for_timeout(300)
        ok("Film is on the cue card, not the count of cues", [await see(pg, "#lvFilm"), await see(pg, "#lvCueN")], [True, False])
        name = await ev("return P.steps[P.i].name"); await pg.click("#lvFilm"); await pg.wait_for_timeout(1200)
        t = await ev("return [P.run, P.t]"); await pg.wait_for_timeout(500)
        ok("in frame: the clock waits", [await see(pg, "#filmView"), t[0], await ev("return P.t") == t[1]], [True, False, True])
        ok("the front camera, no microphone", await pg.evaluate("[ASK.audio, ASK.video.facingMode]"), [False, "user"])
        ok("every cue is there", await pg.evaluate("document.querySelectorAll('#fvCues li').length"), await ev("return (await import('/js/data/guide.js')).cuesFor(P.steps[P.i]).length"))
        await pg.screenshot(path=str(OUT/"film-1.png"))
        await pg.click("#fvX"); await pg.wait_for_timeout(200); ok("× goes back, the camera's off, the clock's on", [await see(pg, "#filmView"), await live(pg), await ev("return P.run")], [False, 0, True])
        await pg.click("#lvFilm"); await pg.wait_for_timeout(1000); await pg.click("#fvAngle button >> nth=1"); await pg.click("#fvGo"); await pg.wait_for_timeout(900)
        ok("ten seconds to walk back", await pg.inner_text("#lvAmt") in ("9", "10")); ok("not filming yet", await pg.inner_text("#lvCamT"), "Camera")
        await ev("P.t=P.steps[P.i].seq[0].t-1.4"); await pg.wait_for_timeout(1000)
        ok("filming by GO", await pg.inner_text("#lvCamT"), "Filming"); await pg.wait_for_timeout(1800); await pg.screenshot(path=str(OUT/"film-2.png"))
        ok("you in the ring, no figure, no Swap", [await see(pg, "#lvCam"), await see(pg, "#lvFig"), await see(pg, "#lvSwap")], [True, False, False])
        await ev(fast % ".3"); await pg.wait_for_selector("#sheet:not([hidden])"); await pg.wait_for_timeout(700)
        ok("the set ends: the camera's off", [await live(pg), await see(pg, "#lvCam"), await see(pg, "#filmView")], [0, False, False])
        await pg.click("#shFeel button >> nth=2"); await pg.click("#shNext button"); await pg.wait_for_timeout(1200)
        ok("it comes up on the rest, which goes on", [await see(pg, "#filmView"), await ev("return !!P.steps[P.i].isRest && P.run")], [True, True])
        ok("it plays", await pg.evaluate("fvPlay.videoWidth>0 && !fvPlay.paused && fvPlay.currentTime>0")); ok("from the front, which set", await pg.inner_text("#fvTag"), f"Front, set {await ev('return P.steps[P.i-1].set')}")
        await pg.screenshot(path=str(OUT/"film-3.png"))
        await pg.click("#fvX"); ok("put off: Watch on the rest", [await see(pg, "#filmView"), await pg.get_attribute("#lvFilm", "aria-label")], [False, "Watch your set"])
        await pg.screenshot(path=str(OUT/"film-4.png")); await pg.click("#lvFilm"); await pg.click("#fvSave"); await pg.wait_for_timeout(300); sh = await pg.evaluate("SHARED")
        ok("saved with its name", [sh[0].startswith(f"{name}, front, set "), sh[1] > 1000], [True, True]); ok("the rest waits for the phone's menu, then goes on", [await pg.evaluate("RAN"), await ev("return P.run")], [False, True])
        ok("and it's gone", [await see(pg, "#filmView"), await see(pg, "#lvFilm")], [False, False]); ok("no errors", errs, [])

        # a clip still open when the rest is nearly over
        async def film(sel):
            await ev(sel); await pg.wait_for_timeout(200); await pg.click("#lvFilm"); await pg.wait_for_timeout(900); await pg.click("#fvGo"); await pg.wait_for_timeout(200)
            await ev("P.t=P.steps[P.i].seq[0].t-.8"); await pg.wait_for_timeout(1800); await ev(fast % ".2"); await pg.wait_for_selector("#sheet:not([hidden])")
            await pg.click("#shFeel button >> nth=2"); await pg.click("#shNext button"); await pg.wait_for_timeout(900)
        await film(to); ok("another one", await see(pg, "#filmView")); await ev(fast % "4"); await pg.wait_for_timeout(600)
        ok("out of the way before the next set", [await see(pg, "#filmView"), await ev("return P.run")], [False, True])
        await pg.click("#lvFilm"); await pg.wait_for_timeout(100)
        # the last set: no rest after it
        last = "let k=-1; P.steps.forEach((s,i)=>{ if (s.unit) k=i; }); X.go(k); P.gap=0;"
        await film(last); st0 = await ev("return [P.steps[P.i].unit||null, P.run]"); ok("after the last set: it comes up, and the clock waits", [await see(pg, "#filmView"), st0], [True, [None, False]])
        await pg.click("#fvDrop"); await pg.wait_for_timeout(200); ok("thrown away: on with the session", [await see(pg, "#filmView"), await ev("return P.run")], [False, True])
        # over with one unwatched (the one put off above)
        await ev("X.finish(false)"); await pg.wait_for_timeout(500); ok("the session over: the one left comes up, to keep or not", [await see(pg, "#filmView"), await see(pg, "#fvX"), await see(pg, "#done")], [True, False, True])
        await pg.click("#fvDrop"); await pg.wait_for_timeout(200); ok("then the done screen", [await see(pg, "#filmView"), await pg.is_visible("#done")], [False, True]); ok("no errors", errs, []); await pg.context.close()

        # left halfway: Back, and out of sight
        pg, errs, ev = await opened("strength", "gym"); await ev(to); await pg.wait_for_timeout(200)
        await pg.click("#lvFilm"); await pg.wait_for_timeout(900); await pg.click("#fvGo"); await ev("P.t=P.steps[P.i].seq[0].t-.8"); await pg.wait_for_timeout(1500)
        await ev("Object.defineProperty(document,'hidden',{get:()=>true,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(500)
        ok("out of sight: stops, camera off, the clip kept", [await live(pg), await ev("return P.steps[P.i].unit!=null")], [0, True])
        await ev("Object.defineProperty(document,'hidden',{get:()=>false,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))"); await ev(fast % ".2"); await pg.wait_for_selector("#sheet:not([hidden])"); await pg.click("#shFeel button >> nth=2"); await pg.click("#shNext button"); await pg.wait_for_timeout(700)
        ok("and it's there on the rest", await see(pg, "#filmView")); ok("no errors", errs, []); await pg.context.close(); await b.close()

        b = await p.chromium.launch(); pg, errs, ev = await opened("strength", "home"); await pg.evaluate("void(navigator.mediaDevices.getUserMedia=async()=>{ throw new DOMException('no','NotAllowedError'); })")
        await ev(to); await pg.wait_for_timeout(200); await pg.click("#lvFilm"); await pg.wait_for_timeout(500)
        ok("refused: it says so, and can't start", [(await pg.inner_text("#fvNote")).startswith("The camera is off"), await pg.is_disabled("#fvGo")], [True, True])
        await pg.click("#fvX"); ok("and the set goes on", await ev("return P.run")); ok("no errors", errs, []); await b.close()
    sys.exit(1 if bad else 0)
asyncio.run(main())

"""The set sheet and Swap: what gets logged, 0 reps, swapping on a set and on a rest, and a session picked back up
after the phone kills the app.   python3 tools/test/lifting.py"""
import asyncio, sys
from lib import page, state
from playwright.async_api import async_playwright
bad = []
def ok(what, got, want=True):
    print("ok  " if got == want else "FAIL", what, "" if got == want else f"{got!r}, wanted {want!r}"); got == want or bad.append(what)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg, errs, ev = await page(b, state("strength", "gym", eq={"machines": True, "bench": True}, lifts={"Leg press": 300}))
        tap = lambda t: pg.click(f'#shNext button:has-text("{t}")')
        sets = lambda: ev("return St.st.sets.map(r=>[r.exercise,+r.reps_or_seconds,+r.load,r.RIR])")
        now = lambda k=0: ev(f"return P.steps[P.i+{k}].name")
        await pg.click("#startBtn"); await pg.wait_for_timeout(300)
        await ev("X.go(P.steps.findIndex(s=>s.name==='Leg press')); P.gap=0; P.t=P.steps[P.i].dur-.2"); await pg.wait_for_selector("#sheet:not([hidden])")
        n = await ev("return P.steps[P.i].reps")
        await pg.click('#shRepsDn'); await pg.click('[data-for=shTrackIn][data-step="5"]'); await pg.click("#shFeel button >> nth=3")
        ok("a set logs what the sheet says", await sets(), [["Leg press", n-1, 305, 3]])
        await pg.fill("#shRepsIn", "0"); ok("0 reps logs nothing", await sets(), [])
        await pg.fill("#shRepsIn", "8"); ok("and it comes back", (await sets())[0][:3], ["Leg press", 8, 305])
        await tap("Next"); await pg.wait_for_timeout(300); ok("a rest follows", await ev("return !!P.steps[P.i].isRest"))
        was = await now(1); await pg.click("#lvSwap"); await pg.click("#shNext button >> nth=0"); await pg.wait_for_timeout(300)
        ok("Swap on a rest changes the next lift and the rest goes on", [await now(1) != was, await ev("return !!P.steps[P.i].isRest")], [True, True])
        gone = await now(1); await pg.click("#lvSwap"); await tap("Skip it"); await pg.wait_for_timeout(300)
        ok("Skip it drops it for the day", await ev(f"return P.steps.slice(P.i).some(s=>s.name==={gone!r})"), False)
        await pg.wait_for_timeout(3500); await pg.reload(); await pg.wait_for_timeout(600); await pg.click("#startBtn"); await pg.wait_for_timeout(500)
        ok("picked back up with the same changes", await ev(f"return P.steps.slice(P.i).some(s=>s.name==={gone!r})"), False)
        await ev("X.go(P.steps.findIndex((s,i)=>i>P.i&&s.isRest))"); r0 = await ev("return [P.i, P.steps[P.i].dur]"); await pg.wait_for_timeout(1200)
        ok("a rest has +15s where the sound button was", [await pg.is_visible("#pMore"), await pg.is_visible("#pSound")], [True, False])
        await pg.click("#pMore"); await pg.click("#pMore"); ok("two taps: 30 more seconds, and it's still running", await ev("return [P.steps[P.i].dur, P.run]"), [r0[1]+30, True])
        k = await pg.evaluate("document.querySelector('#lvRing')._ring.k"); await pg.wait_for_timeout(700); ok("the ring goes on, never back", await pg.evaluate("document.querySelector('#lvRing')._ring.k") > k)
        await pg.wait_for_timeout(3300); await pg.reload(); await pg.wait_for_timeout(600); await pg.click("#startBtn"); await pg.wait_for_timeout(500)
        ok("kept when the phone kills the app", await ev("return [P.i, P.steps[P.i].dur]"), [r0[0], r0[1]+30])
        await ev("X.go(P.i-1)"); await pg.wait_for_timeout(200)
        await pg.click("#lvSwap"); await tap("Done lifting"); await tap("Tap again"); await pg.wait_for_timeout(400)
        ok("Done lifting ends the lifts", await ev("return P.steps.slice(P.i).some(s=>s.unit)"), False); ok("no errors", errs, []); await b.close()
    sys.exit(1 if bad else 0)
asyncio.run(main())

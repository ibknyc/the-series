"""Runs whole sessions start to finish, skipping the clock ahead: every step, sheet and the finish.
  python3 tools/test/sessions.py            all of them (about 5 minutes)
  python3 tools/test/sessions.py gym quick  the ones whose name starts with these"""
import asyncio, sys
from lib import page, state, T
from playwright.async_api import async_playwright
GYM = {"machines": True, "bench": True, "rower": True, "arc": True}
CASES = {
  "gym strength": state("strength", "gym", eq=GYM),
  "home strength": state("strength", "home", rec="yellow", dbOn=False),
  "home full": state("full", "home", rec="yellow", eq={"peloton": False}),
  "home yoga": state("yoga", "home", rec="yellow"),
  "mix": state("mix", "home"),
  "stair 4x4": state("cardio", "home", pick="x4", cMode="stair4x4"),
  "peloton 4x4": state("cardio", "home", pick="peloton", cMode="peloton", pel={"kind": "x4", "mins": 43}, pelDay=T, ftp=200, eq={"peloton": True}),
  **{f"quick {k} {m}": (state("strength", "gym"), i, j) for j, m in enumerate((5, 10)) for i, k in enumerate(("circuit", "capoeira", "loosen"))},
}
RIDE = {"home strength", "mix", "peloton 4x4"}   # these take the ride before the stretches
async def run(b, name, case):
    st, *quick = case if isinstance(case, tuple) else (case,)
    pg, errs, ev = await page(b, st); pg.set_default_timeout(4000)
    if quick: await pg.click(f"#quickMins button >> nth={quick[1]}"); await pg.click(f"#quickPicks button >> nth={quick[0]}")
    else: await pg.click("#startBtn")
    await pg.wait_for_timeout(300); done = False
    for _ in range(500):
        if await pg.evaluate("document.getElementById('player').hidden"): done = True; break
        if await pg.is_visible("#sheet"):
            if name in RIDE and await pg.locator('#shNext button', has_text='Ride first').count(): await pg.click('#shNext button:has-text("Ride first")'); await pg.wait_for_timeout(120); continue
            await pg.evaluate("(()=>{const f=document.getElementById('shBestIn'); if (f && f.offsetParent && !f.value) f.value='6'; (document.querySelector('#shNext .primary')||document.querySelector('#shNext button')).click();})()")
            await pg.wait_for_timeout(120); continue
        i = await ev("P.gap=0; const s=P.steps[P.i]; P.t = s.lap ? (s.target||60)+5 : Math.max(P.t, s.dur-.2); return P.i")
        await pg.wait_for_timeout(260)
        if await ev("return P.i") == i and await ev("const s=P.steps[P.i]; return !!(s.lap||s.mach||s.unit)"):
            for _ in range(2):   # some legs ask twice
                if await pg.is_hidden("#sheet") and await pg.is_visible("#player"): await pg.evaluate("document.getElementById('pSkip').click()"); await pg.wait_for_timeout(120)
    log = await ev("return [St.st.log.map(l=>l.t+' '+l.done), St.st.sets.length, St.st.cardio.length]")
    rode = await ev("return St.st.cardio.filter(r=>r.segment==='Cool-down ride' && r.part==='cooldown').length")
    ok = done and not errs and len(log[0]) == 1 and rode == (name in RIDE)
    print("ok  " if ok else "FAIL", name, log, errs, "" if done else await ev("return 'stuck at '+P.steps[P.i].name"), flush=True)
    await pg.context.close(); return ok
async def main():
    pick = [n for n in CASES if not sys.argv[1:] or any(n.startswith(a) for a in sys.argv[1:])]
    if not pick: sys.exit("no session starts with that. There are: "+", ".join(CASES))
    async with async_playwright() as p:
        b = await p.chromium.launch(); r = [await run(b, n, CASES[n]) for n in pick]; await b.close()
    print(f"{sum(r)} of {len(r)} finished clean"); sys.exit(0 if all(r) else 1)
asyncio.run(main())

"""Dumbbells off, by the real switches: the plan on Today changes at once and the session that starts has none.
   python3 tools/test/nodb.py"""
import asyncio, sys
from lib import page, state
from playwright.async_api import async_playwright
bad = []
def ok(what, got, want=True):
    print("ok  " if got == want else "FAIL", what, "" if got == want else f"{got!r}, wanted {want!r}"); got == want or bad.append(what)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for loc in ("home", "gym"):
            for kind in ("full", "strength"):
                pg, errs, ev = await page(b, state(kind, loc, eq={"machines": True, "bench": True, "bar": True}, dbOn=True))
                used = lambda: ev("return P.steps.filter(s=>s.db).map(s=>s.name)")
                plan = lambda: pg.evaluate("document.querySelector('#planBlocks').textContent")
                was = await plan()
                if loc == "home": await pg.evaluate("document.querySelector('#dbOn').click()")
                else: await pg.evaluate("[...document.querySelectorAll('button,label')].find(e=>/^Bench \\+ dumbbells/.test(e.textContent.trim())).click()")
                await pg.wait_for_timeout(200)
                now = await plan(); ok(f"{loc} {kind}: the plan changes with the switch", now != was and "umbbell" not in now)
                await pg.click("#startBtn"); await pg.wait_for_timeout(300)
                ok(f"{loc} {kind}: no dumbbells in the session", await used(), []); ok(f"{loc} {kind}: it still lifts", await ev("return P.steps.some(s=>s.unit)")); ok("no errors", errs, [])
                await pg.close()
        await b.close()
    sys.exit(1 if bad else 0)
asyncio.run(main())

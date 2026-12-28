"""Workout A or B: both to pick from at home and at the gym, tapping one changes the plan, the session that starts is
that one, and next time it's the other, whichever you did.   python3 tools/test/ab.py"""
import asyncio, sys
from lib import page, state, no_sheet, OUT
from playwright.async_api import async_playwright
bad = []
def ok(what, got, want=True):
    print("ok  " if got == want else "FAIL", what, "" if got == want else f"{got!r}, wanted {want!r}"); got == want or bad.append(what)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        on = lambda pg: pg.evaluate("document.querySelector('#abSeg [aria-pressed=true]')?.textContent")
        plan = lambda pg: pg.evaluate("[...document.querySelectorAll('.lifts li>span')].map(e=>e.textContent).join()")
        for loc in ("home", "gym"):
            for kind in ("strength", "full"):
                for tap in (None, "B"):
                    pg, errs, ev = await page(b, state(kind, loc, eq={"machines": True, "bench": True, "bar": True}))
                    n = f"{loc} {kind}{', tapped B' if tap else ''}: "
                    ok(n+"both show, A first", [await pg.is_visible("#abSeg"), await on(pg)], [True, "A"])
                    was = await plan(pg)
                    if tap: await pg.click("#abSeg button >> nth=1"); ok(n+"the plan changes", await plan(pg) != was)
                    did = await on(pg); shown = await plan(pg)
                    if tap and kind == "strength": await pg.locator("#abSeg").scroll_into_view_if_needed(); await pg.screenshot(path=str(OUT/f"ab-{loc}.png"))
                    await pg.click("#startBtn"); await pg.wait_for_timeout(300)
                    lifts = await ev("return [...new Set(P.steps.filter(s=>s.unit).map(s=>s.name))]")
                    ok(n+"the session is the one shown", all(x in shown for x in lifts) and len(lifts) > 3)
                    await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_timeout(500); await pg.click("#startBtn"); await pg.wait_for_timeout(300)
                    ok(n+"picked back up the same", await ev("return [...new Set(P.steps.filter(s=>s.unit).map(s=>s.name))]"), lifts)
                    await ev("X.finish(false)"); await pg.wait_for_timeout(300)
                    await pg.reload(); await pg.wait_for_timeout(500)
                    ok(n+"next time, the other", await on(pg), "B" if did == "A" else "A"); ok("no errors", errs, []); await pg.close()
        for typ, loc, o in (("yoga", "home", {}), ("strength", "home", {"phase": 1}), ("strength", "home", {"rec": "red", "recOv": None}), ("cardio", "gym", {"pick": "cardio"})):
            pg, errs, ev = await page(b, state(typ, loc, **o)); ok(f"no A or B: {typ} {loc} {o}", await pg.is_visible("#abSeg"), await ev("return false")); await pg.close()
        await b.close()
    sys.exit(1 if bad else 0)
asyncio.run(main())

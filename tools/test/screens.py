"""One picture of the main screens side by side, to look at before a push: tools/test/out/screens.png
  python3 tools/test/screens.py"""
import asyncio
from lib import page, state, history, no_sheet, OUT, PHONE
from playwright.async_api import async_playwright
from PIL import Image
async def main():
    names = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def shot(pg, n, full=False):
            await pg.wait_for_timeout(500)
            if full: await pg.set_viewport_size({"width": 393, "height": min(1500, max(734, await pg.evaluate("document.documentElement.scrollHeight")))}); await pg.wait_for_timeout(150)
            await pg.screenshot(path=OUT/f"{n}.png"); await pg.set_viewport_size(PHONE); names.append(n)
        pg, errs, ev = await page(b, state("strength", "gym", eq={"machines": True, "bench": True}, **history()))
        tab = lambda t: pg.evaluate("t=>[...document.querySelectorAll('#tabs button')].find(b=>b.innerText.includes(t)).click()", t)
        await shot(pg, "today", True)
        for t in ("Progress", "Settings"): await tab(t); await shot(pg, t.lower(), True)
        await tab("Today"); await pg.click("#startBtn"); await pg.wait_for_timeout(300)
        async def at(q, t): await ev(f"const i=P.steps.findIndex(s=>{q}); if(i<0) throw new Error('no step'); X.go(i); P.gap=0; P.t={t}"); await no_sheet(pg)
        await at("s.name==='Leg press'", 20); await shot(pg, "set")
        await pg.click("#lvSwap"); await shot(pg, "swap"); await pg.click("#shX")
        await pg.click("#pSkip"); await shot(pg, "after_set"); await pg.click("#shFeel button >> nth=2"); await pg.click("#shNext .primary"); await shot(pg, "rest")
        await ev("P.startedAt=Date.now()-9e5; X.finish(true)"); await shot(pg, "finish"); print("gym:", errs)
        pg, errs, ev = await page(b, state("strength", "gym")); await pg.click("#quickPicks button >> nth=2"); await pg.wait_for_timeout(200)
        await ev("X.go(2); P.gap=0; P.t=7.5"); await shot(pg, "flow"); print("flow:", errs)
        pg, errs, ev = await page(b, state("cardio", "home", pick="x4", cMode="stair4x4")); await pg.click("#startBtn"); await pg.wait_for_timeout(300)
        await no_sheet(pg); await ev("X.go(P.steps.findIndex(s=>s.name==='Hill circuit')); P.t=60"); await no_sheet(pg); await shot(pg, "stairs"); print("stairs:", errs); await b.close()
    im = [Image.open(OUT/f"{n}.png").convert("RGB") for n in names]; im = [i.resize((393, i.height*393//i.width)) for i in im]
    o = Image.new("RGB", (400*len(im), max(i.height for i in im)), "white")
    for k, i in enumerate(im): o.paste(i, (400*k, 0))
    o.save(OUT/"screens.png"); print("screens.png:", ", ".join(names))
asyncio.run(main())

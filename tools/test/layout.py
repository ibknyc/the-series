"""Steps through four sessions and checks the player's layout on the phone's size: the ring is one size and in one
place on every pose, and on every set and rest; no text runs into the line under it; no figure is cut off.
  python3 tools/test/layout.py"""
import asyncio, sys
from lib import page, state, no_sheet
from playwright.async_api import async_playwright
JS = """async()=>{const {P}=await import('/js/player/state.js'), S=await import('/js/player/session.js'), D=await import('/js/player/sheet.js');
  const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))), box=q=>document.querySelector(q).getBoundingClientRect();
  const o={pose:{},lift:{},over:[],cut:[]};
  for (let i=0;i<P.steps.length;i++){ S.go(i); D.sheetShow(false); P.gap=0; const s=P.steps[i], seen=new Set(); let c=0;
    for (const q of s.seq){ const at=c; c+=q.t; if (seen.has(q.label) || seen.size>14) continue; seen.add(q.label); P.t=at+.05; await frame();
      const cl=document.querySelector('#player').classList; if (cl.contains('run')) continue;
      const lift=cl.contains('lift'), g=box(lift?'#lvRing':'#pRing'), k=Math.round(g.width)+' wide at '+Math.round(g.top);
      const m=o[lift?'lift':'pose']; (m[k]=m[k]||[]).push(s.name);
      if (!lift && box('.pinfo').bottom>box('.pnext').top+9) o.over.push(s.name+', '+q.label); }
    await new Promise(r=>setTimeout(r,350));
    const f=box('#fig'), h=document.querySelectorAll('#nearSide .bod')[2]; if (h && f.height){ const b=h.getBoundingClientRect(); if (Math.max(f.top-b.top,b.bottom-f.bottom)>3) o.cut.push(s.name); } }
  return o;}"""
async def main():
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for typ, loc in (("full", "home"), ("strength", "gym"), ("mix", "home"), ("yoga", "home")):
            pg, errs, ev = await page(b, state(typ, loc, eq={"machines": True, "bench": True})); await pg.click("#startBtn"); await pg.wait_for_timeout(300)
            r = await pg.evaluate(JS)
            for view in ("pose", "lift"):
                w = [tuple(map(int, k.split(" wide at "))) for k in r[view]]
                if w and (max(x[0] for x in w)-min(x[0] for x in w) > 4 or max(x[1] for x in w)-min(x[1] for x in w) > 4): bad += 1; print("FAIL the ring moves:", {k: v[:3] for k, v in r[view].items()})
            for k, what in (("over", "text runs over"), ("cut", "figure cut off")):
                if r[k]: bad += 1; print("FAIL", what+":", sorted(set(r[k])))
            if errs: bad += 1; print("FAIL", errs)
            print(typ, loc, "rings:", list(r["pose"]), list(r["lift"]), flush=True); await pg.context.close()
        await b.close()
    print("layout ok" if not bad else f"{bad} problems"); sys.exit(1 if bad else 0)
asyncio.run(main())

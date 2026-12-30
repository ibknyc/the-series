"""The clock and its sounds, on made-up sessions with the sound on: the ring only goes clockwise and starts a new lap
for each phase; halfway sounds once a set, halfway, and never in yoga's flow or capoeira; the breath line goes round once
a breath, in and out by turns at one pace; priming the sounds neither cuts off the first ticks nor bunches them up; and a phone
that stalls in plain view picks up where it stopped, while time out of sight is caught up.   python3 tools/test/clock.py"""
import asyncio, sys
from lib import page, state, OUT
from playwright.async_api import async_playwright
bad = []
def ok(what, got, want=True):
    print("ok  " if got == want else "FAIL", what, "" if got == want else f"{got!r}, wanted {want!r}"); got == want or bad.append(what)
# which cue an <audio> holds is told by its length; every start and stop that can be heard is written down
SPY = """()=>{ window.H=[]; const pl=HTMLMediaElement.prototype.play, pa=HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.play=function(){ const m=this.muted; if (!m) H.push(['play',+this.duration.toFixed(2),performance.now()]); return pl.call(this); };
  HTMLMediaElement.prototype.pause=function(){ if (!this.muted) H.push(['pause',+this.duration.toFixed(2),performance.now()]); return pa.call(this); }; }"""
TICK, COUNT, GO, HALF, BREATH = .13, 1.425, .54, .69, 4.24
near = lambda a, b: abs(a-b) < .015
# the ring, read every frame: [lap id's phase, how far round, how far the breath line is]
WATCH = """(ms)=>new Promise(done=>{ const o=[], t0=performance.now(); const f=()=>{ const lift=document.querySelector('#player').classList.contains('lift');
  const r=document.querySelector(lift?'#lvRing':'#pRing')._ring; o.push([r.lap, +r.k.toFixed(4), +r.in.toFixed(4), +r.out.toFixed(4), r.half]);
  performance.now()-t0<ms ? requestAnimationFrame(f) : done(o); }; f(); }).then(o=>o.filter(x=>x[0]))"""
def forward(fr, k=1, key=0): return all(b[k] >= a[k]-1e-4 for a, b in zip(fr, fr[1:]) if a[key] == b[key])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        gym = lambda: page(b, state("strength", "gym", sound=1, eq={"machines": True, "bench": True}))
        heard = lambda pg: pg.evaluate("H.filter(x=>x[0]==='play').map(x=>x[1])")

        pg, errs, ev = await gym(); await pg.evaluate(SPY)
        await pg.evaluate("document.querySelector('#testSnd').click()"); await pg.wait_for_timeout(16500)
        h = await pg.evaluate("H"); lens = [x[1] for x in h if x[0] == "play"]
        ok("Test sound plays all six", len(lens), 6); ok("starting with the 3-2-1", near(lens[0], COUNT))
        ok("and nothing stops one that's playing", [x for x in h if x[0] == "pause"], [])

        await pg.evaluate("document.querySelector('#startBtn').click()"); await pg.wait_for_timeout(300)
        await ev("X.go(P.steps.findIndex(s=>s.name==='Leg press')); P.gap=0; P.t=0; window.lead=P.steps[P.i].seq[0].t"); await pg.evaluate("H.length=0")
        lead = await pg.evaluate("lead"); fr = await pg.evaluate(WATCH, (lead+2)*1000)
        ids = list(dict.fromkeys(x[0].split(".")[1] for x in fr)); ok("a set: a lap for the count, then one for the work", ids, ["count", "work"])
        ok("and neither goes back", forward(fr)); ok("the count runs its lap out", max(x[1] for x in fr if "count" in x[0]) > .97)
        await pg.screenshot(path=str(OUT/"ring-set.png"))
        h = await heard(pg); ok("the 3-2-1 as one sound, no lone ticks, and GO", [sum(near(x, COUNT) for x in h), sum(near(x, TICK) for x in h), sum(near(x, GO) for x in h)], [1, 0, 1])
        await pg.evaluate("H.length=0"); mid = await ev("const s=P.steps[P.i], l=s.seq[0].t, m=l+(s.dur-l)/2; P.t=m-.6; return m")
        await pg.wait_for_timeout(400); early = await heard(pg); await pg.wait_for_timeout(900); late = await heard(pg)
        ok("halfway: not before", [x for x in early if near(x, HALF)], []); ok("once, on time", len([x for x in late if near(x, HALF)]), 1)
        # a rest, then the next set's count in
        await ev("const i=P.steps.findIndex(s=>s.isRest&&s.dur>5); X.go(i>0?i:P.i+1); document.querySelector('#sheet').hidden=true; P.sheet=false; P.gap=0; P.t=P.steps[P.i].dur-1.5")
        fr = await pg.evaluate(WATCH, 3200); ids = list(dict.fromkeys(x[0].split(".")[1] for x in fr)); ok("a rest leads into the count", ids[-2:], ["rest", "count"]); ok("still never back", forward(fr))
        await pg.screenshot(path=str(OUT/"ring-count.png")); ok("no errors", errs, []); await pg.context.close()

        pg, errs, ev = await page(b, state("yoga", "home", sound=1)); await pg.evaluate(SPY); await pg.click("#startBtn"); await pg.wait_for_timeout(1200)
        await ev("H.length=0; X.go(P.steps.findIndex(s=>/^Sun/.test(s.name)||s.seq.some(q=>/^Inhale/.test(q.label)))); P.gap=0; P.t=0")
        fr = await pg.evaluate(WATCH, 19000); flow = [x for x in fr if x[4]]
        ok("the breath line goes forward, in and out", [forward(flow, 2, 4), forward(flow, 3, 4)], [True, True]); ok("through several halves", len({x[4] for x in flow}) >= 3)
        await pg.screenshot(path=str(OUT/"ring-breath.png")); h = await heard(pg)
        ok("a long note for each half", sum(near(x, BREATH) for x in h) >= 3); ok("no halfway in a flow", [x for x in h if near(x, HALF)], []); ok("no errors", errs, []); await pg.context.close()

        # Start, on a phone whose sounds take 0.7 s to wake; then a stall, and time away
        pg, errs, ev = await page(b, state("yoga", "home", sound=1))
        await pg.evaluate("()=>{ const pl=HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play=function(){ const p=pl.call(this); return this.muted ? p.then(()=>new Promise(r=>setTimeout(r,700))) : p; }; }"); await pg.evaluate(SPY)
        await pg.click("#startBtn"); await pg.wait_for_timeout(4500)
        t = await pg.evaluate("H.filter(x=>x[0]==='play'&&Math.abs(x[1]-1.425)<.015).map(x=>x[2])"); cut = await pg.evaluate("H.filter(x=>x[0]==='pause'&&Math.abs(x[1]-1.425)<.015).length")
        ok("sounds slow to wake: the 3-2-1 plays once, and nothing cuts it", [len(t), cut], [1, 0])
        t0 = await ev("return P.t"); await pg.evaluate("()=>{ const e=Date.now()+5000; while (Date.now()<e); }"); await pg.wait_for_timeout(300); t1 = await ev("return P.t")
        ok("a 5 s stall in plain view doesn't skip ahead", t1-t0 < 1.5); ok("and is written down", (await ev("return X.lastStall()"))["step"], "Box breathing")
        t0 = await ev("return P.t"); await ev("P.hid=true; const e=Date.now()+5000; while (Date.now()<e);"); await pg.wait_for_timeout(300); t1 = await ev("return P.t")
        ok("time out of sight is caught up", t1-t0 > 4.5)
        await pg.evaluate("()=>{ window.raf=requestAnimationFrame; window.requestAnimationFrame=()=>0; }"); await pg.wait_for_timeout(500); t0 = await ev("return P.t"); await pg.wait_for_timeout(4000); t1 = await ev("return P.t")
        ok("no frames from the phone: the clock still moves", t1-t0 > 1.5); ok("no errors", errs, []); await pg.context.close()

        pg, errs, ev = await page(b, state("full", "home"))
        r = await pg.evaluate("""async()=>{ const {build}=await import('/js/engine/build.js'), {breathAt}=await import('/js/player/breath.js'), bad=new Set();
          for (const phase of [1,2,3,4]) for (const type of ['full','yoga','mix','strength']) for (const rec of ['green','red']){ let was=0;
            for (const s of build({phase,rec,type,loc:'home',eq:{},W:{heavy:30,light:25},dbOn:true,ab:0,homeAb:0,gymN:1,mixN:1,hangT:35,coolN:0})){
              if (!['flow','standing'].includes(s.block)){ was=0; continue; }
              for (const q of s.seq){ if (/^(Push-up|Squat) |^Switch sides/.test(q.label)) continue; const a=breathAt(q,0), z=breathAt(q,q.t-.01);
                if (!a) bad.add('silent: '+q.label); else { if (a.dir===was) bad.add('twice: '+q.label); if (Math.abs(a.secs-5.6)>.001) bad.add('pace: '+q.label); was=z.dir; } } } }
          return [...bad]; }""")
        ok("every flow and standing pose: in and out by turns, 4.6 s each and a still second", r, [])
        r = await pg.evaluate("""async()=>{ const {build}=await import('/js/engine/build.js'), {halfAt}=await import('/js/engine/steps.js'), o={};
          for (const type of ['full','yoga','strength','mix','cardio']) for (const loc of ['home','gym']) build({phase:3,rec:'green',type,loc,eq:{bar:1,machines:1,bench:1},W:{heavy:30,light:25,gymHeavy:40,gymLight:30},dbOn:true,ab:0,homeAb:0,gymN:1,mixN:1,hangT:35,coolN:0})
            .forEach(s=>{ const k=s.isRest?'rest':s.block; (o[k]=o[k]||new Set()).add(halfAt(s)===null?'none':'half'); }); return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,[...v].sort().join()])); }""")
        ok("every lift has a halfway", r.get("strength"), "half"); ok("rests, flow and capoeira have none", [r.get(k, "none") for k in ("rest", "flow", "standing", "capoeira", "cardio")], ["none"]*5)
        print("    by block:", r); await b.close()
    print("clock ok" if not bad else f"{len(bad)} problems"); sys.exit(1 if bad else 0)
asyncio.run(main())

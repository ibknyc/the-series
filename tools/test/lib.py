"""What every browser test shares: a server on the repo, a phone-sized page with made-up saved data, and a few
handles on the running app. Nothing here is real training data: keep it that way, the repo is public.
  pip install playwright pillow && playwright install chromium"""
import datetime, functools, http.server, pathlib, threading
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(__file__).parent / "out"; OUT.mkdir(exist_ok=True)   # screenshots; not committed
T = datetime.date.today().isoformat()
D = lambda n: (datetime.date.today()-datetime.timedelta(days=n)).isoformat()

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}"

# his phone: 393 wide; the home-screen app's own area is about 734 high (iOS keeps the rest)
PHONE = {"width": 393, "height": 734}

def state(typ, loc, **o):
    """saved data with today's pick made. o adds or replaces."""
    return {"phase": 3, "rec": "green", "type": typ, "loc": loc, "locOv": {"d": T, "loc": loc}, "pick": {"d": T, "id": o.pop("pick", typ), "loc": loc, "auto": False},
            "dbOn": True, "backedUp": T, "sound": 2, "log": [], "sets": [], "cardio": [], **o}

def history():
    """two months of made-up sessions, for the charts and the suggestions"""
    log = [{"id": f"x{n}", "d": D(n), "start": "08:00", "end": "09:00", "t": ["strength", "yoga", "cardio"][i % 3], "p": 3, "r": "green", "loc": "gym", "m": 50, "done": "full", "z45": [0, 2, 6][i % 3]} for i, n in enumerate(range(60, 1, -3))]
    lifts = [("Leg press", 100), ("Lat pulldown", 60), ("Dumbbell bench press", 20)]
    sets = [{"session_id": l["id"], "date": l["d"], "exercise": e, "block": "main", "set_no": 1, "reps_or_seconds": 10, "measure": "reps", "load": w+k*5, "RIR": 2}
            for k, l in enumerate([x for x in log if x["t"] == "strength"]) for e, w in lifts]
    return {"log": log, "sets": sets, "body": [{"d": D(20), "waist": 36, "weight": 170}, {"d": D(6), "waist": 35.5, "weight": 169}],
            "recovery": [{"d": D(n), "score": 60, "hrv": 50+n % 9, "rhr": 55-n % 4} for n in range(50)], "ftp": 200, "ftpDate": D(3)}

async def page(b, st, size=PHONE):
    """-> page, errors, ev. ev(js) runs with P (the session's state), X (player/session.js), St (store.js)."""
    ctx = await b.new_context(viewport=size, device_scale_factor=2, service_workers="block", is_mobile=True, has_touch=True)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and errs.append(m.text))
    await pg.route("https://**", lambda r: r.abort())
    await pg.goto(URL+"/")
    await pg.evaluate("s=>{localStorage.clear();localStorage.setItem('the-series-v1', JSON.stringify(s))}", st)
    await pg.reload(); await pg.wait_for_timeout(600)
    ev = lambda js: pg.evaluate("(async()=>{const S=await import('/js/player/state.js'), X=await import('/js/player/session.js'), St=await import('/js/store.js'); const P=S.P; "+js+"})()")
    return pg, errs, ev

async def no_sheet(pg): await pg.evaluate("import('/js/player/sheet.js').then(m=>m.sheetShow(false))")

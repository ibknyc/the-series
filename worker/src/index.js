/* The Series: WHOOP sync. A Cloudflare Worker between the app and WHOOP's API.

   WHOOP's sign-in needs a secret that can't live in the app (the app is public files on GitHub Pages),
   so the secret, and the tokens WHOOP hands back, live here. The app asks this Worker for your workouts
   and nothing else.

   Who may ask: each device running the app makes itself a random key. A key is registered by signing in
   to WHOOP from that device. The first WHOOP account to sign in owns this Worker; after that only the
   same WHOOP account can register another device.

   Routes
     GET /connect?key=K          start the WHOOP sign-in for device key K
     GET /callback               WHOOP sends you back here: saves the tokens, registers K, says done
     GET /status                 (device key) is WHOOP connected
     GET /workouts?start=&end=   (device key) your WHOOP workouts in that window, ISO dates
     GET /recovery[?start=]      (device key) your last few WHOOP recoveries, newest first; every one since start
     GET /privacy                what this stores
   A device key goes in the Authorization header: "Bearer K".

   Settings (wrangler.toml and the Cloudflare dashboard)
     WHOOP_CLIENT_ID                        WHOOP's id for this app (not secret)
     WHOOP_CLIENT_SECRET                    a secret, from WHOOP's developer dashboard
     APP_ORIGIN                             where the app runs, for CORS: https://ibknyc.github.io
     APP_URL                                the app itself, linked from the "connected" page
     STORE                                  a KV namespace: the tokens, the owner, the device keys */

const WHOOP = "https://api.prod.whoop.com";
const AUTH = WHOOP + "/oauth/oauth2/auth", TOKEN = WHOOP + "/oauth/oauth2/token", API = WHOOP + "/developer";
const SCOPES = "offline read:workout read:profile read:recovery";
const MAX_DEVICES = 10, MAX_PAGES = 8;

/* ---------- small helpers ---------- */
const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {status, headers: {"Content-Type": "application/json", "Cache-Control": "no-store", ...headers}});
const page = (title, text, env, status = 200) => new Response(
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>` +
  `<body style="margin:0;background:#000;color:#f3f5f4;font:17px/1.5 system-ui,sans-serif"><main style="max-width:520px;margin:0 auto;padding:40px 20px">` +
  `<h1 style="font-size:26px;margin:0 0 12px">${title}</h1><p>${text}</p>` +
  (env && env.APP_URL ? `<p><a style="color:#ffb020" href="${env.APP_URL}">Back to The Series</a></p>` : "") + `</main></body>`,
  {status, headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store"}});
const randomId = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join(""); };
async function sha256(s){ const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join(""); }
const validKey = k => typeof k === "string" && /^[A-Za-z0-9_-]{32,128}$/.test(k);
const getJSON = async (env, k) => { const v = await env.STORE.get(k); return v ? JSON.parse(v) : null; };
const putJSON = (env, k, v, o) => env.STORE.put(k, JSON.stringify(v), o);

function cors(req, env){
  const o = req.headers.get("Origin");
  return o && o === env.APP_ORIGIN ? {"Access-Control-Allow-Origin": o, "Vary": "Origin"} : {"Vary": "Origin"};
}
async function deviceOk(req, env){
  const m = /^Bearer (.+)$/.exec(req.headers.get("Authorization") || "");
  if (!m || !validKey(m[1])) return false;
  return ((await getJSON(env, "devices")) || []).includes(await sha256(m[1]));
}

/* ---------- WHOOP tokens ---------- */
const clientId = env => String(env.WHOOP_CLIENT_ID || "").trim();
const clientSecret = env => String(env.WHOOP_CLIENT_SECRET || "").trim();
/* a secret copied off the dashboard's hidden display is just its row of stars */
const looksMasked = s => /^[*•●·]+$/.test(s);
/* The app's keys go in the form, as WHOOP's docs show; an OAuth server can instead want them in a Basic
   header, so if WHOOP says invalid_client the request is tried once that way. (A refused client is
   turned away before the code is looked at, so the code is still good for the second try.)
   invalidClient on the error = WHOOP didn't accept the keys: a setup problem, not a dead sign-in. */
async function tokenRequest(env, fields){
  const id = clientId(env), secret = clientSecret(env);
  const ways = [{headers: {}, body: {client_id: id, client_secret: secret, ...fields}},
    {headers: {Authorization: "Basic " + btoa(`${encodeURIComponent(id)}:${encodeURIComponent(secret)}`)}, body: fields}];
  let err;
  for (const w of ways){
    const r = await fetch(TOKEN, {method: "POST", headers: {"Content-Type": "application/x-www-form-urlencoded", ...w.headers}, body: new URLSearchParams(w.body)});
    /* scope: what the sign-in allowed, so /status can say whether recovery needs a reconnect. A refresh
       that doesn't say keeps what the sign-in allowed. */
    if (r.ok){ const t = await r.json(); return {access: t.access_token, refresh: t.refresh_token, exp: Date.now() + (t.expires_in || 3600) * 1000, ...(t.scope ? {scope: t.scope} : {})}; }
    const text = (await r.text()).slice(0, 200);
    err = Object.assign(new Error(`WHOOP token ${r.status}: ${text}`), {status: r.status, invalidClient: /invalid_client/.test(text)});
    if (!err.invalidClient) break;
  }
  throw err;
}
/* Each refresh replaces both tokens, so two at once would lose one: within this Worker, share one. */
let refreshing = null;
async function accessToken(env, force = false){
  const t = await getJSON(env, "tokens");
  if (!t) return null;
  if (!force && t.exp - 60000 > Date.now()) return t.access;
  if (!refreshing) refreshing = (async () => {
    try {
      const n = await tokenRequest(env, {grant_type: "refresh_token", refresh_token: t.refresh, scope: "offline"});
      /* a refresh grants what the sign-in did, but its answer may name less (just "offline"): keep the sign-in's
         scopes, so /status doesn't start saying recovery needs a reconnect */
      const scope = [...new Set([t.scope, n.scope].filter(Boolean).join(" ").split(" "))].filter(Boolean).join(" ");
      await putJSON(env, "tokens", {...n, ...(scope ? {scope} : {})});
      return n.access;
    } catch (e) {
      /* a refresh token WHOOP no longer accepts: sign in again. (Not when it's the app's keys WHOOP refused.) */
      if ((e.status === 400 || e.status === 401) && !e.invalidClient) { await env.STORE.delete("tokens"); return null; }
      throw e;
    } finally { refreshing = null; }
  })();
  return refreshing;
}
async function whoop(env, path){
  for (let attempt = 0; attempt < 2; attempt++){
    const tok = await accessToken(env, attempt > 0);
    if (!tok) return {reconnect: true};
    const r = await fetch(API + path, {headers: {Authorization: `Bearer ${tok}`}});
    if (r.status === 401 && attempt === 0) continue;
    if (!r.ok) throw new Error(`WHOOP ${path.split("?")[0]} ${r.status}`);
    return {data: await r.json()};
  }
  return {reconnect: true};
}

/* ---------- a workout, cut down to what the app uses ---------- */
const MS = ["zone_zero_milli", "zone_one_milli", "zone_two_milli", "zone_three_milli", "zone_four_milli", "zone_five_milli"];
function slim(w){
  const s = w.score || {}, z = s.zone_durations || {};
  return {id: w.id, start: w.start, end: w.end, tz: w.timezone_offset, sport: w.sport_name || "", state: w.score_state,
    strain: s.strain ?? null, avg: s.average_heart_rate ?? null, max: s.max_heart_rate ?? null, kj: s.kilojoule ?? null,
    zones: w.score ? MS.map(k => z[k] || 0) : null};
}

/* ---------- routes ---------- */
async function connect(url, env){
  if (!clientId(env) || !clientSecret(env)) return page("Not set up yet", "This server doesn't have WHOOP's app keys yet (WHOOP_CLIENT_ID, WHOOP_CLIENT_SECRET in Cloudflare). Try again once they're in.", env, 503);
  if (looksMasked(clientSecret(env))) return page("Not set up yet", "The WHOOP_CLIENT_SECRET saved in Cloudflare is the row of stars WHOOP shows, not the secret. In WHOOP's developer dashboard, reveal or copy the Client Secret and paste that into Cloudflare instead.", env, 503);
  const key = url.searchParams.get("key");
  if (!validKey(key)) return page("Can't connect", "Open WHOOP from The Series, under WHOOP on the home screen.", env, 400);
  const state = randomId(8);   /* WHOOP asks for eight characters */
  await putJSON(env, "state:" + state, {key}, {expirationTtl: 900});
  const q = new URLSearchParams({response_type: "code", client_id: clientId(env), redirect_uri: url.origin + "/callback", scope: SCOPES, state});
  return Response.redirect(`${AUTH}?${q}`, 302);
}
async function callback(url, env){
  const err = url.searchParams.get("error"), code = url.searchParams.get("code"), state = url.searchParams.get("state") || "";
  if (err) return page("WHOOP didn't connect", `WHOOP said: ${(url.searchParams.get("error_description") || err).replace(/[<>&]/g, "")}. Try again from The Series.`, env, 400);
  const pending = await getJSON(env, "state:" + state);
  if (!code || !pending) return page("That sign-in expired", "Start again from The Series.", env, 400);
  await env.STORE.delete("state:" + state);
  let t;
  try { t = await tokenRequest(env, {grant_type: "authorization_code", code, redirect_uri: url.origin + "/callback"}); }
  catch (e) {
    return e.invalidClient
      ? page("WHOOP didn't accept this server's keys", "WHOOP turned down the app's Client Secret. Copy it again from WHOOP's developer dashboard (the secret itself, not the stars) into WHOOP_CLIENT_SECRET in Cloudflare, then connect again from The Series.", env, 502)
      : page("WHOOP didn't connect", `WHOOP's sign-in failed (${e.status || "no answer"}). Try again from The Series.`, env, 502);
  }
  const who = await fetch(API + "/v2/user/profile/basic", {headers: {Authorization: `Bearer ${t.access}`}});
  if (!who.ok) return page("WHOOP didn't connect", `Couldn't read your WHOOP profile (${who.status}). Try again.`, env, 502);
  const me = String((await who.json()).user_id);
  const owner = await env.STORE.get("owner");
  if (owner && owner !== me) return page("This sync belongs to another WHOOP account", "Nothing was changed.", env, 403);
  if (!owner) await env.STORE.put("owner", me);
  await putJSON(env, "tokens", t);
  const devices = (await getJSON(env, "devices")) || [], h = await sha256(pending.key);
  if (!devices.includes(h)) await putJSON(env, "devices", [...devices, h].slice(-MAX_DEVICES));
  return page("WHOOP connected", "Go back to The Series. Your WHOOP numbers will fill in after each session.", env);
}
/* Recoveries, newest first: WHOOP scores one each morning from the night's sleep. The last few, or with
   ?start= every one since then (the app's first look, to fill in the sessions you've already logged).
   A sign-in from before recovery was asked for can't read them: 409 with rescope, and the app asks you to
   connect again. */
async function recoveries(url, env){
  let tok = await accessToken(env);
  if (!tok) return json({reconnect: true}, 409);
  const start = url.searchParams.get("start");
  if (start && isNaN(Date.parse(start))) return json({error: "start must be a date"}, 400);
  const recs = []; let next = "", fresh = false;
  for (let p = 0; p < (start ? MAX_PAGES : 1); p++){
    const q = new URLSearchParams({limit: start ? "25" : "5", ...(start ? {start} : {}), ...(next ? {nextToken: next} : {})});
    let r = await fetch(API + `/v2/recovery?${q}`, {headers: {Authorization: `Bearer ${tok}`}});
    /* 401: likely an access token that just ran out. Refresh once and ask again, as whoop() does. Still 401
       with a fresh token, or 403: the sign-in doesn't allow recovery. */
    if (r.status === 401 && !fresh){
      fresh = true; tok = await accessToken(env, true);
      if (!tok) return json({reconnect: true}, 409);
      r = await fetch(API + `/v2/recovery?${q}`, {headers: {Authorization: `Bearer ${tok}`}});
    }
    if (r.status === 401 || r.status === 403) return json({rescope: true}, 409);
    if (!r.ok) throw new Error(`WHOOP /v2/recovery ${r.status}`);
    const body = await r.json();
    recs.push(...(body.records || []).map(x => {
      const s = x.score || {};
      return {cycle: x.cycle_id, created: x.created_at, updated: x.updated_at, state: x.score_state,
        score: s.recovery_score ?? null, rhr: s.resting_heart_rate ?? null, hrv: s.hrv_rmssd_milli != null ? Math.round(s.hrv_rmssd_milli) : null,
        calibrating: !!s.user_calibrating};
    }));
    next = body.next_token || "";
    if (!next) break;
  }
  return json({recoveries: recs});
}
async function workouts(url, env){
  const start = url.searchParams.get("start"), end = url.searchParams.get("end");
  if (!start || isNaN(Date.parse(start)) || (end && isNaN(Date.parse(end)))) return json({error: "start and end must be dates"}, 400);
  const out = []; let next = "";
  for (let p = 0; p < MAX_PAGES; p++){
    const q = new URLSearchParams({start, limit: "25", ...(end ? {end} : {}), ...(next ? {nextToken: next} : {})});
    const r = await whoop(env, `/v2/activity/workout?${q}`);
    if (r.reconnect) return json({reconnect: true}, 409);
    out.push(...(r.data.records || []).map(slim));
    next = r.data.next_token || "";
    if (!next) break;
  }
  return json({workouts: out});
}

export default {
  async fetch(req, env){
    const url = new URL(req.url), h = cors(req, env);
    if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: {...h,
      "Access-Control-Allow-Methods": "GET", "Access-Control-Allow-Headers": "Authorization", "Access-Control-Max-Age": "86400"}});
    if (req.method !== "GET") return json({error: "GET only"}, 405, h);
    try {
      switch (url.pathname){
        case "/connect": return await connect(url, env);
        case "/callback": return await callback(url, env);
        case "/privacy": return page("Privacy", "This server belongs to one person and their copy of The Series. It keeps their WHOOP sign-in tokens, their WHOOP user id, and fingerprints of the devices allowed to ask. It reads WHOOP workouts (strain, heart rate, zone minutes) and recovery scores only to pass them to that person's app, and keeps none of it itself. Nothing is shared with anyone else.", env);
        case "/status": {
          if (!(await deviceOk(req, env))) return json({device: false, connected: false}, 200, h);
          /* recovery: true or false by what the sign-in allowed; null for a sign-in from before that was kept */
          const t = await getJSON(env, "tokens");
          return json({device: true, connected: !!t, recovery: t && t.scope ? t.scope.split(" ").includes("read:recovery") : null}, 200, h);
        }
        case "/recovery": {
          if (!(await deviceOk(req, env))) return json({error: "This device isn't connected to WHOOP."}, 401, h);
          const r = await recoveries(url, env);
          Object.entries(h).forEach(([k, v]) => r.headers.set(k, v));
          return r;
        }
        case "/workouts": {
          if (!(await deviceOk(req, env))) return json({error: "This device isn't connected to WHOOP."}, 401, h);
          const r = await workouts(url, env);
          Object.entries(h).forEach(([k, v]) => r.headers.set(k, v));
          return r;
        }
        default: return json({error: "not found"}, 404, h);
      }
    } catch (e) {
      return json({error: String(e.message || e)}, 502, h);
    }
  }
};

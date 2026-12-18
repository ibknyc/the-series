/* The WHOOP sync server (worker/ in this repo, a Cloudflare Worker): it signs in to WHOOP for the app and
   hands back your workouts. Blank turns WHOOP sync off. */
export const WHOOP_SYNC = "https://series-whoop.ibknyc.workers.dev";
/* A WHOOP workout is a session's when their times overlap by at least 30% of the shorter of the two: a
   WHOOP activity started a few minutes late still counts, a walk that ends as the session starts doesn't. */
export const WHOOP_MATCH = {minShare:0.3};
/* sessions this far back that still have no WHOOP numbers get looked up */
export const WHOOP_DAYS = 14;
/* A WHOOP workout with no session in the app (a ride or run done without the timer) can be added to the
   history from Progress. Shorter than this, it isn't offered. */
export const IMPORT_MIN = 10;
/* What a WHOOP activity becomes when it's added: the session type, and for cardio the machine or way of
   moving it's logged as (data/cardio.js ids, by where it was done), and where it most likely was done (at;
   without one, where that weekday's sessions usually are). First match wins. */
export const FROM_WHOOP = [
  {re:/spin/i,                         t:"cardio", mod:{home:"peloton", gym:"gymbike"}, at:"home"},
  {re:/cycl/i,                         t:"cardio", mod:"outbike", at:"home"},
  {re:/run/i,                          t:"cardio", mod:{home:"run", gym:"tread"}},
  {re:/row/i,                          t:"cardio", mod:"rower"},
  {re:/ellipt/i,                       t:"cardio", mod:"elliptical"},
  {re:/stairmaster|climb/i,            t:"cardio", mod:"climber"},
  {re:/rope/i,                         t:"cardio", mod:"rope"},
  /* walks, hikes and rucks are never offered (Dec 17) */
  {re:/walk|hik|ruck/i,                skip:true},
  {re:/weight|powerlift|functional|strength/i, t:"strength"},
  {re:/yoga|pilates|stretch/i,         t:"yoga"},
  {re:/martial|capoeira|box/i,         t:"mix"},
  {re:/./,                             t:"cardio", mod:"other"}
];
export const whoopKind = sport => FROM_WHOOP.find(k=>k.re.test(sport||""));

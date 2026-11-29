/* The WHOOP sync server (worker/ in this repo, a Cloudflare Worker): it signs in to WHOOP for the app and
   hands back your workouts. Blank turns WHOOP sync off. */
export const WHOOP_SYNC = "https://series-whoop.ibknyc.workers.dev";
/* A WHOOP workout is a session's when their times overlap by at least 30% of the shorter of the two: a
   WHOOP activity started a few minutes late still counts, a walk that ends as the session starts doesn't. */
export const WHOOP_MATCH = {minShare:0.3};
/* sessions this far back that still have no WHOOP numbers get looked up */
export const WHOOP_DAYS = 14;

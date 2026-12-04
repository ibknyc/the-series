/* The weather at the park, for choosing between the stairs and something indoors: temperature now and
   whether it's wet or about to be. From Open-Meteo (free, no account; only the park's coordinates are
   sent). Kept for an hour, apart from your saved data. */
import { changed } from "../store.js";
import { PLACE } from "../data/options.js";

const KEY="the-series-weather", FRESH=60*60*1000, STALE=3*60*60*1000;
const URL=`https://api.open-meteo.com/v1/forecast?latitude=${PLACE.lat}&longitude=${PLACE.lon}&current=temperature_2m,precipitation&hourly=precipitation_probability&forecast_hours=3&temperature_unit=fahrenheit&timezone=auto`;

function kept(){ try{ return JSON.parse(localStorage.getItem(KEY)||"null"); }catch(e){ return null; } }
/* {temp, chance, wet} from the last look, or null if there's none recent enough to trust */
export function weather(){ const w=kept(); return w && Date.now()-w.at<STALE ? w : null; }
let busy=false;
/* look again if the last look is over an hour old; redraws when it lands */
export async function refreshWeather(){
  const w=kept(); if (busy || (w && Date.now()-w.at<FRESH)) return;
  busy=true;
  try{
    const j=await (await fetch(URL, {cache:"no-store"})).json();
    const chance=Math.max(0, ...((j.hourly||{}).precipitation_probability||[]));
    const now={at:Date.now(), temp:Math.round(j.current.temperature_2m), chance, wet:(j.current.precipitation||0)>0 || chance>=50};
    try{ localStorage.setItem(KEY, JSON.stringify(now)); }catch(e){ /* nowhere to keep it */ }
    changed();
  }catch(e){ /* offline: no weather, the suggestions go without it */ }
  finally{ busy=false; }
}

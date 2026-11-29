/* Live heart rate from a Bluetooth strap: WHOOP's Heart Rate Broadcast, or any chest strap. They all use
   the standard Heart Rate service, about one reading a second. Web Bluetooth only: Bluefy on an iPhone
   (Safari has none), Chrome on Android or a computer. */

export const hrSupported = () => typeof navigator!=="undefined" && !!(navigator.bluetooth && navigator.bluetooth.requestDevice);

/* One Heart Rate Measurement, as the Bluetooth spec lays it out: a flags byte, the rate (1 or 2 bytes),
   maybe energy spent (2 bytes, skipped), maybe RR intervals (time between beats, in 1/1024 s).
   contact = true or false when the strap reports skin contact, null when it doesn't. */
export function parseHR(dv){
  const f=dv.getUint8(0), wide=f&1, bpm = wide ? dv.getUint16(1,true) : dv.getUint8(1);
  const contact = f&4 ? !!(f&2) : null;
  let o = wide ? 3 : 2; if (f&8) o+=2;
  const rr=[]; if (f&16) for (; o+1<dv.byteLength; o+=2) rr.push(Math.round(dv.getUint16(o,true)*1000/1024));
  return {bpm, contact, rr};
}

/* straps this browser has connected before, to reconnect without the picker (where the browser allows it) */
export async function rememberedHR(){
  try{ return navigator.bluetooth.getDevices ? await navigator.bluetooth.getDevices() : []; }catch(e){ return []; }
}

const wait = ms => new Promise(r=>setTimeout(r, ms));
/* Connect and stream. device: one from rememberedHR(), or none to open the picker (which needs a tap).
   onBeat({bpm, contact, rr}, at) for every reading. onState(state, name): "connecting", "live",
   "lost" (dropped; it retries 5 times, 2 to 32 seconds apart), "gone" (gave up).
   Resolves to {device, stop}. */
export async function connectHR({device, onBeat, onState=()=>{}}){
  device = device || await navigator.bluetooth.requestDevice({filters:[{services:["heart_rate"]}]});
  let stopped=false, retrying=false;
  const listen = e => onBeat(parseHR(e.target.value), Date.now());
  async function open(){
    onState("connecting", device.name);
    const server = await device.gatt.connect();
    const ch = await (await server.getPrimaryService("heart_rate")).getCharacteristic("heart_rate_measurement");
    ch.addEventListener("characteristicvaluechanged", listen);
    await ch.startNotifications();
    onState("live", device.name);
  }
  device.addEventListener("gattserverdisconnected", async ()=>{
    if (stopped || retrying) return;
    retrying=true; onState("lost", device.name);
    for (let k=1; k<=5 && !stopped; k++){
      await wait(1000*2**k);
      try{ if (!stopped){ await open(); retrying=false; return; } }catch(e){ /* try again */ }
    }
    retrying=false; if (!stopped) onState("gone", device.name);
  });
  await open();
  return {device, stop(){ stopped=true; try{ device.gatt.disconnect(); }catch(e){ /* already gone */ } }};
}

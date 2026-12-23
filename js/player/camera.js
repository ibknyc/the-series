/* The phone's camera: the live picture, recording it, and handing the clip to the phone to save. No screen of its
   own: the camera test uses it (filmtest.js), and filming a set will. Never the microphone: turning it on
   makes an iPhone play the countdown more quietly. */
export const canFilm = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

/* facing: "user" is the screen side, "environment" the back. Shows it in the <video>. */
export async function openCamera(video, facing){
  const stream=await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:facing, width:{ideal:1280}, height:{ideal:720}, frameRate:{ideal:30}}});
  video.muted=true; video.playsInline=true; video.srcObject=stream;
  await video.play();
  for (let i=0; i<40 && !video.videoWidth; i++) await new Promise(r=>setTimeout(r,50));
  return stream;
}
export const closeCamera = stream => stream && stream.getTracks().forEach(t=>t.stop());

const TYPES=["video/mp4;codecs=avc1.42E01F","video/mp4","video/webm;codecs=vp9","video/webm"];
/* Record what's in the <video>. upright: draw each frame and record that, because some iPhones save the raw
   picture sideways. stop() gives {blob, type}. */
export function record(video, {upright=false}={}){
  let source=video.srcObject, live=true, timer=0;
  if (upright){
    const c=document.createElement("canvas"); c.width=video.videoWidth; c.height=video.videoHeight; const g=c.getContext("2d");
    const draw=()=>{ if (!live) return; g.drawImage(video,0,0,c.width,c.height); timer=setTimeout(draw,33); }; draw();
    source=c.captureStream(30);
  }
  const type=TYPES.find(t=>MediaRecorder.isTypeSupported(t))||"", parts=[];
  const rec=new MediaRecorder(source, {...(type && {mimeType:type}), videoBitsPerSecond:4e6});
  rec.ondataavailable=e=>{ if (e.data && e.data.size) parts.push(e.data); };
  const ended=new Promise((ok,no)=>{ rec.onstop=ok; rec.onerror=e=>no(e.error||new Error("The recording stopped")); });
  ended.catch(()=>{});
  rec.start(1000);
  return {stop: async()=>{
    if (rec.state!=="inactive") rec.stop();
    try{ await ended; } finally { live=false; clearTimeout(timer); if (upright) source.getTracks().forEach(t=>t.stop()); }
    const t=(rec.mimeType||type||"video/mp4").split(";")[0]; return {blob:new Blob(parts,{type:t}), type:t};
  }};
}
/* a clip as a file, named by the move and which side it was filmed from: "Leg press, side, 2026-12-23.mp4" */
export const clipFile = (clip, move, angle, day) => new File([clip.blob], `${[move, angle, day].filter(Boolean).join(", ")}.${/webm/.test(clip.type) ? "webm" : "mp4"}`, {type:clip.type});
/* the phone's share menu, where Save Video is. Must be called from a tap. "saved", "closed" or "none" (no menu here) */
export async function saveClip(file){
  if (!(navigator.canShare && navigator.canShare({files:[file]}))) return "none";
  try{ await navigator.share({files:[file]}); return "saved"; }catch(e){ if (e.name==="AbortError") return "closed"; throw e; }
}

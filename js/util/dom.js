export const $ = id => document.getElementById(id);
export const reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Buttons that nudge a number field: <button class="stp" data-for="fieldId" data-step="5">.
   The field fires its own input event, so whatever already listens to typing hears the tap too. */
export function initSteppers(root=document){
  root.querySelectorAll("button.stp").forEach(b=>{ b.onclick=()=>{
    const f=$(b.dataset.for), v=Math.max(0, (parseFloat(f.value)||0) + (+b.dataset.step));
    f.value=v||""; f.dispatchEvent(new Event("input", {bubbles:true}));
  }; });
}

/* a row of buttons where one is picked */
export function seg(el, items, current, onPick){
  el.innerHTML="";
  items.forEach(it=>{ const b=document.createElement("button"); b.type="button"; b.textContent=it.name; b.setAttribute("aria-pressed",String(it.id===current)); b.onclick=()=>onPick(it.id); el.appendChild(b); });
}
/* bring something into view, opening the folds it's in */
export function reveal(el, block="center"){ for (let d=el.closest("details"); d; d=d.parentElement.closest("details")) d.open=true; el.scrollIntoView({block}); }
/* a line icon from its path markup (data/options.js ICONS), as an svg string */
export const icon = (paths, size=28) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
/* one line, always: a name too long for it gets smaller type instead of a second line */
export function fitLine(el, min=18){
  el.style.fontSize=""; const have=el.clientWidth, need=el.scrollWidth; if (!have || need<=have) return;
  el.style.fontSize=`${Math.max(min, Math.floor(parseFloat(getComputedStyle(el).fontSize)*have/need*2)/2)}px`;
}

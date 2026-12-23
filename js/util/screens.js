/* the three screens; one shows at a time */
import { $ } from "./dom.js";
const SCREENS = ["home","player","done"];
/* the phone's own edges (behind the clock, under the home bar) take the page's color, so they follow the screen */
const EDGE = {player:"#000000"}, edge=document.querySelector('meta[name="theme-color"]'), PAGE=edge.content;
export const show = name => {
  SCREENS.forEach(s => { $(s).hidden = s!==name; });
  document.documentElement.classList.toggle("dark", name in EDGE); edge.content = EDGE[name] || PAGE;
};
export const showing = name => !$(name).hidden;

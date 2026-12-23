/* Stages: each exercise has an easier, a planned and a harder version (1-3), remembered per exercise
   and logged with every set. */
import { st, save } from "../store.js";
import { GUIDE } from "../data/guide.js";

export const stageOf = name => { const g=GUIDE[name]; return g && g.s ? ((st.stage||{})[name] || 2) : ""; };
export function setStage(name, n){ st.stage=st.stage||{}; st.stage[name]=n; save(); }

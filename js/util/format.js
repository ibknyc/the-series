/* 45 -> "45s", 90 -> "1:30", 120 -> "2 min" */
export function fmtSecs(s){ s=Math.round(s); if (s>=60 && s%60===0) return (s/60)+" min"; if (s>=60) return Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); return s+"s"; }
/* a running clock: 75 -> "1:15", 9 -> "9" */
export const clock = s => s>=60 ? Math.floor(s/60)+":"+String(s%60).padStart(2,"0") : String(s);
/* a name inside a sentence: lower case, except words that are all capitals (FTP, TRX, RDL) */
export const midSentence = s => s.replace(/\S+/g, w=>/^[A-Z]{2,}\b/.test(w) ? w : w.toLowerCase());

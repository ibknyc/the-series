/* FTP from a test's cardio row: 95% of the average watts over the 20 minutes, or null if the row isn't a test
   with its watts typed in. The one place the rule lives: the end-of-session review and the export both use it. */
export const ftpOf = r => /^FTP test/.test(r.segment||"") && r.metric_unit==="avg W" && +r.metric>50 ? Math.round(+r.metric*.95) : null;

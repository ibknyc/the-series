/* What you can pick for today, by place: the tiles on Today and All options. An option is a session
   type plus, for cardio, which kind. needs = the equipment tick it depends on.
   hard = can earn zone 4-5 minutes; lift = loaded strength work; easy = a recovery day's choice;
   outdoor = weather matters; legs = too hard for legs that lifted yesterday (the 4×4; the loop is steady,
   like the Peloton). */
export const OPTIONS = {
  home: [
    {id:"x4",       name:"Stair 4×4",   icon:"hill",   type:"cardio", cMode:"stair4x4", needs:"stairs",  hard:true, outdoor:true, legs:true},
    {id:"stairs",   name:"Stair loop",  icon:"stairs", type:"cardio", cMode:"stairs",   needs:"stairs",  hard:true, outdoor:true},
    {id:"peloton",  name:"Peloton",     icon:"bike",   type:"cardio", cMode:"peloton",  needs:"peloton", hard:true},
    {id:"full",     name:"Full series", icon:"full",   type:"full",     lift:true},
    {id:"strength", name:"Strength",    icon:"lift",   type:"strength", lift:true},
    {id:"yoga",     name:"Yoga",        icon:"yoga",   type:"yoga",     easy:true},
    {id:"mix",      name:"Flow + capoeira", icon:"ginga", type:"mix",   easy:true},
    {id:"run",      name:"Run",         icon:"run",    type:"cardio", cMode:"run",     needs:"run",     outdoor:true},
    {id:"ride",     name:"Bike ride",   icon:"wheel",  type:"cardio", cMode:"outbike", needs:"outbike", outdoor:true},
    {id:"rope",     name:"Jump rope",   icon:"rope",   type:"cardio", cMode:"rope",    needs:"rope"}
  ],
  gym: [
    {id:"full",     name:"Full series", icon:"full",   type:"full",     lift:true, hard:true},
    {id:"strength", name:"Strength",    icon:"lift",   type:"strength", lift:true, hard:true},
    {id:"cardio",   name:"Intervals",   icon:"pulse",  type:"cardio",   hard:true},
    {id:"peloton",  name:"Peloton",     icon:"bike",   type:"cardio", gym:"peloton", needs:"gympel", hard:true},
    {id:"easy",     name:"Easy cardio", icon:"wave",   type:"cardio", gym:"easy", easy:true},
    {id:"yoga",     name:"Yoga",        icon:"yoga",   type:"yoga",     easy:true},
    {id:"mix",      name:"Flow + capoeira", icon:"ginga", type:"mix",   easy:true}
  ]
};
/* Quick: five or ten minutes to get the blood moving, on top of whatever today's session is. Tapping one starts
   it (ui/quick.js). What each holds: quickSession() in engine/sessions.js. */
export const QUICK = [
  {id:"circuit",  name:"Circuit",   icon:"pulse"},
  {id:"capoeira", name:"Capoeira",  icon:"ginga"},
  {id:"loosen",   name:"Loosen up", icon:"yoga"}
];
export const QUICK_MINS = [5, 10];
/* line icons, 24×24, drawn with a 2px round stroke */
export const ICONS = {
  hill:   '<path d="M2 20l6-9 4 5 3-4 7 8z"/><path d="M15 6l2-2 2 2"/>',
  stairs: '<path d="M3 20h5v-4h4v-4h4V8h5"/><path d="M3 20h18"/>',
  bike:   '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-8h5l3 8M10 8H8M15 8l-5 8"/>',
  wheel:  '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7"/>',
  lift:   '<path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/>',
  full:   '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  yoga:   '<circle cx="12" cy="5" r="2"/><path d="M12 7v6M5 10l7 2 7-2M6 20l6-7 6 7"/>',
  ginga:  '<circle cx="9" cy="5" r="2"/><path d="M9 7l2 6-5 3-2 4M11 13l5 2 3 5M10 9l6-2 3 2"/>',
  run:    '<circle cx="14" cy="4.5" r="2"/><path d="M8 10l4-2 3 3 3 1M12 8l-1 6 3 3v4M11 14l-3 2H5"/>',
  rope:   '<path d="M5 4c-3 8 0 16 7 16s10-8 7-16"/><path d="M5 4v4M19 4v4"/>',
  pulse:  '<path d="M2 12h4l3-7 4 14 3-7h6"/>',
  wave:   '<path d="M2 14c3-6 6-6 9 0s6 6 9 0"/>',
  film:   '<rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="M15.5 10.5l6-3.2v9.4l-6-3.2z"/>',
  play:   '<path d="M7 4.5l12 7.5-12 7.5z"/>',
  quick:  '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
  today:  '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  chart:  '<path d="M3 20h18M6 16v-5M11 16V6M16 16v-8M21 16v-3"/>',
  sliders:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'
};
/* Where the weather is read for: the park stairs on Lookout Hill, Prospect Park */
export const PLACE = {lat:40.6602, lon:-73.9690};
/* the days you usually train at home (0 = Sunday); the rest start at the work gym */
export const HOME_DAYS = [0,1,5,6];

import type {ApparelId} from '../../server/shared/apparel.mjs'

// Every garment gets a drawn icon in one style: thick dark outline, two or three flat colours,
// a light highlight stroke. New clothes should get one here too (not an emoji).
export const apparelIcons:Partial<Record<ApparelId,string>>={
 wizardHat:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M4 34q4-5 14-6l13-1q12 1 13 7 0 8-20 9Q4 42 4 34Z" fill="#59449a" stroke="#242545" stroke-width="2.2"/>
  <path d="M12 33C15 22 22 11 32 5q4-2 3 1c-7 13-5 20 1 28q-11 5-24-1Z" fill="#4268bc" stroke="#242545" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M24 16q4-6 8-8c-4 13-1 19 4 26l-8 2q-5-10-4-20Z" fill="#7755bd"/>
  <path d="M13 29q10 4 20 0l3 5q-10 5-24-1Z" fill="#3a2867" stroke="#dab66e" stroke-width="1.25"/>
  <path d="m24 27 1.1 2.7 3 .3-2.3 1.9.7 2.8-2.5-1.5-2.5 1.5.7-2.8-2.3-1.9 3-.3Zm-4-8 1 2.3 2.5.7-2.5.8-1 2.4-.8-2.4-2.4-.8 2.4-.7Zm7-7 .6 1.5 1.6.5-1.6.5-.6 1.5-.5-1.5-1.6-.5 1.6-.5Z" fill="#ffda81"/>
  <path d="M7 36q4 4 17 4t17-4" fill="none" stroke="#edc17a" stroke-width="1.3" stroke-linecap="round"/>
 </svg>`,
 wizardCloak:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M16 8q8-5 16 0l3 9 8 23q-6 4-12 1-5 5-12 1-8 3-14-1l8-24Z" fill="#3e65b0" stroke="#242545" stroke-width="2.3" stroke-linejoin="round"/>
  <path d="M25 11q4 13 8 20l4 11-6-1q-6 6-13 0 6-17 7-30Z" fill="#7952b0"/>
  <path d="M16 8q8 6 16 0l3 8q-6 5-11 1-5 4-11-1Z" fill="#9670c8" stroke="#373061" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="m24 23 1.4 3.8 4.1.3-3.2 2.6 1 4-3.3-2.2-3.3 2.2 1-4-3.2-2.6 4.1-.3Zm-9-1 .7 2.1 2.2.9-2.2.8-.7 2-.8-2-2.1-.8 2.1-.9Zm18 10 .7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7Z" fill="#ffda81"/>
  <path d="M16 10q3 7 8 8 5-1 8-8M7 39q6 3 12 .5 6 3 12-1 4 3 10 0" fill="none" stroke="#eac178" stroke-width="1.45" stroke-linecap="round"/>
  <circle cx="24" cy="17" r="2.15" fill="#ffe0a0" stroke="#7a537d" stroke-width="1.1"/>
 </svg>`,
 straw:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <ellipse cx="24" cy="31" rx="21" ry="9" fill="#e9c172" stroke="#6d4b25" stroke-width="2.3"/>
  <path d="M8 30q16 7 32 0" fill="none" stroke="#c99a4d" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M13 29q-1-15 11-16 12 1 11 16-11 5-22 0Z" fill="#f3d38c" stroke="#6d4b25" stroke-width="2.3" stroke-linejoin="round"/>
  <path d="M13.5 24q10.5 5 21 0l.4 4q-10.9 5-21.8 0Z" fill="#b8402f" stroke="#6d4b25" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M17 18q3-3 7-3m-8 8q2 1 4 1" fill="none" stroke="#fff1c4" stroke-width="2" stroke-linecap="round"/>
  <path d="M5 33q3 3 6 3m26 0q3 0 6-3" fill="none" stroke="#c99a4d" stroke-width="1.4" stroke-linecap="round"/>
 </svg>`,
 leather:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M15 7l6-2 3 5 3-5 6 2 8 8 3 15-6 3-3-5v15H13V28l-3 5-6-3 3-15Z" fill="#4a2e24" stroke="#24160f" stroke-width="2.3" stroke-linejoin="round"/>
  <path d="m21 5 3 9-5 6-3-12zm6 0-3 9 5 6 3-12z" fill="#7a4b34" stroke="#24160f" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M24 14v29" stroke="#e3ad54" stroke-width="2" stroke-linecap="round"/>
  <path d="m15 31 5 1m8 0 5-1" stroke="#e3ad54" stroke-width="2" stroke-linecap="round"/>
  <path d="M10 17q-1 5-2 10m30-10q1 5 2 10" fill="none" stroke="#8b5a40" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M16 11q-3 4-3 9" fill="none" stroke="#a06a4c" stroke-width="1.6" stroke-linecap="round"/>
 </svg>`,
 padding:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M16 6h16l9 7 4 17-6 3-3-6v16H12V27l-3 6-6-3 4-17Z" fill="#37527a" stroke="#1d2b42" stroke-width="2.3" stroke-linejoin="round"/>
  <path d="M14 16q10 4 20 0M13 23q11 4 22 0M12 30q12 4 24 0M12 37q12 4 24 0" fill="none" stroke="#5b7fb0" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M16 6q8 5 16 0l-1 5q-7 4-14 0Z" fill="#4b6b98" stroke="#1d2b42" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M24 11v32" stroke="#dfe4ea" stroke-width="1.8" stroke-linecap="round"/>
  <path d="m5 18 3 6m35-6-3 6" stroke="#5b7fb0" stroke-width="2.2" stroke-linecap="round"/>
 </svg>`,
 santaHat:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M8 34q2-17 14-25 10-6 18 2 3 4 1 10-3-6-8-6-6 1-6 19Z" fill="#c8202c" stroke="#5e1016" stroke-width="2.3" stroke-linejoin="round"/>
  <path d="M23 12q4-4 9-3" fill="none" stroke="#e8636b" stroke-width="2" stroke-linecap="round"/>
  <circle cx="39" cy="24" r="5" fill="#fbf8f2" stroke="#8f8a86" stroke-width="1.8"/>
  <rect x="5" y="32" width="34" height="9" rx="4.5" fill="#fbf8f2" stroke="#8f8a86" stroke-width="2"/>
  <path d="M10 36h2m5 1h2m5-1h2m5 1h2" stroke="#d9d3cb" stroke-width="1.8" stroke-linecap="round"/>
 </svg>`,
 santaSuit:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M16 6h16l9 7 4 17-6 3-3-6v16H12V27l-3 6-6-3 4-17Z" fill="#c8202c" stroke="#5e1016" stroke-width="2.3" stroke-linejoin="round"/>
  <path d="M16 6q8 5 16 0" fill="none" stroke="#fbf8f2" stroke-width="4" stroke-linecap="round"/>
  <path d="M21 9h6v35h-6Z" fill="#fbf8f2" stroke="#8f8a86" stroke-width="1.4"/>
  <path d="M12 39h24v5H12Z" fill="#fbf8f2" stroke="#8f8a86" stroke-width="1.4"/>
  <path d="M12 27h24v5H12Z" fill="#1d1a1c"/>
  <rect x="20" y="26" width="8" height="7" rx="1" fill="none" stroke="#f2c24e" stroke-width="2"/>
  <path d="m4 30 5 3m35-3-5 3" stroke="#fbf8f2" stroke-width="3" stroke-linecap="round"/>
 </svg>`,
 sunglasses:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M3 18h42" stroke="#1c1c22" stroke-width="3" stroke-linecap="round"/>
  <path d="M5 18h16q1 9-3 12-6 3-11-1-3-4-2-11Zm22 0h16q1 7-2 11-5 4-11 1-4-3-3-12Z" fill="#1f2a3a" stroke="#1c1c22" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M21 19q3-3 6 0" fill="none" stroke="#1c1c22" stroke-width="2.4" stroke-linecap="round"/>
  <path d="m9 21 4 0m-4 4 7-5m17 1 4 0m-4 4 7-5" stroke="#9fd3ff" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>
 </svg>`,
 roundGlasses:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <circle cx="14" cy="24" r="9" fill="#e6f6ff" fill-opacity=".55" stroke="#9b6a2c" stroke-width="2.6"/>
  <circle cx="34" cy="24" r="9" fill="#e6f6ff" fill-opacity=".55" stroke="#9b6a2c" stroke-width="2.6"/>
  <path d="M21 22q3-3 6 0M5 22 2 19m41 3 3-3" fill="none" stroke="#9b6a2c" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M10 20q2-2 5-2m15 2q2-2 5-2" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
  <circle cx="14" cy="24" r="9" fill="none" stroke="#e6b45f" stroke-width="1" opacity=".7"/>
  <circle cx="34" cy="24" r="9" fill="none" stroke="#e6b45f" stroke-width="1" opacity=".7"/>
 </svg>`,
 aiGlasses:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M4 22q20-12 40 0l-2 9q-18-7-36 0Z" fill="#2fe0a8" fill-opacity=".55" stroke="#22313a" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M5 21q19-11 38 0" fill="none" stroke="#22313a" stroke-width="3" stroke-linecap="round"/>
  <circle cx="31" cy="24" r="3.2" fill="none" stroke="#c8ffe9" stroke-width="1.4"/>
  <path d="M29 29h6" stroke="#c8ffe9" stroke-width="1.3" stroke-linecap="round"/>
  <rect x="1.5" y="20" width="5" height="9" rx="1.5" fill="#3b4c57" stroke="#22313a" stroke-width="1.4"/>
  <circle cx="4" cy="23" r="1.2" fill="#8dffd4"/>
  <path d="M11 27q4-3 9-3" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>
 </svg>`,
 furCoat:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M14 12 6 20l3 24h30l3-24-8-8Z" fill="#8a5a3c" stroke="#4a2c1c" stroke-width="2.3" stroke-linejoin="round"/>
  <path d="M24 16v28" stroke="#4a2c1c" stroke-width="2"/>
  <path d="M12 9q4-4 8 0 4-4 8 0 4-4 8 0 3 4-2 7l-10 6-10-6q-5-3-2-7Z" fill="#f3e6cf" stroke="#b89c78" stroke-width="2" stroke-linejoin="round"/>
  <path d="M9 41q15 5 30 0v4H9Z" fill="#f3e6cf" stroke="#b89c78" stroke-width="1.8" stroke-linejoin="round"/>
  <circle cx="21" cy="26" r="1.6" fill="#e3ad54"/><circle cx="21" cy="33" r="1.6" fill="#e3ad54"/>
 </svg>`,
 headset:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M9 28V22a15 15 0 0 1 30 0v6" fill="none" stroke="#2b2d36" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M10 21a14 14 0 0 1 28 0" fill="none" stroke="#5b6170" stroke-width="1.6" stroke-linecap="round"/>
  <rect x="4" y="24" width="10" height="15" rx="4" fill="#3a3f4c" stroke="#1c1e25" stroke-width="2.2"/>
  <rect x="34" y="24" width="10" height="15" rx="4" fill="#3a3f4c" stroke="#1c1e25" stroke-width="2.2"/>
  <rect x="6.5" y="27.5" width="5" height="8" rx="2" fill="#41e0ff"/><rect x="36.5" y="27.5" width="5" height="8" rx="2" fill="#41e0ff"/>
  <path d="M9 38q0 7 10 7" fill="none" stroke="#2b2d36" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="21" cy="45" r="2.6" fill="#1c1e25"/>
 </svg>`,
 scarf:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M8 14q16-8 32 0l-2 8q-14-6-28 0Z" fill="#c23b3b" stroke="#5c1a1c" stroke-width="2.3" stroke-linejoin="round"/>
  <path d="M15 19l9 2-2 21-9-1Z" fill="#c23b3b" stroke="#5c1a1c" stroke-width="2.3" stroke-linejoin="round"/>
  <path d="M24 20l8 1 1 15-8 1Z" fill="#a52f31" stroke="#5c1a1c" stroke-width="2.3" stroke-linejoin="round"/>
  <path d="m14 27 9 1m-9 6 8 1m4-7 7-1m-7 6 7 0" stroke="#f0e2c8" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M14 42v3m3-3v3m3-3v3m6-8v3m3-3v3m3-3v3" stroke="#5c1a1c" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M12 14q6-3 12-3" fill="none" stroke="#e47a6f" stroke-width="2" stroke-linecap="round"/>
 </svg>`,
 jetHelmet:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M9 16Q4 5 12 4q5-1 8 7h8q3-8 8-7 8 1 3 12l2 13q-1 9-10 12H17Q8 38 7 29Z" fill="#3fa98e" stroke="#244747" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M9 12q-1-6 3-6l5 6m14 0 5-6q4 0 3 6M11 30l6-7h14l6 7-6 9H17z" fill="#f3d5a0"/>
  <path d="M9 19q15-9 30 0l-2 9q-13 5-26 0Z" fill="#215352" stroke="#efa95b" stroke-width="2"/>
  <path d="m15 23 5 1m8 0 5-1" stroke="#a5f7d7" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M21 33q3-3 6 0l-3 2Z" fill="#243d40"/>
 </svg>`,
 jetSuit:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M13 10l8-4h6l8 4 7 7 2 14-8 3-4-3-2 9H18l-2-9-4 3-8-3 2-14Z" fill="#285152" stroke="#1e3639" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="m9 16 6-3 1 6-3 8-6-1zm30 0-6-3-1 6 3 8 6-1z" fill="#4ab19a"/>
  <path d="M17 16q7 3 14 0l-2 19H19Z" fill="#eed3a0"/>
  <path d="M17 20q7 3 14 0m-13 5q6 3 12 0m-11 5q5 2 10 0" fill="none" stroke="#65bea8" stroke-width="2.8" stroke-linecap="round"/>
  <path d="m8 29 5 1m22 0 5-1m-21 7h10" stroke="#f2ac61" stroke-width="2.3" stroke-linecap="round"/>
 </svg>`,
 ironHelmet:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M14 8Q24 3 34 8L41 17V31L34 41H14L7 31V17Z" fill="#ae2634" stroke="#4d2732" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M15 11 19 8H29L34 12 38 21 35 31 29 37H19L13 31 10 21Z" fill="#f1ba55" stroke="#8e522b" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M18 10h12l4 4-4 2H18l-4-2z" fill="#ffe291"/>
  <path d="M5 19h5v11H5zm33 0h5v11h-5z" fill="#dba047" stroke="#75472d" stroke-width="1.5"/>
  <path d="m12 21 10 2-1 4-8-2zm24 0-10 2 1 4 8-2z" fill="#71e2ff" stroke="#445e74" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="m16 30 5 2h6l5-2m-9 8h8" fill="none" stroke="#8e522b" stroke-width="1.7" stroke-linecap="round"/>
 </svg>`,
 ironSuit:`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M13 8 20 6 24 10 28 6 35 8 42 14 44 27 39 37 33 35 32 42H16l-1-7-6 2-5-10 2-13z" fill="#a12535" stroke="#502333" stroke-width="2" stroke-linejoin="round"/>
  <path d="m14 10 5-2 5 5 5-5 5 2 3 11-5 8H16l-5-8z" fill="#e54b45" stroke="#772a32" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="m8 16 5 1-2 10-4 2-2-4zm32 0-5 1 2 10 4 2 2-4zM16 30h16l-1 5H17z" fill="#edb54d"/>
  <path d="m8 30 6-2 1 7-5 2zm32 0-6-2-1 7 5 2z" fill="#d43b40" stroke="#752b34" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="m24 16 5 3v5l-5 3-5-3v-5z" fill="#65dfff" stroke="#5b7590" stroke-width="1.5"/>
  <circle cx="24" cy="21.5" r="2.7" fill="#e5fbff"/>
  <path d="M18 38h12M9 32l3-1m27 1-3-1" fill="none" stroke="#fb9c63" stroke-width="1.6" stroke-linecap="round"/>
 </svg>`,
}

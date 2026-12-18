import type {SkillName} from '../../server/shared/skills.mjs'

// Each tile is a standalone SVG image so repeated slots can share gradient names.
const ink='#422338',cream='#fffada',orange='#ff862c'
const path=(d:string,fill:string,stroke='none',width=0)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const line=(d:string,color=cream,width=4)=>path(d,'none',color,width)
const oval=(x:number,y:number,w:number,h:number,color:string,stroke='none',width=0)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${color}" stroke="${stroke}" stroke-width="${width}"/>`
const star=(x:number,y:number,r:number,color=cream)=>`<path transform="translate(${x} ${y}) scale(${r/10})" fill="${color}" d="M0-12Q1-2 10 0Q1 2 0 12Q-1 2-10 0Q-1-2 0-12"/>`
const gradient=(id:string,a:string,b:string)=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
const group=(transform:string,art:string)=>`<g transform="${transform}">${art}</g>`
function tile(top:string,bottom:string,art:string){
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" stroke-linejoin="round" stroke-linecap="round">
 <defs>${gradient('bg',top,bottom)}${gradient('gold','#fff589','#ffb51b')}${gradient('blue','#ebffff','#63ceff')}
 <clipPath id="edge"><rect x="3" y="3" width="90" height="90" rx="20"/></clipPath></defs>
 <g clip-path="url(#edge)">
 <rect width="96" height="96" fill="url(#bg)"/>
 ${oval(48,52,39,39,'#ffffff12')}${oval(48,52,29,29,'#ffffff14')}
 ${line('M8 41V24Q8 8 24 8H72Q88 8 88 24','#ffffff55',5)}
 ${art}</g>
 <rect x="3" y="3" width="90" height="90" rx="20" fill="none" stroke="${ink}" stroke-width="5"/>
 </svg>`
 return `<img class="blink-skill-icon" src="data:image/svg+xml,${encodeURIComponent(svg)}" alt="" draggable="false">`
}

type Pose='stand'|'dash'|'lift'|'kick'|'fly'
function duck(x:number,y:number,size:number,pose:Pose='stand',blue=false,angle=0,flip=false){
 const coat=blue?'url(#blue)':'url(#gold)',edge=blue?'#202d58':ink,w=size<.75?5:3.6
 const shape=(d:string,c=coat)=>path(d,c,edge,w)
 const run=pose==='dash',kick=pose==='kick',raised=pose==='lift'||pose==='fly'
 const feet=run?shape('M-14 10L-29 4Q-37 1-34 13L-31 21Q-29 25-24 21L-12 19Z',orange)+
  shape('M5 17L21 13Q29 2 32 12L33 21Q35 25 29 26L7 29Z',orange)
  :oval(-10,27,9,5,orange,edge,w)+(kick?shape('M5 15L30 8L35-1Q41-7 45 2L49 14Q51 19 45 20L8 25Z',orange):oval(10,27,9,5,orange,edge,w))
 const body=shape('M-16 2Q-24 6-26 1Q-30 20-12 26Q12 33 18 18Q22 6 12 0Z')+oval(4,18,11,8,'#fff3c2')
 const wing=raised?shape('M-15 16Q-40 4-35-25Q-32-34-24-30L-22-4L-10 6Z'):
  run||kick?shape('M-4 10Q-13 0-30-1Q-30 13-13 17Q-4 19-4 10Z'):
  shape('M-15 5Q-24 6-21 16Q-13 23-7 13')
 const head=shape('M-22-12Q-22-25-8-28Q-13-36-2-32L3-30Q12-37 10-28Q24-24 24-9Q24 7 2 8Q-22 9-22-12Z')+
  line('M-15-16Q-13-22-7-22','#fffcd5',4)+oval(-10,-4,5,2.7,'#ff9463')+
  oval(2,-11,3.3,4.5,ink)+oval(18,-12,2.7,4,ink)+oval(3,-13,1.15,1.4,'white')+
  shape('M7-4Q11-9 17-5L25-4Q30 0 21 3Q9 6 5 1Q3-2 7-4Z',orange)
 return group(`translate(${x} ${y}) rotate(${angle}) scale(${flip?-size:size} ${size})`,feet+body+
  (raised?shape('M12 16L24-30Q35-34 36-21Q37 6 16 17Z'):'')+head+wing)
}
const streaks=line('M6 27H28M-5 44H38M8 59H24','#bbfffe',5)+line('M12 35H21M17 77H46','#fffba2',3)
const burst=(x:number,y:number)=>group(`translate(${x} ${y})`,
 path('M-9-5L-15-28L-2-16L7-33L7-13L26-23L13-5L27 0L11 7L16 23L0 12L-13 19L-7 4Z','#ffdb38',ink,3)+
 path('M-6-2L0-12L4-6L14-10L8 0L16 6L3 5L1 13Z','white'))
const rocket=Array.from({length:10},(_,i)=>group(`rotate(${36*i} 48 40)`,
 line('M48 29Q47 21 48 17',i%2?'#ff879d':'#ffdb51',5)+oval(48,10,2.5,3,cream))).join('')
const frost=Array.from({length:6},(_,i)=>group(`rotate(${60*i} 48 40)`,
 line('M48 40V13M38 18L48 26L58 18','#1964bf',9)+line('M48 40V13M38 18L48 26L58 18','white',5))).join('')
const exchange=path('M20 24Q38 4 61 16L63 7L76 27L52 30L57 23Q38 16 20 24Z','#fff7b5',ink,3)
export const skillIcons:Record<SkillName,string>={
 giant:tile('#ff944f','#ae2148',
  path('M13 51Q9 29 26 20L19 14L43 10L36 34L31 28Q19 33 13 51Z',cream,ink,3)+
  star(81,16,6)+duck(60,48,1.1)+duck(21,69,.49)),
 haste:tile('#27d9b1','#075468',streaks+star(26,13,5)+
  path('M35 37Q12 24 0 30L12 38L4 43Q21 38 34 47Z','#ff5050',ink,3)+
  duck(53,46,1.04,'dash',false,16)+line('M18 68H35M4 53H13','white',4)),
 carry:tile('#63ceac','#115371',line('M16 34V19M10 26L16 19L22 26M80 34V19M74 26L80 19L86 26',cream,4)+
  duck(48,27,.57,'stand',true,-6,true)+duck(48,65,.74,'lift')),
 toss:tile('#9184ff','#34397b',line('M12 43Q22 11 53 14M23 41Q30 22 48 23','#ffdf81',4)+
  duck(29,62,.79,'lift',false,16)+duck(67,35,.6,'fly',true,52)+star(77,72,7)),
 kick:tile('#ff7551','#a21e44',burst(76,47)+
  path('M13 78Q45 84 74 38Q62 85 13 78Z','#ffe88a')+duck(32,53,.94,'kick',false,-19)),
 swap:tile('#be84ff','#47218e',exchange+group('rotate(180 48 48)',exchange)+
  duck(25,49,.62)+duck(71,47,.62,'stand',true,0,true)),
 spring:tile('#17cbaf','#0d5767',
  oval(48,70,39,15,'#2bdfd1',ink,4)+oval(48,69,29,9,'#047f95','#cefffb',3)+
  path('M33 70Q41 47 15 50Q26 33 47 51Q64 32 83 49Q57 45 63 70Q51 76 33 70Z','url(#blue)',ink,3)+
  line('M46 68L45 54M54 63V59','white',3)+
  path('M39 10H57V22H69V39H57V51H39V39H27V22H39Z','#7fff82',ink,4)+
  line('M44 16V27H33','white',4)+star(15,30,6)+star(78,58,6)),
 blink:tile('#606afa','#391069',
  oval(28,50,17,33,'#3b206d','#82ffff',5)+oval(27,50,11,25,'#925bff')+
  line('M17 41H60M6 56H44M21 67H54','#adfaff',4)+duck(60,48,.88,'stand',false,5)+
  star(42,29,11)+star(79,70,9)+star(75,12,5)),
 stealth:tile('#455781','#131532',
  line('M8 37H34M64 63H90M7 73H51M53 21H80','#8689da',3)+
  `<g opacity=".48">${duck(47,49,1,'stand',true)}</g>`+
  line('M22 44Q18 25 36 21M59 21Q75 26 70 42M27 71Q37 81 49 78','#afffff',3)+
  path('M8 54H51L38 60H8ZM45 65H90V70H58Z','#2d3059')+star(77,26,7)+star(16,64,4)),
 lightning:tile('#7765cd','#221d58',
  path('M24 54C3 54 5 28 24 28C27 8 55 5 62 23C77 18 94 45 74 53Z','#a3bbec',ink,4)+
  path('M14 41Q13 31 27 32Q34 5 56 23Q39 18 37 36Q24 33 14 41Z','white')+
  path('M46 30H69L51 51H65L30 88L40 60H26Z','#ffd12c',ink,4)+
  path('M48 34H58L36 55Z',cream)+star(75,67,7)+star(15,62,5)),
 wave:tile('#47cdeb','#194bb3',
  path('M4 75Q21 72 29 42C41-1 92 12 85 44Q80 63 62 49Q72 48 67 39Q56 34 53 51Q52 70 92 68V96H4Z','#166ad8',ink,4)+
  path('M8 77Q33 72 42 40Q45 66 76 74Q52 73 39 60Q28 78 8 77Z','#4be4ff')+
  path('M20 55Q27 46 24 38Q21 29 33 29Q34 13 48 17Q59 6 69 19Q90 19 86 40Q89 57 71 56Q60 55 60 46Q68 50 70 42Q67 32 55 37Q49 40 44 36Q33 41 20 55Z','url(#blue)',ink,3)+
  line('M9 81Q22 74 36 79T64 79T90 77','white',4)+oval(16,23,4,4,'white')+star(52,24,7)),
 iceAge:tile('#49ccff','#242b9a',frost+
  path('M8 80L13 54L29 73L32 59L43 76L49 59L58 76L68 56L69 73L84 52L88 81Q49 94 8 80Z','url(#blue)','#162c63',3)+
  path('M48 28L59 40L48 52L37 40Z','#81f5ff','white',4)+star(16,39,5)+star(79,39,5)),
 firework:tile('#783777','#251344',rocket+star(48,40,11)+
  line('M42 84Q43 72 48 60','#ffb95a',4)+star(21,72,8,'#7cffff')+star(75,68,9,'#ff91bc')+
  line('M61 74L65 81M11 48L15 46','#fff79a',4))
}

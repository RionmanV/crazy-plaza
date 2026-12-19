import type {ToolName} from '../../server/shared/equipment.mjs'
import type {WeaponName} from '../../server/shared/weapons.mjs'

// Shared 64-unit artboard. No SVG IDs: the same item can appear in several slots.
const ink='#382838',gold='#ffc335',lemon='#fff09b',red='#ff4556',ruby='#b82648'
const steel='#798cb2',ice='#c9efff',blue='#429bff',cyan='#45e7ea',wood='#e69449',brown='#a95736'
const icon=(art:string,angle=0,scale=1,length=1)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" stroke="${ink}" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round" fill="none"><g transform="translate(32 32) scale(${scale}) rotate(${angle}) scale(1 ${length}) translate(-32 -32)">${art}</g></svg>`
const path=(color:string,d:string,w=3.1)=>`<path fill="${color}" stroke-width="${w}" d="${d}"/>`
const line=(d:string,color=ink,w=2.4)=>`<path d="${d}" stroke="${color}" stroke-width="${w}"/>`
const dot=(x:number,y:number,r:number,color:string,w=0)=>`<circle cx="${x}" cy="${y}" r="${r}" stroke-width="${w}" fill="${color}"/>`
const box=(x:number,y:number,w:number,h:number,r:number,color:string,b=3)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}" stroke-width="${b}"/>`
const glint=(x:number,y:number,color=lemon)=>path(color,`M${x} ${y-6}q1 5 6 6-5 1-6 6-1-5-6-6 5-1 6-6Z`,1.6)
const shine=(d:string)=>line(d,'#fffefa',2.6)
const shaft=(d:string,color:string,width:number)=>line(d,ink,width+5.6)+line(d,color,width)
const hammerHandle=(toy:boolean)=>box(27,22,10,39,4,toy?gold:wood)+line('M30 35v19',lemon,2)+line('M28 49h8m-8 5h8',toy?'#db7630':brown,2)
const glove=(color:string,shadow:string)=>path(color,'M15 38Q7 33 7 22V17Q7 9 18 13C18 6 26 5 29 10C31 3 41 5 41 11Q52 6 52 17V34Q52 41 44 46V55H18Z')+
 path(shadow,'M10 27Q22 43 42 32l8-9v11q0 7-9 11v8H19l-3-15Z',0)+
 line('M18 13v10m11-13v10m12-9v7')+shine('M12 17v3m11-8v3m12-5v3')+
 path(color,'M37 39q9-4 6-9l-8-1q-8-2-5-8 2-4 10-3l11 2q8 2 5 13-2 9-13 13',2.8)+shine('M36 22l9 1')

export const weaponIcons:Record<WeaponName,string>={
 fist:icon(glove('#ffcb86','#e28855')+box(15,44,32,13,5,red)+line('M21 48h12',lemon)+dot(40,51,3,gold,1.6),-18),
 hammer:icon(hammerHandle(false)+box(7,9,50,23,5,wood)+path(brown,'M9 23q21 6 46-1v5q0 3-4 3H12q-3 0-3-3Z',0)+
  line('M18 10v21m28-21v21M24 22q6-4 16 0',brown)+box(6,9,11,23,4,'#ffbd67')+box(47,9,11,23,4,'#ffbd67')+
  shine('M23 14h13m-25 1v6')+dot(41,15,1.6,lemon),34,.96),
 toy_hammer:icon(hammerHandle(true)+box(26,6,12,9,3,gold)+box(9,11,46,20,5,red)+
  box(21,10,22,22,5,red)+path(ruby,'M23 24q10 4 18 0v5H23Z',0)+
  [5,13,42,50].map(x=>box(x,8,9,26,4,red,2.7)+line(`M${x+3.5} 13v7`,'#ffb59a',2.6)).join('')+
  shine('M26 15h8')+dot(38,15,1.4,lemon),32,.96),
 baseball_bat:icon(path('#ffb65f','M28 56C29 43 22 23 22 8c0-9 20-9 20 0 0 15-7 35-6 48Z')+
  path(wood,'M35 4Q42 4 40 16L34 46H31Q38 10 35 4Z',0)+shine('M27 10l1 13')+
  box(26,39,12,19,3,red)+line('M27 43l10 4m-10 2 10 4','#ffd298')+box(24,55,16,7,3,gold)+glint(14,21),43,1,1.13),
 baton:icon(box(26,2,12,57,6,'#42435d')+line('M30 8v21','#9cafd1',3)+box(24,37,16,23,5,steel)+
  line('M27 44h10m-10 6h10m-10 5h10')+box(20,32,24,8,4,gold)+glint(46,16,ice),42,1,1.16),
 katana:icon(path(ice,'M26 39V6l12-5v38Z')+path('#76b1e3','M33 8l3-4v33h-7Z',0)+shine('M29 9v20')+
  box(26,39,12,22,3,ruby)+line('M29 44l6 5-6 5',lemon,3)+box(18,35,28,7,3,gold)+box(25,56,14,6,2,gold)+glint(45,14),45,1,1.14),
 roller:icon(shaft('M49 17h7v16H32v9',ice,4)+box(7,7,43,21,6,'#a26bfb')+
  path('#7336bf','M9 19q17 6 39-1v5q0 3-5 3H14q-5 0-5-4Z',0)+
  path('#b485ff','M9 19v13a4 4 0 0 0 8 0v-6q0-5 5-4l2 2q6 3 7-5',2.6)+
  shine('M13 13h17')+dot(36,13,1.7,'white')+box(25,39,14,21,5,gold)+line('M29 44v7',lemon,3)+dot(32,55,2,ink),18),
 bow:icon(line('M9 11l8 21L9 53',brown)+shaft('M9 11Q35 11 39 32 35 53 9 53',wood,6)+
  line('M13 9q10 1 16 6',lemon)+box(33,23,11,18,3,red)+line('M10 32h40',ink,5)+line('M10 32h40',gold,2)+
  path(ice,'M59 32 44 22l3 10-3 10Z')+path(blue,'M48 32h8l-9 6Z',0)+dot(9,11,4,gold,2)+dot(9,53,4,gold,2),-34,.8),
 repulsor:icon([10,21,32,43].map((x,i)=>{const y=[14,5,4,10][i];return box(x,y,11,34-y,5,red)+line(`M${x+2} ${y+10}h7`,gold,4)+shine(`M${x+4} ${y+4}v2`)}).join('')+
  path(red,'M11 30q0-6 7-6h28q7 0 7 7v9L43 54H20Q7 46 4 35q-2-9 7-5Z')+box(17,49,29,10,3,ruby)+
  dot(32,37,13,gold,2.8)+dot(32,37,9,cyan,2.2)+dot(32,37,5,'white')+glint(49,42,'white'),-12),
 rifle:icon(path(steel,'M3 24h12l5-4h28v4h12v8H40l-2 12H27l-1-11-5 1-4 10H9l3-12-9 4Z')+
  box(14,20,34,13,3,'#7088ad')+box(24,11,17,9,3,steel)+box(37,10,7,11,2,cyan)+
  box(52,22,9,12,2,steel)+line('M19 25h11',ice,3)+line('M38 25v4m5-4v4')+line('M5 27v5',gold,3),-35),
 boomerang:icon(path(gold,'M5 46 24 12Q32 4 40 12L59 46Q59 56 49 51L32 30 15 51Q5 56 5 46Z')+line('M14 31l10 6m17 0 10-6',red,5)),
 pickaxe:icon(shaft('M32 16v40',wood,7)+path(steel,'M4 26Q13 8 32 9Q51 8 60 26L38 19H26Z')+box(26,8,12,14,2,gold)+shine('M11 20L22 14')+line('M28 46h8m-8 6h8',brown,3),38),
 pan:icon(shaft('M32 37v21',wood,7)+dot(32,23,19,steel,3)+dot(32,23,13,ink)+shine('M22 21q1-6 8-7'),36),
 brush:icon(shaft('M32 8v32',wood,8)+box(24,31,16,8,2,gold)+path(ink,'M25 39q-6 9 8 21 12-14 6-21Z')+shine('M29 42l2 6'),35),
 rod:icon(shaft('M9 56 31 9',wood,5)+line('M31 9q23 1 21 32v8a6 6 0 1 1-12 0l4 2')+dot(52,35,5,red,2)+dot(19,42,6,gold,2)),
 uzi:icon(box(22,28,11,25,2,steel)+box(39,22,18,8,2,steel)+box(7,14,39,20,4,cyan)+line('M13 19v8m6-8v8m6-8v8')+shine('M31 19h9'),-24),
 glock:icon(path(steel,'M14 25h16l-6 27H10Z')+box(8,15,47,14,3,gold)+line('M15 19v6m5-6v6')+shine('M28 20h21'),-24),
 ak47:icon(path(wood,'M3 23h19v9L4 39Z')+path(steel,'M20 28h16q1 11 9 14l-6 8q-10-5-12-16l-6 11-8-2Z')+
  box(17,20,31,14,3,'#626882')+box(44,23,17,8,2,steel)+box(33,19,17,14,3,wood)+
  line('M21 25h7',ice)+line('M37 23h8',lemon)+line('M8 27h5',lemon)+line('M31 36q2 6 7 9','#a1abc5'),-36),
}

export const toolIcons:Record<ToolName,string>={
 umbrella:icon(line('M32 6v44q-2 12-12 2',ink,5)+path(red,'M4 33a28 24 0 0 1 56 0q-7-5-14 0-14-6-28 0-7-5-14 0Z')+line('M18 32q0-16 14-23 14 7 14 23')),
 bell:icon(dot(32,10,6,gold,3)+dot(32,49,8,wood,3)+path(gold,'M8 47q7-8 7-17a17 17 0 0 1 34 0q0 9 7 17Z')+shine('M21 31q0-9 8-12'),18),
 uziTool:weaponIcons.uzi,glockTool:weaponIcons.glock,
 hook:icon(shaft('M32 47v7Q32 61 24 58L16 53','#7586a0',5)+glove(gold,wood)+
  box(13,42,37,11,4,steel)+box(24,41,15,13,4,gold)+dot(31.5,47.5,3.5,cyan,2)+line('M18 46v3m27-3v3',ice),25,.94),
 bamboo:icon(box(28,16,8,31,3,'#87c74d')+path('#8cd34f','M31 20Q11 28 5 23q-6-8 4-12Q21 8 31 20Z')+
  path('#8cd34f','M33 20q20-8 26-3 6 8-4 12-12 3-22-9Z')+line('M8 17q4-5 13-1m27 4h7',lemon,3)+
  box(24,13,16,14,6,gold)+dot(31,18,3,lemon)+box(26,31,12,5,2,'#b5e664',2)+
  path('#60bf63','M16 50a16 11 0 0 1 32 0Z')+box(13,49,38,8,4,gold)+shine('M20 52h10')+
  line('M32 7q15-2 22 3M9 30q6 4 13 4','#57bdc7',3),-11),
 arrow:icon(path(red,'M27 45 18 54l1-12 13-10 13 10 1 12-9-9Z')+box(28,14,8,46,4,red)+
  line('M32 23v27',lemon,2.5)+path(red,'M32 2 18 26l14-5 14 5Z')+path(ruby,'M32 6v13l10 4Z',0)+
  shine('M30 13l-3 5')+glint(47,13)+line('M12 29v12m40-10v6','#ff8761',3),43),
 rewind:icon(box(25,4,14,11,3,gold)+dot(32,35,23,blue,3)+dot(32,35,18,ice,2.5)+
  line('M32 22v13l8 5',ink,3.5)+dot(32,35,3,gold,1.8)+
  path(cyan,'M6 21 2 33l15-2-4-4Q17 13 33 12 16 6 6 21Z',2.5)+glint(53,15,'white')+line('M21 44q3 4 9 4','white',3)),
 decoy:icon(path('#aa94ec','M6 18q7-11 20-9 13 2 15 14l-6 19Q20 54 8 41 0 34 6 18Z',2.6)+
  dot(12,24,2.6,ink)+path('#ebcaff','M5 29q7-4 13 0-7 9-13 0Z',2)+
  path(gold,'M17 38C9 22 23 12 34 14l-4-6q9-1 13 7 19 4 14 23 6 9-3 16-12 9-31 2-12-6-6-18Z')+
  path(lemon,'M25 53q10-14 23 1-11 6-23-1Z',0)+dot(26,31,3.2,ink)+dot(45,31,3.2,ink)+
  path('#ff8834','M26 37q9-7 19 0-8 10-19 0Z',2.5)+line('M20 37h2m27 0h3','#fc7762',3)+shine('M22 24l5-3')+glint(53,10)),
 magnet:icon(path(steel,'M27 38v-9q0-6 6-5l5 3 6-4 9 6q8 6 3 15L44 56 25 45Z')+
  path(red,'M6 10h13v19a6 6 0 0 0 12 0V10h13v19a19 19 0 0 1-38 0Z')+
  box(6,8,13,11,2,ice)+box(31,8,13,11,2,ice)+shine('M11 24v6q0 5 4 8')+
  path(blue,'M37 30q7-5 12 4l4 7-11 13-8-7q-6-6 3-9Z')+box(28,48,24,10,3,gold)+
  path(gold,'M27 3 21 15l6-1-3 10 9-14h-6Z',1.3),-14),
 banana:icon(path(wood,'M25 32Q9 32 4 47l21 1 9-10 16 10 10-3Q51 29 35 31Z')+
  path(gold,'M25 31Q12 21 24 7l7 4q-5 8 5 19 12 0 24 16-10-5-17-2l-9-5Q30 56 13 56q10-12 9-17L4 47q5-14 21-16Z')+
  path(lemon,'M25 32Q13 19 25 9l4 3q-6 8 6 20Z',0)+line('M23 39l5-5m6 5 2-5',brown)+
  box(21,6,11,7,2,brown,2.5)+shine('M25 18q-2 4 2 8')+glint(48,17)),
 portal:icon(shaft('M16 34 10 49',steel,10)+box(8,19,39,20,9,ice)+
  box(29,17,19,24,6,steel)+dot(19,29,6,blue,2.5)+dot(18,28,2,'white')+
  '<ellipse cx="47" cy="29" rx="10" ry="17" fill="#ff9834"/><ellipse cx="47" cy="29" rx="5" ry="11" fill="#56357e" stroke="#ffef99" stroke-width="2"/>'+
  line('M12 24q2-3 8-2','white',3)+glint(29,9,cyan)+line('M10 42h5',cyan),-28,.95),
}

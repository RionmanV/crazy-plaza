const color = (name, fur, light, dark, scarf) => Object.freeze({name,fur,light,dark,scarf})
const animal = (name, icon, colors) => Object.freeze({name,icon,colors:Object.freeze(colors)})

export const characters = Object.freeze({
 duck:animal('오리','🐤',[
  color('허니',0xf4c66d,0xffe6a4,0xeeb45f,0x579b83),
  color('크림',0xeee1c9,0xfff5df,0xdac5a4,0xdd826d),
  color('피치',0xf3af9c,0xffdbbe,0xdb8d7f,0x78a7aa),
 ]),
 bear:animal('곰','🐻',[
  color('토스트',0xa87453,0xe8bc92,0x825644,0x75a495),
  color('밀크티',0xc7a181,0xf7dbb2,0x9d775d,0x7d96bd),
  color('코코아',0x76524a,0xcc9e80,0x523b39,0xe0a259),
 ]),
 wolf:animal('늑대','🐺',[
  color('스모크',0x8291a5,0xe1e6e8,0x526678,0xe0a264),
  color('서리',0xb4c6ce,0xf4f3e9,0x7d9ba8,0x9a7eb1),
  color('한밤',0x556074,0xaab9c7,0x394355,0xe27970),
 ]),
 rabbit:animal('토끼','🐰',[
  color('바닐라',0xe9dbc7,0xfff4e5,0xd5bba5,0x9c84b6),
  color('라일락',0xbba7d3,0xf2e7f0,0x9987b5,0x71a7a2),
  color('솜사탕',0xe8adc1,0xffe5e9,0xc783a3,0x8ba784),
 ]),
 fox:animal('여우','🦊',[
  color('귤',0xd98450,0xffe8c8,0x804c47,0x789e84),
  color('사막',0xcfaa76,0xffeed2,0xa87e65,0x708bae),
  color('은빛',0x8e91a0,0xebe4e0,0x5b6074,0xc58d9b),
 ]),
 cat:animal('고양이','🐱',[
  color('살구',0xe0ac70,0xffeac9,0xbe7c55,0x8ca58b),
  color('라떼',0xb7a297,0xf6e2ce,0x8a716a,0x7c9eb6),
  color('블루베리',0x9196b8,0xe0dff0,0x696e96,0xd99a78),
 ]),
 genrang:animal('젠랑이','🐯',[color('젠랑이',0xffc719,0xfff9e9,0x463021,0xffc719)]),
})

export function normalizeAppearance(value) {
 const animal = typeof value?.animal==='string' && Object.hasOwn(characters,value.animal) ? value.animal : 'duck'
 const color = value?.animal===animal && Number.isInteger(value?.color) && value.color>=0 && value.color<characters[animal].colors.length ? value.color : 0
 return {animal,color}
}

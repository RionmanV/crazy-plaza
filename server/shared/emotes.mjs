// 감정표현: hold Y, pull the mouse towards one, let go of Y. Everyone nearby sees it.
// seconds: how long the move plays (moving cancels it sooner); pop: what floats over the head.
export const emotes = [
 {id: 'wave', name: '손 흔들기', pop: '👋', seconds: 2.4},
 {id: 'clap', name: '박수', pop: '👏', seconds: 2.38},
 {id: 'sorry', name: '미안', pop: '🙏', seconds: 2.2},
 {id: 'heart', name: '하트', pop: '❤️', seconds: 2.4},
 {id: 'angry', name: '화내기', pop: '😠', seconds: 2.2},
 {id: 'laugh', name: '웃기', pop: '😆', seconds: 2.2},
 {id: 'cry', name: '울기', pop: '😢', seconds: 2.6},
 {id: 'bow', name: '인사', pop: '🙇', seconds: 1.8},
]
export const dances=[
 {id:'moonwalk',name:'빌리 진 문워크',pop:'🕴️',seconds:6.6},
 {id:'gangnam',name:'강남스타일',pop:'🐎',seconds:7.1},
 {id:'loveOptions',name:'연애의 조건',pop:'💗',seconds:8.62},
]
const moves=[...emotes,...dances]
export const emoteIds = new Set(moves.map(e => e.id))
export const danceIds=new Set(dances.map(e=>e.id))
export const emoteOf = id => moves.find(e => e.id === id)
export const clapBeats=[.26,.62,.98,1.34,1.70,2.06]

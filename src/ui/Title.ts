import {titles} from '../../server/shared/titles.mjs'

export function renderName(element:HTMLElement,name:string,title?:string){
 const text=title?'['+title+'] '+name:name
 if(element.textContent===text)return
 element.replaceChildren()
 if(title){
  const badge=document.createElement('strong')
  badge.className='plaza-title'
  badge.style.color=titles.find(t=>t.name===title)?.color??'inherit'
  badge.textContent='['+title+']'
  element.append(badge,' ')
 }
 element.append(name)
}

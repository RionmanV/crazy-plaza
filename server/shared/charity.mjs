// 구세군 자선냄비 in front of the Christmas tree (shared/winter.mjs, the side facing the fountain).
// Talk to the 구세군 (E): "불우이웃을 위해 100G를 기부해 주시겠어요?" — say yes and 100G goes into
// the pot (DB 030) and the 구세군 thanks you. E at the red pot itself shows how much you have
// given and how much everyone has given together.
import {fixedNpcAt,landmarkPosition} from './map-layout.mjs'

export const kettle = {...landmarkPosition('charity'), r: .34, top: 1.25, reach: 1.9, label: '자선냄비'}
export const bellRinger = {...fixedNpcAt('bell'),yaw:0,name:'구세군',reach:2.6}
export const donation = 100
export const thanks = '감사합니다! 따뜻한 마음이 꼭 전해질 거예요. 메리 크리스마스 🔔'

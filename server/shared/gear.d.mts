import type {ToolName} from './equipment.mjs'
import type {ApparelId} from './apparel.mjs'
export type GearId=ToolName|ApparelId
export const gearNames:Record<GearId,string[]>

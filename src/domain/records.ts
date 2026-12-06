import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  {key: 'kind', label: '记录类型', type: 'select', options: ['首屏', '中屏', '尾屏', '器材区', '通道']},
  {key: 'width', label: '屏片长度 / 地面占用宽', type: 'number', unit: 'cm', min: 1, max: 1000, step: 0.1},
  {key: 'depth', label: '边框厚度 / 地面占用深', type: 'number', unit: 'cm', min: 0.5, max: 1000, step: 0.1},
  {key: 'x', label: '保留区左边 X（屏片填 0）', type: 'number', unit: 'cm', min: 0, max: 1000, step: 0.1},
  {key: 'y', label: '保留区上边 Y（屏片填 0）', type: 'number', unit: 'cm', min: 0, max: 1000, step: 0.1},
  {key: 'hinge', label: '前合页最大折角（其他填 0）', type: 'number', unit: '°', min: 0, max: 180, step: 1},
]

export const seedRecords: Item[] = [
  {id: 'P1', name: '桐框门侧片', group: '三折屏本体', values: {kind: '首屏', width: 52, depth: 3, x: 0, y: 0, hinge: 0}, note: '外侧竖框底点作为摆位锚点。'},
  {id: 'P2', name: '雁纹中央片', group: '三折屏本体', values: {kind: '中屏', width: 52, depth: 3, x: 0, y: 0, hinge: 165}, note: '实物第一合页允许偏转 165°。'},
  {id: 'P3', name: '暗麻收尾片', group: '三折屏本体', values: {kind: '尾屏', width: 52, depth: 3, x: 0, y: 0, hinge: 160}, note: '第二合页需要余量，避免压住布面。'},
  {id: 'R1', name: '西侧储物台', group: '器材布置', values: {kind: '器材区', width: 38, depth: 25, x: 72, y: 104, hinge: 0}, note: '底面外沿从左上角原点量起。'},
  {id: 'R2', name: '入口灯箱', group: '器材布置', values: {kind: '器材区', width: 32, depth: 24, x: 150, y: 22, hinge: 0}, note: '背线藏于箱后，保留四周静态底距。'},
  {id: 'R3', name: '右侧进出带', group: '行走保留', values: {kind: '通道', width: 38, depth: 155, x: 177, y: 0, hinge: 0}, note: '这一带保持空置，不能用屏片临时分隔。'},
]

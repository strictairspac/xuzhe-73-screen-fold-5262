import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  {key: 'roomWidth', label: '展区净宽', type: 'number', unit: 'cm', min: 10, max: 1000, step: 0.1},
  {key: 'roomDepth', label: '展区净深', type: 'number', unit: 'cm', min: 10, max: 1000, step: 0.1},
  {key: 'x', label: '首屏外端起点 X', type: 'number', unit: 'cm', min: 0, max: 1000, step: 0.1},
  {key: 'y', label: '首屏外端起点 Y', type: 'number', unit: 'cm', min: 0, max: 1000, step: 0.1},
  {key: 'heading', label: '首屏相对 X 轴方向', type: 'number', unit: '°', min: -180, max: 180, step: 1},
  {key: 'middle', label: '中屏相对首屏转角', type: 'number', unit: '°', min: -180, max: 180, step: 1},
  {key: 'tail', label: '尾屏相对中屏转角', type: 'number', unit: '°', min: -180, max: 180, step: 1},
  {key: 'clearance', label: '墙边及保留区底距', type: 'number', unit: 'cm', min: 0, max: 50, step: 0.1},
]

export const scenarios: Scenario[] = [
  {name: '标准雁折', description: '从 (38, 60) 开始，避开入口灯箱和右侧通道。', values: {roomWidth: 215, roomDepth: 155, x: 38, y: 60, heading: 0, middle: 45, tail: -90, clearance: 3}},
  {name: '右移贴墙', description: '将同一折角右移并靠近入口，查看尾屏是否压入保留区。', values: {roomWidth: 215, roomDepth: 155, x: 63, y: 35, heading: 0, middle: 45, tail: -90, clearance: 3}},
  {name: '收折极限复核', description: '模拟两只合页旋至 175°，查看碰片和机械折角限制。', values: {roomWidth: 215, roomDepth: 155, x: 96, y: 83, heading: 0, middle: 175, tail: 175, clearance: 3}},
]

import type { Finding, Item, Parameters, PlotBlock, PlotPath, Result, Tone } from '../core/types'
import { advance, body, bounds, rectangle, touches, type Point, type Quad } from './geometry'

const panelTypes = ['首屏', '中屏', '尾屏']
const hingeZone = 6
const degrees = Math.PI / 180
const number = (value: string | number | undefined, fallback: number, min: number, max: number) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback
}
const cm = (value: number) => value.toFixed(1) + ' cm'

export type Panel = {item: Item; start: Point; heading: number; length: number; depth: number; shape: Quad}

export function panelRows(items: Item[]) {
  return panelTypes.map(type => items.filter(item => item.values.kind === type))
}

export function panelLayout(rows: Item[][], parameters: Parameters) {
  const start: Point = [number(parameters.x, 38, 0, 1000), number(parameters.y, 60, 0, 1000)]
  const changes = [
    number(parameters.heading, 0, -180, 180),
    number(parameters.middle, 45, -180, 180),
    number(parameters.tail, -90, -180, 180),
  ]
  const panels: Panel[] = []
  let head = 0
  let center = start
  for (const [index, [item]] of rows.entries()) {
    head += changes[index] * degrees
    const length = number(item.values.width, 52, 1, 1000)
    const depth = number(item.values.depth, 3, 0.5, 1000)
    const shape = body(center, head, length, depth)
    panels.push({item, start: center, heading: head, length, depth, shape})
    center = advance(center, length, head)
  }
  return { panels, changes }
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const roomWidth = number(parameters.roomWidth, 215, 10, 1000)
  const roomDepth = number(parameters.roomDepth, 155, 10, 1000)
  const clearance = number(parameters.clearance, 3, 0, 50)
  const obstacles = items.filter(item => item.values.kind === '器材区' || item.values.kind === '通道').map(item => ({
    item,
    x: number(item.values.x, 0, 0, 1000), y: number(item.values.y, 0, 0, 1000),
    width: number(item.values.width, 1, 1, 1000), depth: number(item.values.depth, 0.5, 0.5, 1000),
  }))
  const rows = panelRows(items)
  const incomplete = rows.flatMap((row, index) => row.length === 1 ? [] : [panelTypes[index]])
  if (incomplete.length) {
    return {
      headline: '需要唯一的首屏、中屏和尾屏记录',
      summary: `请复核 ${incomplete.join('、')}，每种只保留一条有效记录。`,
      metrics: [{label: '正确登记的屏片', value: String(3 - incomplete.length), detail: '最多计算三片'}, {label: '已登记占用区', value: String(obstacles.length), detail: '保留现有场地记录'}],
      findings: [], plot: {title: '待推算的折屏布局', unit: 'cm', variant: 'range', marks: []},
    }
  }

  const { panels, changes } = panelLayout(rows, parameters)
  const findings: Finding[] = []
  const problemPanels = new Set<string>()
  const problemAreas = new Set<string>()
  for (const [index, panel] of panels.entries()) {
    const item = panel.item
    const allowed = number(item.values.hinge, 0, 0, 180)
    if (index > 0 && Math.abs(changes[index]) > allowed) {
      problemPanels.add(item.id)
      findings.push({id: item.id + '-hinge', title: item.name, detail: `实际折角 ${Math.abs(changes[index])}°，前合页只允许 ${allowed}°。`, value: '折角超限', tone: 'warn'})
    }
    const footprint = bounds(panel.shape)
    if (footprint.left < clearance || footprint.top < clearance || footprint.right > roomWidth - clearance || footprint.bottom > roomDepth - clearance) {
      problemPanels.add(item.id)
      findings.push({id: item.id + '-wall', title: item.name, detail: `屏框超出室内预留 ${clearance} cm 后的边界。`, value: '越界', tone: 'warn'})
    }
  }

  for (const [index, first] of panels.entries()) {
    for (const [offset, second] of panels.slice(index + 1).entries()) {
      const adjacent = offset === 0
      const trimFirst = Math.min(hingeZone, first.length * 0.45)
      const trimSecond = Math.min(hingeZone, second.length * 0.45)
      const left = adjacent ? body(first.start, first.heading, first.length - trimFirst, first.depth) : first.shape
      const right = adjacent ? body(advance(second.start, trimSecond, second.heading), second.heading, second.length - trimSecond, second.depth) : second.shape
      const collision = adjacent ? touches(left, second.shape) || touches(first.shape, right) : touches(left, right)
      if (!collision) continue
      problemPanels.add(first.item.id)
      problemPanels.add(second.item.id)
      findings.push({id: first.item.id + '-' + second.item.id, title: `${first.item.name} / ${second.item.name}`, detail: adjacent ? '离开前后合页活动区后屏框仍贴合。' : '两块非相邻屏片的实厚投影接触。', value: '屏片相碰', tone: 'warn'})
    }
    for (const obstacle of obstacles) {
      const buffer = rectangle(obstacle.x - clearance, obstacle.y - clearance, obstacle.width + clearance * 2, obstacle.depth + clearance * 2)
      if (!touches(first.shape, buffer)) continue
      problemPanels.add(first.item.id)
      problemAreas.add(obstacle.item.id)
      findings.push({id: first.item.id + '-' + obstacle.item.id, title: `${first.item.name} / ${obstacle.item.name}`,
        detail: `屏片接触含 ${clearance} cm 底距的保留区。`, value: '占用冲突', tone: 'warn'})
    }
  }

  const envelope = bounds(panels.flatMap(panel => panel.shape))
  const along = envelope.right - envelope.left
  const height = envelope.bottom - envelope.top
  const conflictCount = findings.length
  const room = rectangle(0, 0, roomWidth, roomDepth)
  const all = bounds([...room, ...panels.flatMap(panel => panel.shape), ...obstacles.flatMap(area => rectangle(area.x, area.y, area.width, area.depth))])
  const pad = Math.max(8, Math.max(all.right - all.left, all.bottom - all.top) * 0.06)
  const move = (point: Point): Point => [point[0] - all.left + pad, point[1] - all.top + pad]
  const outline = (points: Quad, tone: Tone): PlotPath => ({points: [...points, points[0]].map(move), tone})
  const blocks: PlotBlock[] = obstacles.map(area => {
    const [x, y] = move([area.x, area.y])
    return {x, y, width: area.width, height: area.depth, label: area.item.name, tone: problemAreas.has(area.item.id) ? 'warn' : 'neutral'}
  })
  for (const panel of panels) {
    const box = bounds(panel.shape)
    const end = advance(panel.start, panel.length, panel.heading)
    findings.push({
      id: panel.item.id + '-coordinates', title: panel.item.name, value: problemPanels.has(panel.item.id) ? '待调摆位' : '屏框通过',
      detail: `从 (${panel.start.map(x => x.toFixed(1)).join(', ')}) 到 (${end.map(x => x.toFixed(1)).join(', ')})，投影宽 ${cm(box.right - box.left)}。`,
      tone: problemPanels.has(panel.item.id) ? 'neutral' : 'good',
    })
  }
  return {
    headline: conflictCount ? `试摆发现 ${conflictCount} 处冲突` : '三折屏摆位通过',
    summary: '俯视图按登记的合页次序展开，暖色边框表示屏片待调。外接矩形面积包含折角间的空地。',
    metrics: [
      {label: '外接占地', value: `${along.toFixed(1)} × ${height.toFixed(1)} cm`, detail: `外接面积 ${(along * height / 10000).toFixed(3)} m²`},
      {label: '涉及屏片', value: `${problemPanels.size} / 3 片`, detail: '每块责任屏片在这里只计一次'},
      {label: '涉及保留区', value: `${problemAreas.size} / ${obstacles.length} 处`, detail: `各边以 ${clearance} cm 底距检查`},
    ],
    findings,
    plot: {
      title: '展区平面与屏片横向占地',
      unit: 'cm',
      variant: 'range',
      marks: panels.map(panel => {
        const box = bounds(panel.shape)
        return {label: panel.item.name, value: Number((box.right - box.left).toFixed(1)), limit: panel.length}
      }),
      layout: {width: all.right - all.left + 2 * pad, height: all.bottom - all.top + 2 * pad, blocks,
        paths: [outline(room, 'neutral'), ...panels.map(panel => outline(panel.shape, problemPanels.has(panel.item.id) ? 'warn' : 'good'))]},
    },
  }
}

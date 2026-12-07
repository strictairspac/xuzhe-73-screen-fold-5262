import type { Item, Parameters } from '../core/types'
import { panelLayout, panelRows } from './analysis'
import { bounds, type Point } from './geometry'

// 纸型：正度全开纸。纸边留白不算铺幅，拼缝处相邻两张相搭 2 cm。
export const paper = { width: 78.7, height: 109.2, margin: 2, overlap: 2 }
// 现场只剩 3 张纸，下一场想留 1 张备用。
export const stock = { total: 3, reserve: 1 }
// 孔位到纸边至少留 0.5 cm，才算完整落在整张纸上。
const holeGuard = 0.5
const epsilon = 1e-9

export type SheetHole = { label: string; short: string; x: number; y: number; edge: number; master: boolean; usable: boolean }
export type SheetJoin = { side: '左' | '右' | '上' | '下'; neighbor: number }
export type PlanSheet = {
  index: number
  x: number
  y: number
  width: number
  height: number
  key: string
  holes: SheetHole[]
  joins: SheetJoin[]
}
export type PlanHole = { label: string; short: string; x: number; y: number; inSeam: boolean; clipped: boolean; master: number }
export type PlanSeam = { x: number; y: number; width: number; height: number }
export type SheetingPlan = {
  template: { x: number; y: number; width: number; height: number }
  outline: Point[][]
  sheets: PlanSheet[]
  seams: PlanSeam[]
  holes: PlanHole[]
  printable: { width: number; height: number }
  recommendation: string
  used: number
  stock: number
  reserve: number
}

const round = (value: number) => Math.round(value * 100) / 100

// 纸张指纹：孔位、轮廓和搭边在原地都对得上，指纹才相同。
function fingerprint(parts: unknown) {
  const text = JSON.stringify(parts)
  let hash = 5381
  for (let index = 0; index < text.length; index++) hash = ((hash << 5) + hash + text.charCodeAt(index)) >>> 0
  return hash.toString(16).padStart(8, '0')
}

function axisCount(span: number, printable: number) {
  return printable <= paper.overlap ? Infinity : Math.max(1, Math.ceil((span - paper.overlap) / (printable - paper.overlap)))
}

function axisTiles(start: number, span: number, printable: number, count: number) {
  const cover = count * printable - (count - 1) * paper.overlap
  const first = start - (cover - span) / 2
  return Array.from({ length: count }, (_, index) => {
    const from = first + index * (printable - paper.overlap)
    return { from, to: from + printable }
  })
}

export function planSheeting(items: Item[], parameters: Parameters): SheetingPlan | undefined {
  const rows = panelRows(items)
  if (rows.some(row => row.length !== 1)) return undefined
  const { panels } = panelLayout(rows, parameters)
  const holeSource = panels.slice(1).map((panel, index) => ({
    label: `合页孔 ${index + 1}(${panels[index].item.values.kind}×${panel.item.values.kind})`,
    short: `孔${index + 1}`,
    x: panel.start[0],
    y: panel.start[1],
  }))
  const outline = panels.map(panel => panel.shape)
  const box = bounds([...outline.flat(), ...holeSource.map(hole => [hole.x, hole.y] as Point)])
  const template = { x: box.left, y: box.top, width: box.right - box.left, height: box.bottom - box.top }
  const printable = { width: paper.width - paper.margin * 2, height: paper.height - paper.margin * 2 }
  // 纸可以横竖放，先选张数更少的放法，张数相同选铺幅更省的。
  const orientation = [
    { x: printable.width, y: printable.height },
    { x: printable.height, y: printable.width },
  ].map(option => ({ ...option, nx: axisCount(template.width, option.x), ny: axisCount(template.height, option.y) }))
    .sort((a, b) => (a.nx * a.ny - b.nx * b.ny) || (a.nx * a.x * a.ny * a.y - b.nx * b.x * b.ny * b.y))[0]

  let nx = orientation.nx
  let ny = orientation.ny
  let rects: { index: number; x: number; y: number; width: number; height: number }[] = []
  let holes: PlanHole[] = []
  // 若有孔被纸边切断，沿分张轴加纸重排，直到孔完整或纸用完。
  for (;;) {
    const xTiles = axisTiles(template.x, template.width, orientation.x, nx)
    const yTiles = axisTiles(template.y, template.height, orientation.y, ny)
    rects = yTiles.flatMap((tileY, row) => xTiles.map((tileX, col) => ({
      index: row * xTiles.length + col + 1, x: tileX.from, y: tileY.from, width: orientation.x, height: orientation.y,
    })))
    holes = holeSource.map(source => {
      const hits = rects
        .filter(rect => source.x >= rect.x - epsilon && source.x <= rect.x + rect.width + epsilon && source.y >= rect.y - epsilon && source.y <= rect.y + rect.height + epsilon)
        .map(rect => ({ rect, edge: Math.min(source.x - rect.x, rect.x + rect.width - source.x, source.y - rect.y, rect.y + rect.height - source.y) }))
      const best = hits.reduce((keep, hit) => hit.edge > keep.edge ? hit : keep, hits[0] ?? { rect: undefined, edge: -Infinity })
      return { ...source, inSeam: hits.length > 1, clipped: !best.rect || best.edge < holeGuard, master: best.rect?.index ?? 0 }
    })
    if (!holes.some(hole => hole.clipped) || nx * ny >= stock.total) break
    if (template.width >= template.height) nx += 1
    else ny += 1
  }

  const seams: (PlanSeam & { a: number; b: number })[] = []
  for (const [offset, first] of rects.entries()) {
    for (const second of rects.slice(offset + 1)) {
      const x = Math.max(first.x, second.x)
      const y = Math.max(first.y, second.y)
      const width = Math.min(first.x + first.width, second.x + second.width) - x
      const height = Math.min(first.y + first.height, second.y + second.height) - y
      if (width > 0.01 && height > 0.01) seams.push({ x, y, width, height, a: first.index, b: second.index })
    }
  }

  const outlineKey = outline.map(quad => quad.map(point => [round(point[0]), round(point[1])]))
  const sheets: PlanSheet[] = rects.map(rect => {
    const sheetHoles: SheetHole[] = holeSource.flatMap((source, holeIndex) => {
      if (source.x < rect.x - epsilon || source.x > rect.x + rect.width + epsilon || source.y < rect.y - epsilon || source.y > rect.y + rect.height + epsilon) return []
      const edge = Math.min(source.x - rect.x, rect.x + rect.width - source.x, source.y - rect.y, rect.y + rect.height - source.y)
      return [{ ...source, edge, master: holes[holeIndex].master === rect.index, usable: edge >= holeGuard }]
    })
    const joins: SheetJoin[] = seams.flatMap(seam => {
      if (seam.a !== rect.index && seam.b !== rect.index) return []
      const neighbor = seam.a === rect.index ? seam.b : seam.a
      const side: SheetJoin['side'] = seam.width < seam.height
        ? (rect.x + rect.width / 2 < seam.x + seam.width / 2 ? '右' : '左')
        : (rect.y + rect.height / 2 < seam.y + seam.height / 2 ? '下' : '上')
      return [{ side, neighbor }]
    })
    const key = fingerprint({
      sheet: rect.index,
      cover: [round(rect.x), round(rect.y), round(rect.width), round(rect.height)],
      holes: sheetHoles.map(hole => [hole.short, round(hole.x), round(hole.y)]),
      outline: outlineKey,
      overlap: paper.overlap,
    })
    return { ...rect, holes: sheetHoles, joins, key }
  })

  const used = sheets.length
  const spare = stock.total - used
  const clipped = holes.filter(hole => hole.clipped)
  const seamHoles = holes.filter(hole => hole.inSeam && !hole.clipped)
  let recommendation: string
  if (used > stock.total) {
    recommendation = `铺满纸样需要 ${used} 张，现场只剩 ${stock.total} 张，请先补纸再分张。`
  } else if (clipped.length) {
    recommendation = `${clipped.map(hole => hole.label).join('、')}被纸边切断，${stock.total} 张纸内排不出完整孔位，请补纸后重排。`
  } else {
    const seamText = seamHoles.length
      ? `${seamHoles.map(hole => hole.short).join('、')}落在 ${paper.overlap} cm 搭边内，相邻两张各自完整印出，${seamHoles.map(hole => `${hole.short}以第 ${hole.master} 张为打孔基准`).join('，')}，另一张同一孔作校对；`
      : '拼缝不穿孔，孔位各自完整落在单张纸内；'
    const spareText = spare >= stock.reserve ? `剩 ${spare} 张留作下一场备用，不必为挪拼缝加纸。` : '本场不留备用纸。'
    recommendation = `推荐用 ${used} 张铺满：${seamText}${spareText}`
  }

  return {
    template, outline, sheets, holes, printable, recommendation,
    seams: seams.map(({ x, y, width, height }) => ({ x, y, width, height })),
    used, stock: stock.total, reserve: stock.reserve,
  }
}

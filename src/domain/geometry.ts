export type Point = [number, number]
export type Quad = [Point, Point, Point, Point]

const epsilon = 1e-8

export function advance([x, y]: Point, distance: number, angle: number): Point {
  return [x + distance * Math.cos(angle), y + distance * Math.sin(angle)]
}

export function body(first: Point, direction: number, length: number, thickness: number): Quad {
  const last = advance(first, length, direction)
  const half = thickness / 2
  const normal = direction + Math.PI / 2
  return [advance(first, half, normal), advance(last, half, normal), advance(last, -half, normal), advance(first, -half, normal)]
}

export function bounds(points: Point[]) {
  return points.reduce(({left, right, top, bottom}, [x, y]) => ({
    left: Math.min(left, x), right: Math.max(right, x), top: Math.min(top, y), bottom: Math.max(bottom, y),
  }), {left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity})
}

export function rectangle(left: number, top: number, width: number, depth: number): Quad {
  return [[left, top], [left + width, top], [left + width, top + depth], [left, top + depth]]
}

export function touches(a: Quad, b: Quad): boolean {
  return [a, b].every(quad => [0, 1].every(index => {
    const [x, y] = quad[index]
    const [nextX, nextY] = quad[index + 1]
    const length = Math.hypot(nextX - x, nextY - y)
    if (length < epsilon) return true
    const normalX = -(nextY - y) / length
    const normalY = (nextX - x) / length
    const project = (shape: Quad) => shape.map(([px, py]) => px * normalX + py * normalY)
    const p = project(a)
    const q = project(b)
    return Math.max(...p) + epsilon >= Math.min(...q) && Math.max(...q) + epsilon >= Math.min(...p)
  }))
}

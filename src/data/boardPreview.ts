import type { PreviewCell } from '../ui/BoardPreview'

export const boardWidth = 4
export const boardHeight = 4

const voidCells = new Set(['3-3'])
const wallCells = new Set(['2-2'])
const exitCells = new Set(['3-2'])

export const previewCells: PreviewCell[] = Array.from(
  { length: boardWidth * boardHeight },
  (_, index) => {
    const x = index % boardWidth
    const y = Math.floor(index / boardWidth)
    const key = `${x}-${y}`

    let kind: PreviewCell['kind'] = 'floor'

    if (voidCells.has(key)) {
      kind = 'void'
    } else if (wallCells.has(key)) {
      kind = 'wall'
    } else if (exitCells.has(key)) {
      kind = 'exit'
    }

    return { x, y, key, kind }
  },
)

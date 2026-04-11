import { fifteenPuzzleRule } from '../rules/fifteen'
import type { TilePuzzleDefinition } from '../types'

export function createFifteenPuzzle(
  width = 4,
  height = 4,
): TilePuzzleDefinition {
  const tileCount = width * height - 1
  const pieces = Array.from({ length: tileCount }, (_, index) => ({
    id: `tile-${index + 1}`,
    value: index + 1,
    position: {
      x: index % width,
      y: Math.floor(index / width),
    },
  }))

  return {
    id: `fifteen-${width}x${height}`,
    title: '15パズル',
    board: {
      width,
      height,
    },
    pieces,
    emptyCell: { x: width - 1, y: height - 1 },
    rule: fifteenPuzzleRule,
  }
}

export const fifteenPuzzle = createFifteenPuzzle()

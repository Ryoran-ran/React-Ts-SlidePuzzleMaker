import { fifteenPuzzleRule } from '../rules/fifteen'
import type { TilePuzzleDefinition } from '../types'

export const fifteenPuzzle: TilePuzzleDefinition = {
  id: 'fifteen-classic',
  title: '15パズル',
  board: {
    width: 4,
    height: 4,
  },
  pieces: [
    { id: 'tile-1', value: 1, position: { x: 0, y: 0 } },
    { id: 'tile-2', value: 2, position: { x: 1, y: 0 } },
    { id: 'tile-3', value: 3, position: { x: 2, y: 0 } },
    { id: 'tile-4', value: 4, position: { x: 3, y: 0 } },
    { id: 'tile-5', value: 5, position: { x: 0, y: 1 } },
    { id: 'tile-6', value: 6, position: { x: 1, y: 1 } },
    { id: 'tile-7', value: 7, position: { x: 2, y: 1 } },
    { id: 'tile-8', value: 8, position: { x: 3, y: 1 } },
    { id: 'tile-9', value: 9, position: { x: 0, y: 2 } },
    { id: 'tile-10', value: 10, position: { x: 1, y: 2 } },
    { id: 'tile-11', value: 11, position: { x: 2, y: 2 } },
    { id: 'tile-12', value: 12, position: { x: 3, y: 2 } },
    { id: 'tile-13', value: 13, position: { x: 0, y: 3 } },
    { id: 'tile-14', value: 14, position: { x: 1, y: 3 } },
    { id: 'tile-15', value: 15, position: { x: 2, y: 3 } },
  ],
  emptyCell: { x: 3, y: 3 },
  rule: fifteenPuzzleRule,
}

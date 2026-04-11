import type { PuzzleCatalogEntry } from './types'
import { createFifteenPuzzle } from '../../game/puzzles/fifteen'
import type { TilePuzzleDefinition } from '../../game/types'

export const fifteenCatalog: Array<PuzzleCatalogEntry<TilePuzzleDefinition>> = [
  {
    id: 'fifteen-easy-3x3',
    title: '3x3',
    difficulty: 'easy',
    puzzle: createFifteenPuzzle(3, 3),
  },
  {
    id: 'fifteen-normal-4x4',
    title: '4x4',
    difficulty: 'normal',
    puzzle: createFifteenPuzzle(4, 4),
  },
  {
    id: 'fifteen-hard-5x5',
    title: '5x5',
    difficulty: 'hard',
    puzzle: createFifteenPuzzle(5, 5),
  },
  {
    id: 'fifteen-hard-6x6',
    title: '6x6',
    difficulty: 'hard',
    puzzle: createFifteenPuzzle(6, 6),
  },
]

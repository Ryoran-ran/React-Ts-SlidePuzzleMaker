import { listMovableTileIds, moveTileTowardEmpty } from '../rules/fifteen'
import type { TilePuzzleDefinition } from '../types'

interface ShuffleOptions {
  iterations?: number
}

export function shuffleFifteenPuzzle(
  puzzle: TilePuzzleDefinition,
  options: ShuffleOptions = {},
): TilePuzzleDefinition {
  const iterations = options.iterations ?? 120

  let nextPuzzle = puzzle
  let previousEmptyKey = `${puzzle.emptyCell.x},${puzzle.emptyCell.y}`

  for (let index = 0; index < iterations; index += 1) {
    const movableIds = listMovableTileIds(nextPuzzle.pieces, nextPuzzle.emptyCell)

    const candidateIds = movableIds.filter((pieceId) => {
      const piece = nextPuzzle.pieces.find((item) => item.id === pieceId)
      if (!piece) {
        return false
      }

      const pieceKey = `${piece.position.x},${piece.position.y}`
      return movableIds.length === 1 || pieceKey !== previousEmptyKey
    })

    const pool = candidateIds.length > 0 ? candidateIds : movableIds
    const randomPieceId = pool[Math.floor(Math.random() * pool.length)]
    const currentEmptyKey = `${nextPuzzle.emptyCell.x},${nextPuzzle.emptyCell.y}`

    nextPuzzle = moveTileTowardEmpty(nextPuzzle, randomPieceId)
    previousEmptyKey = currentEmptyKey
  }

  return nextPuzzle
}

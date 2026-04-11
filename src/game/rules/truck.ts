import type { GridPosition, PuzzleRuleDefinition } from '../types'
import type { TruckPiece, TruckPuzzleDefinition } from '../truck/types'

export const truckPuzzleRule: PuzzleRuleDefinition = {
  id: 'truck-puzzle',
  label: 'トラックパズル',
  description: '車両を向きに沿って1マスずつ動かし、赤いトラックを出口まで運ぶ。',
}

function getTruckSize(piece: TruckPiece): { width: number; height: number } {
  return piece.orientation === 'horizontal'
    ? { width: piece.length, height: 1 }
    : { width: 1, height: piece.length }
}

function getOccupiedCells(piece: TruckPiece): GridPosition[] {
  const size = getTruckSize(piece)
  const cells: GridPosition[] = []

  for (let y = 0; y < size.height; y += 1) {
    for (let x = 0; x < size.width; x += 1) {
      cells.push({
        x: piece.position.x + x,
        y: piece.position.y + y,
      })
    }
  }

  return cells
}

function overlaps(a: TruckPiece, b: TruckPiece): boolean {
  const aSize = getTruckSize(a)
  const bSize = getTruckSize(b)

  return !(
    a.position.x + aSize.width <= b.position.x ||
    b.position.x + bSize.width <= a.position.x ||
    a.position.y + aSize.height <= b.position.y ||
    b.position.y + bSize.height <= a.position.y
  )
}

function listDirections(piece: TruckPiece): GridPosition[] {
  return piece.orientation === 'horizontal'
    ? [
        { x: -1, y: 0 },
        { x: 1, y: 0 },
      ]
    : [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
      ]
}

export function canMoveTruckPiece(
  puzzle: TruckPuzzleDefinition,
  piece: TruckPiece,
  direction: GridPosition,
): boolean {
  const allowedDirections = listDirections(piece)
  const isAllowed = allowedDirections.some(
    (item) => item.x === direction.x && item.y === direction.y,
  )

  if (!isAllowed) {
    return false
  }

  const shiftedPiece: TruckPiece = {
    ...piece,
    position: {
      x: piece.position.x + direction.x,
      y: piece.position.y + direction.y,
    },
  }

  for (const cell of getOccupiedCells(shiftedPiece)) {
    if (
      cell.x < 0 ||
      cell.y < 0 ||
      cell.x >= puzzle.board.width ||
      cell.y >= puzzle.board.height
    ) {
      return false
    }
  }

  return !puzzle.pieces.some((other) => {
    if (other.id === piece.id) {
      return false
    }

    return overlaps(shiftedPiece, other)
  })
}

export function listTruckMoves(
  puzzle: TruckPuzzleDefinition,
  piece: TruckPiece,
): GridPosition[] {
  return listDirections(piece).filter((direction) =>
    canMoveTruckPiece(puzzle, piece, direction),
  )
}

export function moveTruckPiece(
  puzzle: TruckPuzzleDefinition,
  pieceId: string,
  direction: GridPosition,
): TruckPuzzleDefinition {
  const piece = puzzle.pieces.find((item) => item.id === pieceId)
  if (!piece || !canMoveTruckPiece(puzzle, piece, direction)) {
    return puzzle
  }

  return {
    ...puzzle,
    pieces: puzzle.pieces.map((item) =>
      item.id === pieceId
        ? {
            ...item,
            position: {
              x: item.position.x + direction.x,
              y: item.position.y + direction.y,
            },
          }
        : item,
    ),
  }
}

export function doesTruckSwipeMatchMove(
  puzzle: TruckPuzzleDefinition,
  piece: TruckPiece,
  swipe: GridPosition,
): boolean {
  return listTruckMoves(puzzle, piece).some(
    (direction) => direction.x === swipe.x && direction.y === swipe.y,
  )
}

export function isTruckPuzzleSolved(puzzle: TruckPuzzleDefinition): boolean {
  const goalPiece = puzzle.pieces.find((piece) => piece.isGoal)
  if (!goalPiece || goalPiece.orientation !== 'horizontal') {
    return false
  }

  return (
    goalPiece.position.y === puzzle.goalRow &&
    goalPiece.position.x + goalPiece.length - 1 === puzzle.board.width - 1
  )
}

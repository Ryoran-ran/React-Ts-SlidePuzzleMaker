import type { GridPosition, PuzzleRuleDefinition } from '../types'
import type { HakoiriPiece, HakoiriPuzzleDefinition } from '../hakoiri/types'

export const hakoiriRule: PuzzleRuleDefinition = {
  id: 'hakoiri-musume',
  label: '箱入り娘',
  description: 'コマを1マスずつスライドし、主役の2x2コマを出口まで運ぶ。',
}

const directions: GridPosition[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
]

function getOccupiedCells(piece: HakoiriPiece): GridPosition[] {
  const cells: GridPosition[] = []

  for (let y = 0; y < piece.height; y += 1) {
    for (let x = 0; x < piece.width; x += 1) {
      cells.push({
        x: piece.position.x + x,
        y: piece.position.y + y,
      })
    }
  }

  return cells
}

function overlaps(a: HakoiriPiece, b: HakoiriPiece): boolean {
  return !(
    a.position.x + a.width <= b.position.x ||
    b.position.x + b.width <= a.position.x ||
    a.position.y + a.height <= b.position.y ||
    b.position.y + b.height <= a.position.y
  )
}

export function canMoveHakoiriPiece(
  puzzle: HakoiriPuzzleDefinition,
  piece: HakoiriPiece,
  direction: GridPosition,
): boolean {
  const shiftedPiece: HakoiriPiece = {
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

export function listHakoiriMoves(
  puzzle: HakoiriPuzzleDefinition,
  piece: HakoiriPiece,
): GridPosition[] {
  return directions.filter((direction) =>
    canMoveHakoiriPiece(puzzle, piece, direction),
  )
}

export function moveHakoiriPiece(
  puzzle: HakoiriPuzzleDefinition,
  pieceId: string,
  direction: GridPosition,
): HakoiriPuzzleDefinition {
  const piece = puzzle.pieces.find((item) => item.id === pieceId)
  if (!piece || !canMoveHakoiriPiece(puzzle, piece, direction)) {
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

export function getSingleTapMoveDirection(
  puzzle: HakoiriPuzzleDefinition,
  piece: HakoiriPiece,
): GridPosition | null {
  const moves = listHakoiriMoves(puzzle, piece)
  return moves.length === 1 ? moves[0] : null
}

export function doesHakoiriSwipeMatchMove(
  puzzle: HakoiriPuzzleDefinition,
  piece: HakoiriPiece,
  swipe: GridPosition,
): boolean {
  return listHakoiriMoves(puzzle, piece).some(
    (direction) => direction.x === swipe.x && direction.y === swipe.y,
  )
}

export function isHakoiriSolved(puzzle: HakoiriPuzzleDefinition): boolean {
  const goalPiece = puzzle.pieces.find((piece) => piece.isGoal)
  if (!goalPiece) {
    return false
  }

  return (
    goalPiece.position.x === puzzle.goalPosition.x &&
    goalPiece.position.y === puzzle.goalPosition.y
  )
}

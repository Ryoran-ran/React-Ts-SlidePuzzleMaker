import type {
  GridPosition,
  PuzzleRuleDefinition,
  TilePiece,
  TilePuzzleDefinition,
} from '../types'

export const fifteenPuzzleRule: PuzzleRuleDefinition = {
  id: 'fifteen-puzzle',
  label: '15パズル',
  description: 'タイルをクリックすると、空白マスの方向へ同じ行または列のタイルをまとめてスライドできる。',
}

function isWithinRange(value: number, start: number, end: number): boolean {
  return value >= Math.min(start, end) && value <= Math.max(start, end)
}

function getOccupiedPiece(
  pieces: TilePiece[],
  position: GridPosition,
): TilePiece | undefined {
  return pieces.find(
    (piece) =>
      piece.position.x === position.x && piece.position.y === position.y,
  )
}

function getSlideDirection(
  piece: TilePiece,
  emptyCell: GridPosition,
): GridPosition | null {
  if (piece.position.x === emptyCell.x) {
    return {
      x: 0,
      y: Math.sign(emptyCell.y - piece.position.y),
    }
  }

  if (piece.position.y === emptyCell.y) {
    return {
      x: Math.sign(emptyCell.x - piece.position.x),
      y: 0,
    }
  }

  return null
}

function hasContinuousPath(
  pieces: TilePiece[],
  piece: TilePiece,
  emptyCell: GridPosition,
): boolean {
  const direction = getSlideDirection(piece, emptyCell)
  if (!direction) {
    return false
  }

  if (direction.x !== 0) {
    for (let x = piece.position.x + direction.x; x !== emptyCell.x; x += direction.x) {
      if (!getOccupiedPiece(pieces, { x, y: piece.position.y })) {
        return false
      }
    }
  }

  if (direction.y !== 0) {
    for (let y = piece.position.y + direction.y; y !== emptyCell.y; y += direction.y) {
      if (!getOccupiedPiece(pieces, { x: piece.position.x, y })) {
        return false
      }
    }
  }

  return true
}

export function canMoveTile(
  piece: TilePiece,
  emptyCell: GridPosition,
  pieces: TilePiece[],
): boolean {
  return hasContinuousPath(pieces, piece, emptyCell)
}

export function listMovableTileIds(
  pieces: TilePiece[],
  emptyCell: GridPosition,
): string[] {
  return pieces
    .filter((piece) => canMoveTile(piece, emptyCell, pieces))
    .map((piece) => piece.id)
}

export function moveTileTowardEmpty(
  puzzle: TilePuzzleDefinition,
  pieceId: string,
): TilePuzzleDefinition {
  const selectedPiece = puzzle.pieces.find((piece) => piece.id === pieceId)
  if (!selectedPiece) {
    return puzzle
  }

  const direction = getSlideDirection(selectedPiece, puzzle.emptyCell)
  if (!direction || !hasContinuousPath(puzzle.pieces, selectedPiece, puzzle.emptyCell)) {
    return puzzle
  }

  const affectedPieces = puzzle.pieces.filter((piece) => {
    if (direction.x !== 0) {
      return (
        piece.position.y === selectedPiece.position.y &&
        isWithinRange(piece.position.x, selectedPiece.position.x, puzzle.emptyCell.x)
      )
    }

    return (
      piece.position.x === selectedPiece.position.x &&
      isWithinRange(piece.position.y, selectedPiece.position.y, puzzle.emptyCell.y)
    )
  })

  const movedPieces = puzzle.pieces.map((piece) => {
    const shouldMove = affectedPieces.some((item) => item.id === piece.id)
    if (!shouldMove) {
      return piece
    }

    return {
      ...piece,
      position: {
        x: piece.position.x + direction.x,
        y: piece.position.y + direction.y,
      },
    }
  })

  return {
    ...puzzle,
    pieces: movedPieces,
    emptyCell: {
      x: selectedPiece.position.x,
      y: selectedPiece.position.y,
    },
  }
}

export function doesSwipeMatchEmptyDirection(
  piece: TilePiece,
  emptyCell: GridPosition,
  swipe: GridPosition,
): boolean {
  const direction = getSlideDirection(piece, emptyCell)
  if (!direction) {
    return false
  }

  return direction.x === swipe.x && direction.y === swipe.y
}

export function isFifteenPuzzleSolved(puzzle: TilePuzzleDefinition): boolean {
  if (
    puzzle.emptyCell.x !== puzzle.board.width - 1 ||
    puzzle.emptyCell.y !== puzzle.board.height - 1
  ) {
    return false
  }

  return puzzle.pieces.every((piece) => {
    const expectedIndex = piece.value - 1
    const expectedX = expectedIndex % puzzle.board.width
    const expectedY = Math.floor(expectedIndex / puzzle.board.width)

    return piece.position.x === expectedX && piece.position.y === expectedY
  })
}

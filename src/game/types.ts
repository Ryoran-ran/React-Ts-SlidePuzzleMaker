export interface GridPosition {
  x: number
  y: number
}

export interface TilePiece {
  id: string
  value: number
  position: GridPosition
}

export interface PuzzleBoardDefinition {
  width: number
  height: number
}

export interface PuzzleRuleDefinition {
  id: string
  label: string
  description: string
}

export interface TilePuzzleDefinition {
  id: string
  title: string
  board: PuzzleBoardDefinition
  pieces: TilePiece[]
  emptyCell: GridPosition
  rule: PuzzleRuleDefinition
}

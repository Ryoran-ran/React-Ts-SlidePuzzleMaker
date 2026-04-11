import type { GridPosition, PuzzleBoardDefinition, PuzzleRuleDefinition } from '../types'

export interface HakoiriPiece {
  id: string
  label: string
  position: GridPosition
  width: number
  height: number
  color: string
  isGoal?: boolean
}

export interface HakoiriPuzzleDefinition {
  id: string
  title: string
  board: PuzzleBoardDefinition
  pieces: HakoiriPiece[]
  goalPosition: GridPosition
  rule: PuzzleRuleDefinition
}

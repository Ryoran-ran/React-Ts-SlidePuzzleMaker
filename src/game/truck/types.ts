import type { GridPosition, PuzzleBoardDefinition, PuzzleRuleDefinition } from '../types'

export type TruckOrientation = 'horizontal' | 'vertical'

export interface TruckPiece {
  id: string
  label: string
  position: GridPosition
  length: number
  orientation: TruckOrientation
  color: string
  isGoal?: boolean
}

export interface TruckPuzzleDefinition {
  id: string
  title: string
  board: PuzzleBoardDefinition
  pieces: TruckPiece[]
  goalRow: number
  rule: PuzzleRuleDefinition
}

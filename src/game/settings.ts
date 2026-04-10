export type PuzzleInteractionMode = 'tap' | 'drag'

export interface PuzzleMotionSettings {
  interactionMode: PuzzleInteractionMode
  animateTileMove: boolean
}

export const defaultPuzzleMotionSettings: PuzzleMotionSettings = {
  interactionMode: 'tap',
  animateTileMove: true,
}

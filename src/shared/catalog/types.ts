export type PuzzleDifficulty = 'easy' | 'normal' | 'hard'

export interface PuzzleCatalogEntry<TPuzzle> {
  id: string
  title: string
  difficulty: PuzzleDifficulty
  puzzle: TPuzzle
}

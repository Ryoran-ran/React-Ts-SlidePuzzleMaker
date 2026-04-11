import type { ReactNode } from 'react'
import type { PuzzleDifficulty, PuzzleCatalogEntry } from '../catalog/types'

interface PuzzleCatalogProps<TPuzzle> {
  entries: Array<PuzzleCatalogEntry<TPuzzle>>
  selectedId?: string
  onSelect: (id: string) => void
  renderPreview?: (entry: PuzzleCatalogEntry<TPuzzle>) => ReactNode
}

const difficultyLabels: Record<PuzzleDifficulty, string> = {
  easy: '初級',
  normal: '中級',
  hard: '上級',
}

export function PuzzleCatalog<TPuzzle>({
  entries,
  selectedId,
  onSelect,
  renderPreview,
}: PuzzleCatalogProps<TPuzzle>) {
  const grouped = {
    easy: entries.filter((entry) => entry.difficulty === 'easy'),
    normal: entries.filter((entry) => entry.difficulty === 'normal'),
    hard: entries.filter((entry) => entry.difficulty === 'hard'),
  }

  return (
    <div className="catalog-groups">
      {(Object.keys(grouped) as PuzzleDifficulty[]).map((difficulty) =>
        grouped[difficulty].length > 0 ? (
          <section key={difficulty} className="catalog-group">
            <p className="catalog-label">{difficultyLabels[difficulty]}</p>
            <div className="catalog-list">
              {grouped[difficulty].map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={
                    entry.id === selectedId
                      ? 'catalog-button active'
                      : 'catalog-button'
                  }
                  onClick={() => onSelect(entry.id)}
                >
                  <span className="catalog-button-content">
                    {renderPreview ? renderPreview(entry) : null}
                    <span className="catalog-button-title">{entry.title}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null,
      )}
    </div>
  )
}

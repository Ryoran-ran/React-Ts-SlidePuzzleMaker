import { useEffect, useRef, useState } from 'react'
import { truckCatalog, truckPuzzle } from '../game/puzzles/truck'
import { defaultPuzzleMotionSettings } from '../game/settings'
import type { TruckPiece, TruckPuzzleDefinition } from '../game/truck/types'
import { isTruckPuzzleSolved, moveTruckPiece } from '../game/rules/truck'
import type { PuzzleCatalogEntry } from '../shared/catalog/types'
import { usePlayTimer } from '../shared/hooks/usePlayTimer'
import { useUndoRedoState } from '../shared/hooks/useUndoRedoState'
import { ClearOverlay } from '../shared/ui/ClearOverlay'
import { PlayStats } from '../shared/ui/PlayStats'
import { PuzzleCatalog } from '../shared/ui/PuzzleCatalog'
import { ResetButton } from '../shared/ui/ResetButton'
import { UndoRedoControls } from '../shared/ui/UndoRedoControls'
import { TruckBoard } from '../ui/TruckBoard'

interface TruckPuzzleModeProps {
  showSettings?: boolean
}

function cloneTruckPuzzle(puzzle: TruckPuzzleDefinition): TruckPuzzleDefinition {
  return {
    ...puzzle,
    board: { ...puzzle.board },
    goalRow: puzzle.goalRow,
    pieces: puzzle.pieces.map((piece) => ({
      ...piece,
      position: { ...piece.position },
    })),
    rule: { ...puzzle.rule },
  }
}

function getPieceSize(piece: TruckPiece): { width: number; height: number } {
  return piece.orientation === 'horizontal'
    ? { width: piece.length, height: 1 }
    : { width: 1, height: piece.length }
}

export function TruckPuzzleMode({ showSettings = false }: TruckPuzzleModeProps) {
  const history = useUndoRedoState(truckPuzzle)
  const timer = usePlayTimer()
  const [showClearEffect, setShowClearEffect] = useState(false)
  const [selectedProblemId, setSelectedProblemId] = useState(truckCatalog[0].id)
  const [isCourseMenuOpen, setIsCourseMenuOpen] = useState(false)
  const puzzle = history.present
  const selectedProblem =
    truckCatalog.find((entry) => entry.id === selectedProblemId) ?? truckCatalog[0]
  const isSolved = isTruckPuzzleSolved(puzzle)
  const previousSolvedRef = useRef(isSolved)
  const suppressNextClearEffectRef = useRef(false)

  useEffect(() => {
    if (suppressNextClearEffectRef.current) {
      suppressNextClearEffectRef.current = false
      previousSolvedRef.current = isSolved
      setShowClearEffect(false)
      return undefined
    }

    if (!previousSolvedRef.current && isSolved) {
      timer.stop()
      setShowClearEffect(true)

      const timeoutId = window.setTimeout(() => {
        setShowClearEffect(false)
      }, 2200)

      previousSolvedRef.current = isSolved
      return () => window.clearTimeout(timeoutId)
    }

    previousSolvedRef.current = isSolved
    return undefined
  }, [isSolved, timer])

  const applyNextPuzzle = (
    updater: (current: TruckPuzzleDefinition) => TruckPuzzleDefinition,
  ) => {
    const next = updater(history.present)
    if (next !== history.present && history.moveCount === 0) {
      timer.start()
    }
    history.push(next)
  }

  const selectProblem = (problemId: string) => {
    const selected = truckCatalog.find((entry) => entry.id === problemId)
    if (!selected) {
      return
    }

    setSelectedProblemId(problemId)
    setShowClearEffect(false)
    suppressNextClearEffectRef.current = true
    timer.reset()
    history.reset(cloneTruckPuzzle(selected.puzzle))
    setIsCourseMenuOpen(false)
  }

  const renderCoursePreview = (
    entry: PuzzleCatalogEntry<TruckPuzzleDefinition>,
  ) => {
    const boardWidth = entry.puzzle.board.width
    const boardHeight = entry.puzzle.board.height

    return (
      <span className="truck-course-preview" aria-hidden="true">
        <span
          className="truck-course-preview-grid"
          style={{
            gridTemplateColumns: `repeat(${boardWidth}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${boardHeight}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: boardWidth * boardHeight }, (_, index) => (
            <span key={`preview-cell-${entry.id}-${index}`} className="truck-course-preview-cell" />
          ))}
        </span>
        <span className="truck-course-preview-pieces">
          {entry.puzzle.pieces.map((piece) => {
            const size = getPieceSize(piece)

            return (
              <span
                key={`${entry.id}-${piece.id}`}
                className={piece.isGoal ? 'truck-course-preview-piece is-goal' : 'truck-course-preview-piece'}
                style={{
                  width: `calc(${size.width} * ((100% - (${boardWidth} - 1) * var(--preview-gap)) / ${boardWidth}) + (${size.width} - 1) * var(--preview-gap))`,
                  height: `calc(${size.height} * ((100% - (${boardHeight} - 1) * var(--preview-gap)) / ${boardHeight}) + (${size.height} - 1) * var(--preview-gap))`,
                  left: `calc(${piece.position.x} * ((100% - (${boardWidth} - 1) * var(--preview-gap)) / ${boardWidth} + var(--preview-gap)))`,
                  top: `calc(${piece.position.y} * ((100% - (${boardHeight} - 1) * var(--preview-gap)) / ${boardHeight} + var(--preview-gap)))`,
                }}
              />
            )
          })}
        </span>
      </span>
    )
  }

  return (
    <section className="panel">
      <div className="mode-layout">
        <div className={showClearEffect ? 'mode-main is-cleared' : 'mode-main'}>
          <div className="play-column">
            <PlayStats
              moveCount={history.moveCount}
              elapsedSeconds={timer.elapsedSeconds}
            />
            <div className="board-stage">
              <TruckBoard
                puzzle={puzzle}
                motionSettings={defaultPuzzleMotionSettings}
                disabled={isSolved}
                onMovePiece={(pieceId, direction) =>
                  applyNextPuzzle((current) =>
                    moveTruckPiece(current, pieceId, direction),
                  )
                }
              />

              {showClearEffect ? <ClearOverlay /> : null}
            </div>

            <div className="bottom-action-bar">
              <button
                type="button"
                className="mode-button"
                onClick={() => setIsCourseMenuOpen(true)}
              >
                コース選択
              </button>
              <UndoRedoControls
                canUndo={history.canUndo}
                canRedo={history.canRedo}
                onUndo={() => {
                  setShowClearEffect(false)
                  history.undo()
                }}
                onRedo={() => {
                  setShowClearEffect(false)
                  history.redo()
                }}
              />
              <ResetButton
                onReset={() => {
                  setShowClearEffect(false)
                  suppressNextClearEffectRef.current = true
                  timer.reset()
                  history.reset(cloneTruckPuzzle(selectedProblem.puzzle))
                }}
              />
            </div>
          </div>

          {isCourseMenuOpen ? (
            <div className="course-menu-overlay" onClick={() => setIsCourseMenuOpen(false)}>
              <div
                className="course-menu-panel"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="course-menu-header">
                  <p className="side-label">Course Select</p>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setIsCourseMenuOpen(false)}
                    aria-label="閉じる"
                    title="閉じる"
                  >
                    ×
                  </button>
                </div>
                <PuzzleCatalog
                  entries={truckCatalog}
                  selectedId={selectedProblemId}
                  onSelect={selectProblem}
                  renderPreview={renderCoursePreview}
                />
              </div>
            </div>
          ) : null}
        </div>

        <aside className={showSettings ? 'mode-sidebar is-open' : 'mode-sidebar'}>
          <div className="side-panel">
            <p className="side-label">Truck Puzzle</p>
            <p className="side-status">
              状態: {isSolved ? 'クリア' : 'プレイ中'}
            </p>
            <p className="side-count">現在: {selectedProblem.title}</p>
          </div>
        </aside>
      </div>
    </section>
  )
}

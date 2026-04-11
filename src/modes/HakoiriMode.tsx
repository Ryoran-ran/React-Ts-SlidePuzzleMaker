import { useEffect, useRef, useState } from 'react'
import { hakoiriCatalog, hakoiriPuzzle } from '../game/puzzles/hakoiri'
import { defaultPuzzleMotionSettings } from '../game/settings'
import { isHakoiriSolved, moveHakoiriPiece } from '../game/rules/hakoiri'
import { usePlayTimer } from '../shared/hooks/usePlayTimer'
import { useUndoRedoState } from '../shared/hooks/useUndoRedoState'
import { PuzzleCatalog } from '../shared/ui/PuzzleCatalog'
import { ClearOverlay } from '../shared/ui/ClearOverlay'
import { PlayStats } from '../shared/ui/PlayStats'
import { ResetButton } from '../shared/ui/ResetButton'
import { UndoRedoControls } from '../shared/ui/UndoRedoControls'
import { HakoiriBoard } from '../ui/HakoiriBoard'

interface HakoiriModeProps {
  showSettings?: boolean
}

export function HakoiriMode({ showSettings = false }: HakoiriModeProps) {
  const history = useUndoRedoState(hakoiriPuzzle)
  const timer = usePlayTimer()
  const [showClearEffect, setShowClearEffect] = useState(false)
  const [selectedProblemId, setSelectedProblemId] = useState(hakoiriCatalog[0].id)
  const [isCourseMenuOpen, setIsCourseMenuOpen] = useState(false)
  const puzzle = history.present
  const selectedProblem =
    hakoiriCatalog.find((entry) => entry.id === selectedProblemId) ?? hakoiriCatalog[0]
  const isSolved = isHakoiriSolved(puzzle)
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
    updater: (current: typeof puzzle) => typeof puzzle,
  ) => {
    const next = updater(history.present)
    if (next !== history.present && history.moveCount === 0) {
      timer.start()
    }
    history.push(next)
  }

  const selectProblem = (problemId: string) => {
    const selected = hakoiriCatalog.find((entry) => entry.id === problemId)
    if (!selected) {
      return
    }

    setSelectedProblemId(problemId)
    setShowClearEffect(false)
    suppressNextClearEffectRef.current = true
    timer.reset()
    history.reset(selected.puzzle)
    setIsCourseMenuOpen(false)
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
              <HakoiriBoard
                puzzle={puzzle}
                motionSettings={defaultPuzzleMotionSettings}
                disabled={isSolved}
                onMovePiece={(pieceId, direction) =>
                  applyNextPuzzle((current) =>
                    moveHakoiriPiece(current, pieceId, direction),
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
                  history.reset(selectedProblem.puzzle)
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
                  entries={hakoiriCatalog}
                  selectedId={selectedProblemId}
                  onSelect={selectProblem}
                />
              </div>
            </div>
          ) : null}
        </div>

        <aside className={showSettings ? 'mode-sidebar is-open' : 'mode-sidebar'}>
          <div className="side-panel">
            <p className="side-label">Hakoiri Musume</p>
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

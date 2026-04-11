import { useEffect, useRef, useState } from 'react'
import { hakoiriPuzzle } from '../game/puzzles/hakoiri'
import { defaultPuzzleMotionSettings } from '../game/settings'
import { isHakoiriSolved, moveHakoiriPiece } from '../game/rules/hakoiri'
import { usePlayTimer } from '../shared/hooks/usePlayTimer'
import { useUndoRedoState } from '../shared/hooks/useUndoRedoState'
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
  const puzzle = history.present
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
                  history.reset(hakoiriPuzzle)
                }}
              />
            </div>
          </div>
        </div>

        <aside className={showSettings ? 'mode-sidebar is-open' : 'mode-sidebar'}>
          <div className="side-panel">
            <p className="side-label">Hakoiri Musume</p>
            <p className="side-status">
              状態: {isSolved ? 'クリア' : 'プレイ中'}
            </p>
          </div>
        </aside>
      </div>
    </section>
  )
}

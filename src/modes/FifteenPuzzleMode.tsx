import { useEffect, useRef, useState } from 'react'
import { createFifteenPuzzle, fifteenPuzzle } from '../game/puzzles/fifteen'
import { defaultPuzzleMotionSettings } from '../game/settings'
import {
  isFifteenPuzzleSolved,
  moveTileTowardEmpty,
} from '../game/rules/fifteen'
import { shuffleFifteenPuzzle } from '../game/shuffle/fifteenShuffle'
import { ElapsedTimeDisplay } from '../shared/ui/ElapsedTimeDisplay'
import { usePlayTimer } from '../shared/hooks/usePlayTimer'
import { useUndoRedoState } from '../shared/hooks/useUndoRedoState'
import { ClearOverlay } from '../shared/ui/ClearOverlay'
import { ResetButton } from '../shared/ui/ResetButton'
import { UndoRedoControls } from '../shared/ui/UndoRedoControls'
import { FifteenPuzzleBoard } from '../ui/FifteenPuzzleBoard'

export function FifteenPuzzleMode() {
  const history = useUndoRedoState(fifteenPuzzle)
  const timer = usePlayTimer()
  const [showClearEffect, setShowClearEffect] = useState(false)
  const [boardSize, setBoardSize] = useState({ width: 4, height: 4 })
  const [boardScale, setBoardScale] = useState(1)
  const motionSettings = defaultPuzzleMotionSettings
  const puzzle = history.present
  const isSolved = isFifteenPuzzleSolved(puzzle)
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

  const applyNextPuzzle = (updater: (current: typeof puzzle) => typeof puzzle) => {
    const next = updater(history.present)
    if (next !== history.present && history.moveCount === 0) {
      timer.start()
    }
    history.push(next)
  }

  const resetToBoardSize = (width: number, height: number) => {
    const nextPuzzle = createFifteenPuzzle(width, height)
    setShowClearEffect(false)
    suppressNextClearEffectRef.current = true
    timer.reset()
    history.reset(nextPuzzle)
  }

  return (
    <section className="panel">
      <div className="mode-layout">
        <div className={showClearEffect ? 'mode-main is-cleared' : 'mode-main'}>
          <FifteenPuzzleBoard
            puzzle={puzzle}
            motionSettings={motionSettings}
            disabled={isSolved}
            boardScale={boardScale}
            onMovePiece={(pieceId) =>
              applyNextPuzzle((current) => moveTileTowardEmpty(current, pieceId))
            }
          />

          {showClearEffect ? <ClearOverlay /> : null}
        </div>

        <aside className="mode-sidebar">
          <div className="side-panel">
            <p className="side-label">15 Puzzle Mode</p>
            <p className="side-status">
              状態: {isSolved ? 'クリア' : 'プレイ中'}
            </p>
            <div className="size-editor">
              <label className="size-field">
                <span>横</span>
                <select
                  value={boardSize.width}
                  onChange={(event) => {
                    const width = Number(event.target.value)
                    setBoardSize((current) => ({ ...current, width }))
                    resetToBoardSize(width, boardSize.height)
                  }}
                >
                  {[3, 4, 5, 6].map((value) => (
                    <option key={`w-${value}`} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>

              <label className="size-field">
                <span>縦</span>
                <select
                  value={boardSize.height}
                  onChange={(event) => {
                    const height = Number(event.target.value)
                    setBoardSize((current) => ({ ...current, height }))
                    resetToBoardSize(boardSize.width, height)
                  }}
                >
                  {[3, 4, 5, 6].map((value) => (
                    <option key={`h-${value}`} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="size-field size-field-wide">
              <span>表示倍率</span>
              <input
                type="range"
                min="0.6"
                max="1.4"
                step="0.1"
                value={boardScale}
                onChange={(event) => setBoardScale(Number(event.target.value))}
              />
              <span className="size-value">{Math.round(boardScale * 100)}%</span>
            </label>
            <p className="side-count">
              手数: {history.moveCount}
            </p>
            <ElapsedTimeDisplay elapsedSeconds={timer.elapsedSeconds} />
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
                resetToBoardSize(boardSize.width, boardSize.height)
              }}
            />
            <button
              type="button"
              className="mode-button"
              onClick={() => {
                setShowClearEffect(false)
                timer.reset()
                const shuffled = shuffleFifteenPuzzle(
                  createFifteenPuzzle(boardSize.width, boardSize.height),
                )
                history.reset(shuffled)
              }}
            >
              シャッフル
            </button>
          </div>
        </aside>
      </div>
    </section>
  )
}

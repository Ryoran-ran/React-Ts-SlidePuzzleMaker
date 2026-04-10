import { useEffect, useRef, useState } from 'react'
import { fifteenPuzzle } from '../game/puzzles/fifteen'
import { defaultPuzzleMotionSettings } from '../game/settings'
import {
  isFifteenPuzzleSolved,
  moveTileTowardEmpty,
} from '../game/rules/fifteen'
import { shuffleFifteenPuzzle } from '../game/shuffle/fifteenShuffle'
import { FifteenPuzzleBoard } from '../ui/FifteenPuzzleBoard'

export function FifteenPuzzleMode() {
  const [puzzle, setPuzzle] = useState(fifteenPuzzle)
  const [showClearEffect, setShowClearEffect] = useState(false)
  const motionSettings = defaultPuzzleMotionSettings
  const isSolved = isFifteenPuzzleSolved(puzzle)
  const previousSolvedRef = useRef(isSolved)

  useEffect(() => {
    if (!previousSolvedRef.current && isSolved) {
      setShowClearEffect(true)

      const timeoutId = window.setTimeout(() => {
        setShowClearEffect(false)
      }, 2200)

      previousSolvedRef.current = isSolved
      return () => window.clearTimeout(timeoutId)
    }

    previousSolvedRef.current = isSolved
    return undefined
  }, [isSolved])

  return (
    <section className="panel">
      <div className="mode-layout">
        <div className={showClearEffect ? 'mode-main is-cleared' : 'mode-main'}>
          <FifteenPuzzleBoard
            puzzle={puzzle}
            motionSettings={motionSettings}
            onMovePiece={(pieceId) =>
              setPuzzle((current) => moveTileTowardEmpty(current, pieceId))
            }
          />

          {showClearEffect ? (
            <div className="clear-overlay" aria-live="polite">
              <div className="clear-badge">CLEAR</div>
              <div className="clear-burst burst-a"></div>
              <div className="clear-burst burst-b"></div>
              <div className="clear-burst burst-c"></div>
            </div>
          ) : null}
        </div>

        <aside className="mode-sidebar">
          <div className="side-panel">
            <p className="side-label">15 Puzzle Mode</p>
            <p className="side-status">
              状態: {isSolved ? 'クリア' : 'プレイ中'}
            </p>
            <button
              type="button"
              className="mode-button"
              onClick={() => {
                setShowClearEffect(false)
                setPuzzle(() => shuffleFifteenPuzzle(fifteenPuzzle))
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

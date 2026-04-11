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
  const [history, setHistory] = useState([fifteenPuzzle])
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

  const applyNextPuzzle = (updater: (current: typeof puzzle) => typeof puzzle) => {
    setPuzzle((current) => {
      const next = updater(current)

      if (next === current) {
        return current
      }

      setHistory((currentHistory) => {
        const cappedHistory = [...currentHistory, next]
        return cappedHistory.slice(-200)
      })

      return next
    })
  }

  return (
    <section className="panel">
      <div className="mode-layout">
        <div className={showClearEffect ? 'mode-main is-cleared' : 'mode-main'}>
          <FifteenPuzzleBoard
            puzzle={puzzle}
            motionSettings={motionSettings}
            onMovePiece={(pieceId) =>
              applyNextPuzzle((current) => moveTileTowardEmpty(current, pieceId))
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
              disabled={history.length <= 1}
              onClick={() => {
                setShowClearEffect(false)
                setHistory((currentHistory) => {
                  if (currentHistory.length <= 1) {
                    return currentHistory
                  }

                  const nextHistory = currentHistory.slice(0, -1)
                  setPuzzle(nextHistory[nextHistory.length - 1])
                  return nextHistory
                })
              }}
            >
              戻る
            </button>
            <button
              type="button"
              className="mode-button"
              onClick={() => {
                setShowClearEffect(false)
                const shuffled = shuffleFifteenPuzzle(fifteenPuzzle)
                setPuzzle(shuffled)
                setHistory([shuffled])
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

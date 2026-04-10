import { useState } from 'react'
import { fifteenPuzzle } from '../game/puzzles/fifteen'
import { defaultPuzzleMotionSettings } from '../game/settings'
import { moveTileTowardEmpty } from '../game/rules/fifteen'
import { shuffleFifteenPuzzle } from '../game/shuffle/fifteenShuffle'
import { FifteenPuzzleBoard } from '../ui/FifteenPuzzleBoard'

export function FifteenPuzzleMode() {
  const [puzzle, setPuzzle] = useState(fifteenPuzzle)
  const motionSettings = defaultPuzzleMotionSettings

  return (
    <section className="panel">
      <div className="mode-layout">
        <div className="mode-main">
          <FifteenPuzzleBoard
            puzzle={puzzle}
            motionSettings={motionSettings}
            onMovePiece={(pieceId) =>
              setPuzzle((current) => moveTileTowardEmpty(current, pieceId))
            }
          />
        </div>

        <aside className="mode-sidebar">
          <div className="side-panel">
            <p className="side-label">15 Puzzle Mode</p>
            <button
              type="button"
              className="mode-button"
              onClick={() => setPuzzle(() => shuffleFifteenPuzzle(fifteenPuzzle))}
            >
              シャッフル
            </button>
          </div>
        </aside>
      </div>
    </section>
  )
}

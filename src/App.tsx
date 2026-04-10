import { useState } from 'react'
import './App.css'
import { fifteenPuzzle } from './game/puzzles/fifteen'
import { moveTileTowardEmpty } from './game/rules/fifteen'
import { defaultPuzzleMotionSettings } from './game/settings'
import { FifteenPuzzleBoard } from './ui/FifteenPuzzleBoard'

function App() {
  const [puzzle, setPuzzle] = useState(fifteenPuzzle)
  const motionSettings = defaultPuzzleMotionSettings

  return (
    <main className="app-shell">
      <section className="panel">
        <FifteenPuzzleBoard
          puzzle={puzzle}
          motionSettings={motionSettings}
          onMovePiece={(pieceId) =>
            setPuzzle((current) => moveTileTowardEmpty(current, pieceId))
          }
        />
      </section>
    </main>
  )
}

export default App

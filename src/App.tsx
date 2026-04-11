import { useState } from 'react'
import './App.css'
import { HakoiriMode } from './modes/HakoiriMode'
import { FifteenPuzzleMode } from './modes/FifteenPuzzleMode'
import { GameModeMenu, type GameModeId } from './shared/ui/GameModeMenu'

function App() {
  const [selectedMode, setSelectedMode] = useState<GameModeId>('fifteen')

  return (
    <main className="app-shell">
      <GameModeMenu
        selectedMode={selectedMode}
        onSelectMode={setSelectedMode}
      />
      <div className="app-content">
        {selectedMode === 'fifteen' ? <FifteenPuzzleMode /> : <HakoiriMode />}
      </div>
    </main>
  )
}

export default App

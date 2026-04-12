import { useState } from 'react'
import './App.css'
import { CourseBuilderMode } from './modes/CourseBuilderMode'
import { CoursePlayMode } from './modes/CoursePlayMode'
import { HakoiriMode } from './modes/HakoiriMode'
import { HakoiriEditMode } from './modes/HakoiriEditMode'
import { FifteenPuzzleMode } from './modes/FifteenPuzzleMode'
import { TruckEditMode } from './modes/TruckEditMode'
import { TruckPuzzleMode } from './modes/TruckPuzzleMode'
import { GameModeMenu, type GameModeId } from './shared/ui/GameModeMenu'

function App() {
  const [selectedMode, setSelectedMode] = useState<GameModeId>('fifteen')
  const [menuOpen, setMenuOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const selectMode = (mode: GameModeId) => {
    setSelectedMode(mode)
    setMenuOpen(false)
    setSettingsOpen(false)
  }

  return (
    <main className="app-shell">
      <header className="mobile-topbar">
        <button
          type="button"
          className="topbar-button"
          onClick={() => setMenuOpen((current) => !current)}
          aria-label="モードメニュー"
        >
          ☰
        </button>
        <button
          type="button"
          className="topbar-button"
          onClick={() => setSettingsOpen((current) => !current)}
          aria-label="設定"
        >
          ⚙
        </button>
      </header>

      <button
        type="button"
        className={menuOpen || settingsOpen ? 'mobile-overlay is-open' : 'mobile-overlay'}
        onClick={() => {
          setMenuOpen(false)
          setSettingsOpen(false)
        }}
        aria-label="パネルを閉じる"
      />

      <div className={menuOpen ? 'app-menu-shell is-open' : 'app-menu-shell'}>
        <GameModeMenu
          selectedMode={selectedMode}
          onSelectMode={selectMode}
        />
      </div>

      <div className="app-content">
        {selectedMode === 'fifteen' ? (
          <FifteenPuzzleMode showSettings={settingsOpen} />
        ) : selectedMode === 'hakoiri' ? (
          <HakoiriMode showSettings={settingsOpen} />
        ) : selectedMode === 'hakoiri-edit' ? (
          <HakoiriEditMode showSettings={settingsOpen} />
        ) : selectedMode === 'truck' ? (
          <TruckPuzzleMode showSettings={settingsOpen} />
        ) : selectedMode === 'course-builder' ? (
          <CourseBuilderMode showSettings={settingsOpen} />
        ) : selectedMode === 'course-play' ? (
          <CoursePlayMode showSettings={settingsOpen} />
        ) : (
          <TruckEditMode showSettings={settingsOpen} />
        )}
      </div>
    </main>
  )
}

export default App

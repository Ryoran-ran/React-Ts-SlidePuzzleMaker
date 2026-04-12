export type GameModeId =
  | 'fifteen'
  | 'hakoiri'
  | 'hakoiri-edit'
  | 'truck'
  | 'truck-edit'
  | 'course-builder'
  | 'course-play'

interface GameModeMenuProps {
  selectedMode: GameModeId
  onSelectMode: (mode: GameModeId) => void
}

const gameModes: Array<{ id: GameModeId; label: string }> = [
  { id: 'fifteen', label: '15パズル' },
  { id: 'hakoiri', label: '箱入り娘' },
  { id: 'hakoiri-edit', label: '箱入り娘エディット' },
  { id: 'truck', label: 'トラックパズル' },
  { id: 'truck-edit', label: 'トラックエディット' },
  { id: 'course-builder', label: 'コース作成' },
  { id: 'course-play', label: 'コースプレイ' },
]

export function GameModeMenu({
  selectedMode,
  onSelectMode,
}: GameModeMenuProps) {
  return (
    <aside className="app-menu">
      <div className="menu-card">
        <p className="side-label">Puzzle Mode</p>
        <div className="menu-list">
          {gameModes.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={
                selectedMode === mode.id ? 'menu-button active' : 'menu-button'
              }
              onClick={() => onSelectMode(mode.id)}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>
    </aside>
  )
}

interface UndoRedoControlsProps {
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
}

export function UndoRedoControls({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: UndoRedoControlsProps) {
  return (
    <div className="undo-redo-row">
      <button
        type="button"
        className="icon-button"
        disabled={!canUndo}
        onClick={onUndo}
        aria-label="戻る"
        title="戻る"
      >
        ↶
      </button>
      <button
        type="button"
        className="icon-button"
        disabled={!canRedo}
        onClick={onRedo}
        aria-label="やり直す"
        title="やり直す"
      >
        ↷
      </button>
    </div>
  )
}

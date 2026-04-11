interface ClearOverlayProps {
  label?: string
}

export function ClearOverlay({ label = 'CLEAR' }: ClearOverlayProps) {
  return (
    <div className="clear-overlay" aria-live="polite">
      <div className="clear-badge">{label}</div>
      <div className="clear-burst burst-a"></div>
      <div className="clear-burst burst-b"></div>
      <div className="clear-burst burst-c"></div>
    </div>
  )
}

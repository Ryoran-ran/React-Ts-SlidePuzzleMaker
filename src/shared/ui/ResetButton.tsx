interface ResetButtonProps {
  label?: string
  onReset: () => void
}

export function ResetButton({
  label = 'リセット',
  onReset,
}: ResetButtonProps) {
  return (
    <button
      type="button"
      className="mode-button"
      onClick={onReset}
    >
      {label}
    </button>
  )
}

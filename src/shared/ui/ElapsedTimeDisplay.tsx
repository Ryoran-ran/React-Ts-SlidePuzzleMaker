import { formatElapsedTime } from '../time/formatElapsedTime'

interface ElapsedTimeDisplayProps {
  elapsedSeconds: number
  label?: string
}

export function ElapsedTimeDisplay({
  elapsedSeconds,
  label = '時間',
}: ElapsedTimeDisplayProps) {
  return (
    <p className="side-count">
      {label}: {formatElapsedTime(elapsedSeconds)}
    </p>
  )
}

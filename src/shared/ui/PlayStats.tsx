import { ElapsedTimeDisplay } from './ElapsedTimeDisplay'

interface PlayStatsProps {
  moveCount: number
  elapsedSeconds: number
}

export function PlayStats({ moveCount, elapsedSeconds }: PlayStatsProps) {
  return (
    <div className="play-stats">
      <p className="side-count">手数: {moveCount}</p>
      <ElapsedTimeDisplay elapsedSeconds={elapsedSeconds} />
    </div>
  )
}

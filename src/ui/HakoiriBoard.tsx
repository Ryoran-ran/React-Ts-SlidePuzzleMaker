import { useRef } from 'react'
import type { PuzzleMotionSettings } from '../game/settings'
import type { HakoiriPuzzleDefinition } from '../game/hakoiri/types'
import {
  doesHakoiriSwipeMatchMove,
  getSingleTapMoveDirection,
  listHakoiriMoves,
} from '../game/rules/hakoiri'

interface HakoiriBoardProps {
  puzzle: HakoiriPuzzleDefinition
  motionSettings: PuzzleMotionSettings
  onMovePiece: (pieceId: string, direction: { x: number; y: number }) => void
  disabled?: boolean
}

export function HakoiriBoard({
  puzzle,
  motionSettings,
  onMovePiece,
  disabled = false,
}: HakoiriBoardProps) {
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null)
  const { width, height } = puzzle.board
  const maxAxis = Math.max(width, height)
  const shouldAnimate =
    motionSettings.interactionMode !== 'drag' && motionSettings.animateTileMove

  return (
    <div className="puzzle-layout">
      <div className="board-shell">
        <div
          className="board board-hakoiri"
          style={{
            ['--board-width' as string]: width,
            ['--board-height' as string]: height,
            ['--board-max-axis' as string]: maxAxis,
            ['--board-scale' as string]: 1,
          }}
        >
          <div
            className="board-grid board-grid-hakoiri"
            style={{
              gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${height}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: width * height }, (_, index) => {
              const x = index % width
              const y = Math.floor(index / width)
              const isExit = y === height - 1 && (x === 1 || x === 2)

              return (
                <div
                  key={`${x}-${y}`}
                  className={isExit ? 'board-cell is-exit-cell' : 'board-cell'}
                />
              )
            })}
          </div>

          <div className="tile-layer">
            {puzzle.pieces.map((piece) => {
              const moves = listHakoiriMoves(puzzle, piece)
              const isInteractive = moves.length > 0 && !disabled

              return (
                <button
                  key={piece.id}
                  type="button"
                  className={isInteractive ? 'tile-card is-movable hakoiri-piece' : 'tile-card hakoiri-piece'}
                  disabled={!isInteractive}
                  style={{
                    width: `calc(${piece.width} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width)) + (${piece.width} - 1) * var(--board-gap))`,
                    height: `calc(${piece.height} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height)) + (${piece.height} - 1) * var(--board-gap))`,
                    left: `calc(${piece.position.x} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width) + var(--board-gap)))`,
                    top: `calc(${piece.position.y} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height) + var(--board-gap)))`,
                    background: piece.isGoal
                      ? 'linear-gradient(180deg, #f4b03e, #d97706)'
                      : piece.color,
                    color: piece.isGoal ? '#fff7ed' : '#ffffff',
                    transition: shouldAnimate
                      ? 'left 180ms ease, top 180ms ease, box-shadow 180ms ease'
                      : 'none',
                  }}
                  onPointerDown={(event) => {
                    pointerStartRef.current = {
                      x: event.clientX,
                      y: event.clientY,
                    }
                  }}
                  onPointerUp={(event) => {
                    const start = pointerStartRef.current
                    pointerStartRef.current = null

                    if (!start || disabled) {
                      return
                    }

                    const deltaX = event.clientX - start.x
                    const deltaY = event.clientY - start.y
                    const threshold = 24

                    if (
                      Math.abs(deltaX) < threshold &&
                      Math.abs(deltaY) < threshold
                    ) {
                      const tapDirection = getSingleTapMoveDirection(puzzle, piece)
                      if (tapDirection) {
                        onMovePiece(piece.id, tapDirection)
                      }
                      return
                    }

                    const swipe =
                      Math.abs(deltaX) > Math.abs(deltaY)
                        ? { x: Math.sign(deltaX), y: 0 }
                        : { x: 0, y: Math.sign(deltaY) }

                    if (doesHakoiriSwipeMatchMove(puzzle, piece, swipe)) {
                      onMovePiece(piece.id, swipe)
                    }
                  }}
                >
                  <span>{piece.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="hint-row">
        <span>出口は最下段中央です</span>
        <span>主役コマを出口へ移動するとクリア</span>
        <span>クリックは一方向だけ動けるときに有効</span>
      </div>
    </div>
  )
}

import { useRef } from 'react'
import {
  canMoveTile,
  doesSwipeMatchEmptyDirection,
} from '../game/rules/fifteen'
import type { PuzzleMotionSettings } from '../game/settings'
import type { TilePuzzleDefinition } from '../game/types'

interface FifteenPuzzleBoardProps {
  puzzle: TilePuzzleDefinition
  onMovePiece: (pieceId: string) => void
  motionSettings: PuzzleMotionSettings
  disabled?: boolean
  boardScale?: number
}

export function FifteenPuzzleBoard({
  puzzle,
  onMovePiece,
  motionSettings,
  disabled = false,
  boardScale = 1,
}: FifteenPuzzleBoardProps) {
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null)
  const { width, height } = puzzle.board
  const cells = Array.from({ length: width * height }, (_, index) => {
    const x = index % width
    const y = Math.floor(index / width)
    const piece = puzzle.pieces.find(
      (item) => item.position.x === x && item.position.y === y,
    )

    return {
      key: `${x}-${y}`,
      piece,
      isEmpty: puzzle.emptyCell.x === x && puzzle.emptyCell.y === y,
    }
  })
  const shouldAnimate =
    motionSettings.interactionMode !== 'drag' && motionSettings.animateTileMove
  const maxAxis = Math.max(width, height)

  return (
    <div className="puzzle-layout">
      <div className="board-shell">
        <div
          className="board board-fifteen"
          style={{
            ['--board-width' as string]: width,
            ['--board-height' as string]: height,
            ['--board-max-axis' as string]: maxAxis,
            ['--board-scale' as string]: boardScale,
          }}
        >
          <div
            className="board-grid"
            style={{
              gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${height}, minmax(0, 1fr))`,
            }}
          >
            {cells.map((cell) => (
              <div
                key={cell.key}
                className={[
                  'board-cell',
                  cell.isEmpty ? 'is-empty' : '',
                ].join(' ')}
              />
            ))}
          </div>

          <div className="tile-layer">
            {puzzle.pieces.map((piece) => {
              const isMovable = canMoveTile(piece, puzzle.emptyCell, puzzle.pieces)
              const isInteractive = isMovable && !disabled

              return (
                <button
                  key={piece.id}
                  type="button"
                  className={isInteractive ? 'tile-card is-movable' : 'tile-card'}
                  disabled={!isInteractive}
                  style={{
                    width: `calc((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width))`,
                    height: `calc((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height))`,
                    left: `calc(${piece.position.x} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width) + var(--board-gap)))`,
                    top: `calc(${piece.position.y} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height) + var(--board-gap)))`,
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

                    if (!start) {
                      return
                    }

                    if (disabled) {
                      return
                    }

                    if (motionSettings.interactionMode === 'drag') {
                      onMovePiece(piece.id)
                      return
                    }

                    const deltaX = event.clientX - start.x
                    const deltaY = event.clientY - start.y
                    const threshold = 24

                    if (
                      Math.abs(deltaX) < threshold &&
                      Math.abs(deltaY) < threshold
                    ) {
                      onMovePiece(piece.id)
                      return
                    }

                    const swipe =
                      Math.abs(deltaX) > Math.abs(deltaY)
                        ? { x: Math.sign(deltaX), y: 0 }
                        : { x: 0, y: Math.sign(deltaY) }

                    if (
                      doesSwipeMatchEmptyDirection(
                        piece,
                        puzzle.emptyCell,
                        swipe,
                      )
                    ) {
                      onMovePiece(piece.id)
                    }
                  }}
                >
                  <span>{piece.value}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

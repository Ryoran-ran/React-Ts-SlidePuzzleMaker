import { useRef, type PointerEvent as ReactPointerEvent } from 'react'
import type { PuzzleMotionSettings } from '../game/settings'
import type { HakoiriPuzzleDefinition } from '../game/hakoiri/types'
import {
  doesHakoiriSwipeMatchMove,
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

  const getClickMoveDirection = (
    event: ReactPointerEvent<HTMLButtonElement>,
    pieceId: string,
  ) => {
    const piece = puzzle.pieces.find((item) => item.id === pieceId)
    if (!piece) {
      return null
    }

    const moves = listHakoiriMoves(puzzle, piece)
    if (moves.length === 0) {
      return null
    }

    if (moves.length === 1) {
      return moves[0]
    }

    const rect = event.currentTarget.getBoundingClientRect()
    const offsetX = event.clientX - (rect.left + rect.width / 2)
    const offsetY = event.clientY - (rect.top + rect.height / 2)

    const primaryDirection =
      Math.abs(offsetX) >= Math.abs(offsetY)
        ? { x: Math.sign(offsetX), y: 0 }
        : { x: 0, y: Math.sign(offsetY) }

    const secondaryDirection =
      Math.abs(offsetX) >= Math.abs(offsetY)
        ? { x: 0, y: Math.sign(offsetY) }
        : { x: Math.sign(offsetX), y: 0 }

    const matchedPrimary = moves.find(
      (direction) =>
        direction.x === primaryDirection.x && direction.y === primaryDirection.y,
    )
    if (matchedPrimary) {
      return matchedPrimary
    }

    const matchedSecondary = moves.find(
      (direction) =>
        direction.x === secondaryDirection.x &&
        direction.y === secondaryDirection.y,
    )
    if (matchedSecondary) {
      return matchedSecondary
    }

    return moves.length === 1 ? moves[0] : null
  }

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
                      const tapDirection = getClickMoveDirection(event, piece.id)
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
                      return
                    }

                    const fallbackDirection = getClickMoveDirection(event, piece.id)
                    if (fallbackDirection) {
                      onMovePiece(piece.id, fallbackDirection)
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
    </div>
  )
}

import { useRef, type PointerEvent as ReactPointerEvent } from 'react'
import type { PuzzleMotionSettings } from '../game/settings'
import type { TruckPiece, TruckPuzzleDefinition } from '../game/truck/types'
import { doesTruckSwipeMatchMove, listTruckMoves } from '../game/rules/truck'

interface TruckBoardProps {
  puzzle: TruckPuzzleDefinition
  motionSettings: PuzzleMotionSettings
  onMovePiece: (pieceId: string, direction: { x: number; y: number }) => void
  disabled?: boolean
}

function getPieceSize(piece: TruckPiece): { width: number; height: number } {
  return piece.orientation === 'horizontal'
    ? { width: piece.length, height: 1 }
    : { width: 1, height: piece.length }
}

export function TruckBoard({
  puzzle,
  motionSettings,
  onMovePiece,
  disabled = false,
}: TruckBoardProps) {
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

    const moves = listTruckMoves(puzzle, piece)
    if (moves.length === 0) {
      return null
    }

    if (moves.length === 1) {
      return moves[0]
    }

    const rect = event.currentTarget.getBoundingClientRect()
    const offsetX = event.clientX - (rect.left + rect.width / 2)
    const offsetY = event.clientY - (rect.top + rect.height / 2)

    const preferredDirection =
      piece.orientation === 'horizontal'
        ? { x: Math.sign(offsetX), y: 0 }
        : { x: 0, y: Math.sign(offsetY) }

    const matched = moves.find(
      (direction) =>
        direction.x === preferredDirection.x && direction.y === preferredDirection.y,
    )

    return matched ?? null
  }

  return (
    <div className="puzzle-layout">
      <div className="board-shell">
        <div
          className="board board-truck"
          style={{
            ['--board-width' as string]: width,
            ['--board-height' as string]: height,
            ['--board-max-axis' as string]: maxAxis,
            ['--board-scale' as string]: 1,
          }}
        >
          <div
            className="board-grid board-grid-truck"
            style={{
              gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${height}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: width * height }, (_, index) => {
              const x = index % width
              const y = Math.floor(index / width)
              const isExit = x === width - 1 && y === puzzle.goalRow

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
              const moves = listTruckMoves(puzzle, piece)
              const size = getPieceSize(piece)
              const isInteractive = moves.length > 0 && !disabled
              const canMoveLeft = moves.some((move) => move.x === -1)
              const canMoveRight = moves.some((move) => move.x === 1)
              const canMoveUp = moves.some((move) => move.y === -1)
              const canMoveDown = moves.some((move) => move.y === 1)

              return (
                <button
                  key={piece.id}
                  type="button"
                  className={isInteractive ? 'tile-card is-movable truck-piece' : 'tile-card truck-piece'}
                  disabled={!isInteractive}
                  style={{
                    width: `calc(${size.width} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width)) + (${size.width} - 1) * var(--board-gap))`,
                    height: `calc(${size.height} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height)) + (${size.height} - 1) * var(--board-gap))`,
                    left: `calc(${piece.position.x} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width) + var(--board-gap)))`,
                    top: `calc(${piece.position.y} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height) + var(--board-gap)))`,
                    background: piece.color,
                    color: '#f8fafc',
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

                    if (doesTruckSwipeMatchMove(puzzle, piece, swipe)) {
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
                  {isInteractive && canMoveLeft ? (
                    <span className="truck-move-hint truck-move-hint-left" aria-hidden="true" />
                  ) : null}
                  {isInteractive && canMoveRight ? (
                    <span className="truck-move-hint truck-move-hint-right" aria-hidden="true" />
                  ) : null}
                  {isInteractive && canMoveUp ? (
                    <span className="truck-move-hint truck-move-hint-up" aria-hidden="true" />
                  ) : null}
                  {isInteractive && canMoveDown ? (
                    <span className="truck-move-hint truck-move-hint-down" aria-hidden="true" />
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

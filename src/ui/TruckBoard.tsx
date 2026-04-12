import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import type { PuzzleMotionSettings } from '../game/settings'
import type { TruckPiece, TruckPuzzleDefinition } from '../game/truck/types'
import { doesTruckSwipeMatchMove, listTruckMoves } from '../game/rules/truck'

interface TruckBoardProps {
  puzzle: TruckPuzzleDefinition
  motionSettings: PuzzleMotionSettings
  onMovePiece: (pieceId: string, direction: { x: number; y: number }) => void
  disabled?: boolean
  editorMode?: boolean
  selectedPieceId?: string
  onSelectPiece?: (pieceId: string) => void
  onMovePieceToPosition?: (pieceId: string, position: { x: number; y: number }) => void
  onDropPieceToCell?: (
    pieceId: string,
    source: 'board' | 'reserve',
    position: { x: number; y: number },
  ) => void
  onDropBoardPieceToReserve?: (pieceId: string) => void
  onReserveDropHoverChange?: (isHovering: boolean) => void
  reserveDraggingPieceSize?: { width: number; height: number } | null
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
  editorMode = false,
  selectedPieceId,
  onSelectPiece,
  onMovePieceToPosition,
  onDropPieceToCell,
  onDropBoardPieceToReserve,
  onReserveDropHoverChange,
  reserveDraggingPieceSize = null,
}: TruckBoardProps) {
  const gridRef = useRef<HTMLDivElement | null>(null)
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null)
  const dragStartRectRef = useRef<DOMRect | null>(null)
  const dragMetaRef = useRef<{
    pieceId: string
    anchorCellX: number
    anchorCellY: number
  } | null>(null)
  const [dragPreview, setDragPreview] = useState<{
    x: number
    y: number
    width: number
    height: number
  } | null>(null)
  const [reserveDragPreview, setReserveDragPreview] = useState<{
    x: number
    y: number
    width: number
    height: number
  } | null>(null)
  const [draggingPieceId, setDraggingPieceId] = useState<string | null>(null)
  const [dragDelta, setDragDelta] = useState({ x: 0, y: 0 })
  const reserveHoverRef = useRef(false)
  const { width, height } = puzzle.board
  const maxAxis = Math.max(width, height)
  const shouldAnimate =
    motionSettings.interactionMode !== 'drag' && motionSettings.animateTileMove

  useEffect(() => {
    if (!reserveDraggingPieceSize) {
      setReserveDragPreview(null)
    }
  }, [reserveDraggingPieceSize])

  useEffect(() => {
    return () => {
      if (reserveHoverRef.current) {
        reserveHoverRef.current = false
        onReserveDropHoverChange?.(false)
      }
    }
  }, [onReserveDropHoverChange])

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

  const isPointerOnReserveDropArea = (clientX: number, clientY: number) => {
    const reserveArea = document.querySelector<HTMLElement>('[data-reserve-drop="true"]')
    if (!reserveArea) {
      return false
    }
    const rect = reserveArea.getBoundingClientRect()
    return (
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    )
  }

  const isDraggingPieceOverReserveDropArea = (
    deltaX: number,
    deltaY: number,
  ) => {
    const reserveArea = document.querySelector<HTMLElement>('[data-reserve-drop="true"]')
    const dragStartRect = dragStartRectRef.current
    if (!reserveArea || !dragStartRect) {
      return false
    }

    const reserveRect = reserveArea.getBoundingClientRect()
    const pieceLeft = dragStartRect.left + deltaX
    const pieceTop = dragStartRect.top + deltaY
    const pieceRight = pieceLeft + dragStartRect.width
    const pieceBottom = pieceTop + dragStartRect.height

    const overlapLeft = Math.max(pieceLeft, reserveRect.left)
    const overlapTop = Math.max(pieceTop, reserveRect.top)
    const overlapRight = Math.min(pieceRight, reserveRect.right)
    const overlapBottom = Math.min(pieceBottom, reserveRect.bottom)

    return overlapRight - overlapLeft > 8 && overlapBottom - overlapTop > 8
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
            ref={gridRef}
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
                  data-board-cell="true"
                  data-cell-x={x}
                  data-cell-y={y}
                  onDragOver={(event) => {
                    if (editorMode) {
                      event.preventDefault()
                      if (reserveDraggingPieceSize) {
                        const preview = {
                          x,
                          y,
                          width: reserveDraggingPieceSize.width,
                          height: reserveDraggingPieceSize.height,
                        }
                        if (
                          preview.x + preview.width <= width &&
                          preview.y + preview.height <= height
                        ) {
                          setReserveDragPreview(preview)
                        } else {
                          setReserveDragPreview(null)
                        }
                      }
                    }
                  }}
                  onDrop={(event) => {
                    if (!editorMode || !onDropPieceToCell) {
                      return
                    }

                    event.preventDefault()
                    const pieceId = event.dataTransfer.getData('application/x-truck-piece-id')
                    const source = event.dataTransfer.getData('application/x-truck-piece-source')
                    if (!pieceId || (source !== 'board' && source !== 'reserve')) {
                      setReserveDragPreview(null)
                      return
                    }

                    if (source === 'reserve') {
                      if (!reserveDragPreview) {
                        setReserveDragPreview(null)
                        return
                      }
                      onDropPieceToCell(pieceId, source, {
                        x: reserveDragPreview.x,
                        y: reserveDragPreview.y,
                      })
                      setReserveDragPreview(null)
                      return
                    }

                    onDropPieceToCell(pieceId, source, { x, y })
                    setReserveDragPreview(null)
                  }}
                />
              )
            })}
          </div>

          <div className="tile-layer">
            {editorMode && (dragPreview || reserveDragPreview) ? (
              <div
                className="truck-drop-shadow"
                style={{
                  width: `calc(${(dragPreview ?? reserveDragPreview)!.width} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width)) + (${(dragPreview ?? reserveDragPreview)!.width} - 1) * var(--board-gap))`,
                  height: `calc(${(dragPreview ?? reserveDragPreview)!.height} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height)) + (${(dragPreview ?? reserveDragPreview)!.height} - 1) * var(--board-gap))`,
                  left: `calc(${(dragPreview ?? reserveDragPreview)!.x} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width) + var(--board-gap)))`,
                  top: `calc(${(dragPreview ?? reserveDragPreview)!.y} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height) + var(--board-gap)))`,
                }}
              />
            ) : null}
            {puzzle.pieces.map((piece) => {
              const moves = listTruckMoves(puzzle, piece)
              const size = getPieceSize(piece)
              const canMove = moves.length > 0
              const isInteractive = editorMode ? true : canMove && !disabled
              const canMoveLeft = moves.some((move) => move.x === -1)
              const canMoveRight = moves.some((move) => move.x === 1)
              const canMoveUp = moves.some((move) => move.y === -1)
              const canMoveDown = moves.some((move) => move.y === 1)
              const isDragging = editorMode && draggingPieceId === piece.id
              const transition = isDragging
                ? 'none'
                : editorMode
                  ? 'none'
                  : shouldAnimate
                  ? 'left 180ms ease, top 180ms ease, box-shadow 180ms ease'
                  : 'none'

              const classNames = [
                'tile-card',
                'truck-piece',
                isInteractive ? 'is-movable' : '',
                selectedPieceId === piece.id ? 'is-selected' : '',
              ]
                .filter(Boolean)
                .join(' ')

              return (
                <button
                  key={piece.id}
                  type="button"
                  className={classNames}
                  disabled={!isInteractive}
                  style={{
                    width: `calc(${size.width} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width)) + (${size.width} - 1) * var(--board-gap))`,
                    height: `calc(${size.height} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height)) + (${size.height} - 1) * var(--board-gap))`,
                    left: `calc(${piece.position.x} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width) + var(--board-gap)))`,
                    top: `calc(${piece.position.y} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height) + var(--board-gap)))`,
                    background: piece.color,
                    color: '#f8fafc',
                    transform: isDragging
                      ? `translate(${dragDelta.x}px, ${dragDelta.y}px)`
                      : undefined,
                    zIndex: isDragging ? 3 : 1,
                    transition,
                  }}
                  onPointerDown={(event) => {
                    pointerStartRef.current = {
                      x: event.clientX,
                      y: event.clientY,
                    }

                    if (editorMode) {
                      const rect = event.currentTarget.getBoundingClientRect()
                      const localX = event.clientX - rect.left
                      const localY = event.clientY - rect.top
                      const anchorCellX = Math.max(
                        0,
                        Math.min(size.width - 1, Math.floor((localX / rect.width) * size.width)),
                      )
                      const anchorCellY = Math.max(
                        0,
                        Math.min(size.height - 1, Math.floor((localY / rect.height) * size.height)),
                      )

                      dragMetaRef.current = {
                        pieceId: piece.id,
                        anchorCellX,
                        anchorCellY,
                      }
                      dragStartRectRef.current = event.currentTarget.getBoundingClientRect()
                      setDraggingPieceId(piece.id)
                      setDragDelta({ x: 0, y: 0 })
                      onSelectPiece?.(piece.id)
                      event.currentTarget.setPointerCapture(event.pointerId)
                    }
                  }}
                  onPointerMove={(event) => {
                    if (!editorMode || draggingPieceId !== piece.id) {
                      return
                    }

                    const start = pointerStartRef.current
                    if (!start) {
                      return
                    }

                    setDragDelta({
                      x: event.clientX - start.x,
                      y: event.clientY - start.y,
                    })
                    const deltaX = event.clientX - start.x
                    const deltaY = event.clientY - start.y

                    const isHoveringReserveByPiece = isDraggingPieceOverReserveDropArea(
                      deltaX,
                      deltaY,
                    )
                    if (reserveHoverRef.current !== isHoveringReserveByPiece) {
                      reserveHoverRef.current = isHoveringReserveByPiece
                      onReserveDropHoverChange?.(isHoveringReserveByPiece)
                    }

                    const dragMeta = dragMetaRef.current
                    const gridRect = gridRef.current?.getBoundingClientRect()
                    if (!dragMeta || !gridRect) {
                      setDragPreview(null)
                      return
                    }

                    const insideBoard =
                      event.clientX >= gridRect.left &&
                      event.clientX <= gridRect.right &&
                      event.clientY >= gridRect.top &&
                      event.clientY <= gridRect.bottom

                    if (!insideBoard) {
                      setDragPreview(null)
                      const isHoveringReserve = isPointerOnReserveDropArea(event.clientX, event.clientY)
                      if (reserveHoverRef.current !== isHoveringReserve) {
                        reserveHoverRef.current = isHoveringReserve
                        onReserveDropHoverChange?.(isHoveringReserve)
                      }
                      return
                    }

                    if (reserveHoverRef.current) {
                      reserveHoverRef.current = false
                      onReserveDropHoverChange?.(false)
                    }

                    const cellWidth = gridRect.width / width
                    const cellHeight = gridRect.height / height
                    const cellX = Math.floor((event.clientX - gridRect.left) / cellWidth)
                    const cellY = Math.floor((event.clientY - gridRect.top) / cellHeight)
                    const previewX = cellX - dragMeta.anchorCellX
                    const previewY = cellY - dragMeta.anchorCellY

                    if (
                      previewX < 0 ||
                      previewY < 0 ||
                      previewX + size.width > width ||
                      previewY + size.height > height
                    ) {
                      setDragPreview(null)
                      return
                    }

                    setDragPreview({
                      x: previewX,
                      y: previewY,
                      width: size.width,
                      height: size.height,
                    })
                  }}
                  onPointerUp={(event) => {
                    const start = pointerStartRef.current
                    pointerStartRef.current = null

                    if (!start) {
                      return
                    }

                    if (editorMode) {
                      onSelectPiece?.(piece.id)
                      const dragMeta = dragMetaRef.current
                      let droppedOnCell = false

                      if (
                        dragMeta &&
                        dragMeta.pieceId === piece.id &&
                        onMovePieceToPosition
                      ) {
                        if (dragPreview) {
                          droppedOnCell = true
                          const target = {
                            x: dragPreview.x,
                            y: dragPreview.y,
                          }
                          onMovePieceToPosition(piece.id, {
                            x: target.x,
                            y: target.y,
                          })
                        } else {
                          const hitElements = document.elementsFromPoint(
                            event.clientX,
                            event.clientY,
                          )
                          const hitCell = hitElements.find(
                            (element) =>
                              element instanceof HTMLElement &&
                              element.dataset.boardCell === 'true',
                          )

                          if (hitCell instanceof HTMLElement) {
                            const cellX = Number(hitCell.dataset.cellX)
                            const cellY = Number(hitCell.dataset.cellY)
                            droppedOnCell = true
                            const target = {
                              x: cellX - dragMeta.anchorCellX,
                              y: cellY - dragMeta.anchorCellY,
                            }
                            onMovePieceToPosition(piece.id, {
                              x: target.x,
                              y: target.y,
                            })
                          }
                        }
                      }

                      if (!droppedOnCell) {
                        if (
                          isPointerOnReserveDropArea(event.clientX, event.clientY) &&
                          onDropBoardPieceToReserve
                        ) {
                          onDropBoardPieceToReserve(piece.id)
                          droppedOnCell = true
                        }
                      }

                      dragMetaRef.current = null
                      dragStartRectRef.current = null
                      setDragPreview(null)
                      if (reserveHoverRef.current) {
                        reserveHoverRef.current = false
                        onReserveDropHoverChange?.(false)
                      }
                      setDraggingPieceId(null)
                      setDragDelta({ x: 0, y: 0 })
                      if (droppedOnCell) {
                        return
                      }
                      return
                    }

                    if (disabled) {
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
                  onPointerCancel={() => {
                    pointerStartRef.current = null
                    dragMetaRef.current = null
                    dragStartRectRef.current = null
                    setDragPreview(null)
                    if (reserveHoverRef.current) {
                      reserveHoverRef.current = false
                      onReserveDropHoverChange?.(false)
                    }
                    setDraggingPieceId(null)
                    setDragDelta({ x: 0, y: 0 })
                  }}
                >
                  <span>{piece.label}</span>
                  {!editorMode && canMoveLeft ? (
                    <span className="truck-move-hint truck-move-hint-left" aria-hidden="true" />
                  ) : null}
                  {!editorMode && canMoveRight ? (
                    <span className="truck-move-hint truck-move-hint-right" aria-hidden="true" />
                  ) : null}
                  {!editorMode && canMoveUp ? (
                    <span className="truck-move-hint truck-move-hint-up" aria-hidden="true" />
                  ) : null}
                  {!editorMode && canMoveDown ? (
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

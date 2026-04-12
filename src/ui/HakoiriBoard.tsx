import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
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
  reserveDraggingPieceSize?: { width: number; height: number } | null
  onReserveDropHoverChange?: (isHovering: boolean) => void
}

export function HakoiriBoard({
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
  reserveDraggingPieceSize = null,
  onReserveDropHoverChange,
}: HakoiriBoardProps) {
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

  const isDraggingPieceOverReserveDropArea = (deltaX: number, deltaY: number) => {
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
            ref={gridRef}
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
                  data-board-cell="true"
                  data-cell-x={x}
                  data-cell-y={y}
                  onDragOver={(event) => {
                    if (!editorMode) {
                      return
                    }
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
                  }}
                  onDrop={(event) => {
                    if (!editorMode || !onDropPieceToCell) {
                      return
                    }

                    event.preventDefault()
                    const pieceId = event.dataTransfer.getData('application/x-hakoiri-piece-id')
                    const source = event.dataTransfer.getData('application/x-hakoiri-piece-source')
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
                className="hakoiri-drop-shadow"
                style={{
                  width: `calc(${(dragPreview ?? reserveDragPreview)!.width} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width)) + (${(dragPreview ?? reserveDragPreview)!.width} - 1) * var(--board-gap))`,
                  height: `calc(${(dragPreview ?? reserveDragPreview)!.height} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height)) + (${(dragPreview ?? reserveDragPreview)!.height} - 1) * var(--board-gap))`,
                  left: `calc(${(dragPreview ?? reserveDragPreview)!.x} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width) + var(--board-gap)))`,
                  top: `calc(${(dragPreview ?? reserveDragPreview)!.y} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height) + var(--board-gap)))`,
                }}
              />
            ) : null}
            {puzzle.pieces.map((piece) => {
              const moves = listHakoiriMoves(puzzle, piece)
              const isInteractive = editorMode ? true : moves.length > 0 && !disabled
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
                'hakoiri-piece',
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
                    width: `calc(${piece.width} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width)) + (${piece.width} - 1) * var(--board-gap))`,
                    height: `calc(${piece.height} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height)) + (${piece.height} - 1) * var(--board-gap))`,
                    left: `calc(${piece.position.x} * ((100% - (var(--board-width) - 1) * var(--board-gap)) / var(--board-width) + var(--board-gap)))`,
                    top: `calc(${piece.position.y} * ((100% - (var(--board-height) - 1) * var(--board-gap)) / var(--board-height) + var(--board-gap)))`,
                    background: piece.isGoal
                      ? 'linear-gradient(180deg, #f4b03e, #d97706)'
                      : piece.color,
                    color: piece.isGoal ? '#fff7ed' : '#ffffff',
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
                        Math.min(piece.width - 1, Math.floor((localX / rect.width) * piece.width)),
                      )
                      const anchorCellY = Math.max(
                        0,
                        Math.min(piece.height - 1, Math.floor((localY / rect.height) * piece.height)),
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
                      previewX + piece.width > width ||
                      previewY + piece.height > height
                    ) {
                      setDragPreview(null)
                      return
                    }

                    setDragPreview({
                      x: previewX,
                      y: previewY,
                      width: piece.width,
                      height: piece.height,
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
                          onMovePieceToPosition(piece.id, {
                            x: dragPreview.x,
                            y: dragPreview.y,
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
                            onMovePieceToPosition(piece.id, {
                              x: cellX - dragMeta.anchorCellX,
                              y: cellY - dragMeta.anchorCellY,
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

                    if (doesHakoiriSwipeMatchMove(puzzle, piece, swipe)) {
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
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

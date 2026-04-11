import { useMemo, useState } from 'react'
import { truckCatalog, truckPuzzle } from '../game/puzzles/truck'
import { defaultPuzzleMotionSettings } from '../game/settings'
import type {
  TruckOrientation,
  TruckPiece,
  TruckPuzzleDefinition,
} from '../game/truck/types'
import { canMoveTruckPiece, moveTruckPiece, truckPuzzleRule } from '../game/rules/truck'
import type { PuzzleCatalogEntry } from '../shared/catalog/types'
import { PuzzleCatalog } from '../shared/ui/PuzzleCatalog'
import { TruckBoard } from '../ui/TruckBoard'

interface TruckEditModeProps {
  showSettings?: boolean
}

interface ValidationResult {
  ok: boolean
  message?: string
}

function cloneTruckPuzzle(puzzle: TruckPuzzleDefinition): TruckPuzzleDefinition {
  return {
    ...puzzle,
    board: { ...puzzle.board },
    goalRow: puzzle.goalRow,
    pieces: puzzle.pieces.map((piece) => ({
      ...piece,
      position: { ...piece.position },
    })),
    rule: { ...puzzle.rule },
  }
}

function getPieceSize(piece: TruckPiece): { width: number; height: number } {
  return piece.orientation === 'horizontal'
    ? { width: piece.length, height: 1 }
    : { width: 1, height: piece.length }
}

function validateTruckPuzzle(puzzle: TruckPuzzleDefinition): ValidationResult {
  if (
    !Number.isInteger(puzzle.board.width) ||
    !Number.isInteger(puzzle.board.height) ||
    puzzle.board.width < 4 ||
    puzzle.board.height < 4 ||
    puzzle.board.width > 8 ||
    puzzle.board.height > 8
  ) {
    return { ok: false, message: '盤面サイズは 4〜8 の整数で指定してください。' }
  }

  if (
    !Number.isInteger(puzzle.goalRow) ||
    puzzle.goalRow < 0 ||
    puzzle.goalRow >= puzzle.board.height
  ) {
    return { ok: false, message: 'ゴール行が盤面外です。' }
  }

  if (puzzle.pieces.length === 0) {
    return { ok: false, message: '最低1つは駒が必要です。' }
  }

  const idSet = new Set<string>()
  const occupied = new Set<string>()

  for (const piece of puzzle.pieces) {
    if (!piece.id) {
      return { ok: false, message: '空の駒IDは使えません。' }
    }

    if (idSet.has(piece.id)) {
      return { ok: false, message: `駒IDが重複しています: ${piece.id}` }
    }
    idSet.add(piece.id)

    if (!Number.isInteger(piece.length) || piece.length < 2 || piece.length > 4) {
      return { ok: false, message: `駒 ${piece.id} の長さは 2〜4 にしてください。` }
    }

    if (piece.orientation !== 'horizontal' && piece.orientation !== 'vertical') {
      return { ok: false, message: `駒 ${piece.id} の向きが不正です。` }
    }

    if (!Number.isInteger(piece.position.x) || !Number.isInteger(piece.position.y)) {
      return { ok: false, message: `駒 ${piece.id} の座標は整数で指定してください。` }
    }

    const size = getPieceSize(piece)
    if (
      piece.position.x < 0 ||
      piece.position.y < 0 ||
      piece.position.x + size.width > puzzle.board.width ||
      piece.position.y + size.height > puzzle.board.height
    ) {
      return { ok: false, message: `駒 ${piece.id} が盤面外にはみ出しています。` }
    }

    for (let y = 0; y < size.height; y += 1) {
      for (let x = 0; x < size.width; x += 1) {
        const key = `${piece.position.x + x},${piece.position.y + y}`
        if (occupied.has(key)) {
          return { ok: false, message: `駒が重なっています (${key})。` }
        }
        occupied.add(key)
      }
    }
  }

  const goalPieces = puzzle.pieces.filter((piece) => piece.isGoal)
  if (goalPieces.length !== 1) {
    return { ok: false, message: 'ゴール駒は1つだけ指定してください。' }
  }

  if (goalPieces[0].orientation !== 'horizontal') {
    return { ok: false, message: 'ゴール駒は横向きにしてください。' }
  }

  return { ok: true }
}

function normalizeImportedPuzzle(input: unknown): TruckPuzzleDefinition {
  if (typeof input !== 'object' || input === null) {
    throw new Error('JSONの形式が不正です。')
  }

  const source = input as Partial<TruckPuzzleDefinition>
  const rawPieces = Array.isArray(source.pieces) ? source.pieces : null

  if (!source.board || typeof source.board !== 'object' || !rawPieces) {
    throw new Error('board / pieces を含むJSONを指定してください。')
  }

  const board = {
    width: Number((source.board as { width?: unknown }).width),
    height: Number((source.board as { height?: unknown }).height),
  }

  const pieces: TruckPiece[] = rawPieces.map((piece, index) => {
    if (typeof piece !== 'object' || piece === null) {
      throw new Error(`pieces[${index}] の形式が不正です。`)
    }

    const item = piece as Partial<TruckPiece>
    const orientation = item.orientation === 'vertical' ? 'vertical' : 'horizontal'

    return {
      id: typeof item.id === 'string' ? item.id : `piece-${index + 1}`,
      label: typeof item.label === 'string' ? item.label : `P${index + 1}`,
      position: {
        x: Number(item.position?.x),
        y: Number(item.position?.y),
      },
      length: Number(item.length),
      orientation,
      color: typeof item.color === 'string' ? item.color : '#2563eb',
      isGoal: Boolean(item.isGoal),
    }
  })

  return {
    id: typeof source.id === 'string' ? source.id : 'truck-custom',
    title: typeof source.title === 'string' ? source.title : 'カスタムトラック',
    board,
    pieces,
    goalRow: Number(source.goalRow),
    rule: truckPuzzleRule,
  }
}

function findFirstAvailablePosition(
  puzzle: TruckPuzzleDefinition,
  orientation: TruckOrientation,
  length: number,
): { x: number; y: number } | null {
  const size = orientation === 'horizontal'
    ? { width: length, height: 1 }
    : { width: 1, height: length }

  for (let y = 0; y <= puzzle.board.height - size.height; y += 1) {
    for (let x = 0; x <= puzzle.board.width - size.width; x += 1) {
      const candidateCells = new Set<string>()
      for (let cy = 0; cy < size.height; cy += 1) {
        for (let cx = 0; cx < size.width; cx += 1) {
          candidateCells.add(`${x + cx},${y + cy}`)
        }
      }

      const hasOverlap = puzzle.pieces.some((piece) => {
        const pieceSize = getPieceSize(piece)
        for (let py = 0; py < pieceSize.height; py += 1) {
          for (let px = 0; px < pieceSize.width; px += 1) {
            if (candidateCells.has(`${piece.position.x + px},${piece.position.y + py}`)) {
              return true
            }
          }
        }
        return false
      })

      if (!hasOverlap) {
        return { x, y }
      }
    }
  }

  return null
}

export function TruckEditMode({ showSettings = false }: TruckEditModeProps) {
  const [selectedProblemId, setSelectedProblemId] = useState<string | undefined>(
    truckCatalog[0].id,
  )
  const [isCourseMenuOpen, setIsCourseMenuOpen] = useState(false)
  const [editorPuzzle, setEditorPuzzle] = useState<TruckPuzzleDefinition>(
    cloneTruckPuzzle(truckPuzzle),
  )
  const [selectedEditorPieceId, setSelectedEditorPieceId] = useState<string>(
    truckPuzzle.pieces[0]?.id ?? '',
  )
  const [serializedText, setSerializedText] = useState('')
  const [editorMessage, setEditorMessage] = useState<string | null>(null)

  const selectedEditorPiece = useMemo(
    () => editorPuzzle.pieces.find((piece) => piece.id === selectedEditorPieceId),
    [editorPuzzle.pieces, selectedEditorPieceId],
  )

  const applyEditorPuzzle = (
    next: TruckPuzzleDefinition,
    message: string | null = null,
  ): boolean => {
    const validation = validateTruckPuzzle(next)
    if (!validation.ok) {
      setEditorMessage(validation.message ?? '編集内容が不正です。')
      return false
    }

    setEditorPuzzle(next)
    setSelectedEditorPieceId((current) => {
      if (next.pieces.some((piece) => piece.id === current)) {
        return current
      }
      return next.pieces[0]?.id ?? ''
    })
    setEditorMessage(message)
    return true
  }

  const selectProblem = (problemId: string) => {
    const selected = truckCatalog.find((entry) => entry.id === problemId)
    if (!selected) {
      return
    }

    const basePuzzle = cloneTruckPuzzle(selected.puzzle)

    setSelectedProblemId(problemId)
    setEditorPuzzle(basePuzzle)
    setSelectedEditorPieceId(basePuzzle.pieces[0]?.id ?? '')
    setEditorMessage('コースを読み込みました。')
    setSerializedText('')
    setIsCourseMenuOpen(false)
  }

  const resetEditorPuzzle = () => {
    const sourcePuzzle = selectedProblemId
      ? truckCatalog.find((entry) => entry.id === selectedProblemId)?.puzzle
      : truckPuzzle

    if (!sourcePuzzle) {
      return
    }

    const next = cloneTruckPuzzle(sourcePuzzle)
    setEditorPuzzle(next)
    setSelectedEditorPieceId(next.pieces[0]?.id ?? '')
    setEditorMessage('編集内容を初期化しました。')
  }

  const moveSelectedEditorPiece = (direction: { x: number; y: number }) => {
    const piece = selectedEditorPiece
    if (!piece) {
      setEditorMessage('駒を選択してください。')
      return
    }

    if (!canMoveTruckPiece(editorPuzzle, piece, direction)) {
      setEditorMessage('その方向には移動できません。')
      return
    }

    const next = moveTruckPiece(editorPuzzle, piece.id, direction)
    applyEditorPuzzle(next)
  }

  const updateSelectedPiece = (updater: (piece: TruckPiece) => TruckPiece) => {
    if (!selectedEditorPiece) {
      setEditorMessage('駒を選択してください。')
      return
    }

    const next: TruckPuzzleDefinition = {
      ...editorPuzzle,
      pieces: editorPuzzle.pieces.map((piece) =>
        piece.id === selectedEditorPiece.id ? updater(piece) : piece,
      ),
    }

    applyEditorPuzzle(next)
  }

  const movePieceToPosition = (
    pieceId: string,
    position: { x: number; y: number },
  ) => {
    const next: TruckPuzzleDefinition = {
      ...editorPuzzle,
      pieces: editorPuzzle.pieces.map((piece) =>
        piece.id === pieceId
          ? {
              ...piece,
              position,
            }
          : piece,
      ),
    }

    applyEditorPuzzle(next)
  }

  const addEditorPiece = () => {
    const usedIds = new Set(editorPuzzle.pieces.map((piece) => piece.id))
    let index = editorPuzzle.pieces.length + 1
    let candidateId = `piece-${index}`

    while (usedIds.has(candidateId)) {
      index += 1
      candidateId = `piece-${index}`
    }

    const position = findFirstAvailablePosition(editorPuzzle, 'horizontal', 2)
    if (!position) {
      setEditorMessage('空きスペースがないため駒を追加できません。')
      return
    }

    const nextPiece: TruckPiece = {
      id: candidateId,
      label: `P${index}`,
      length: 2,
      orientation: 'horizontal',
      color: '#2563eb',
      position,
      isGoal: false,
    }

    const next: TruckPuzzleDefinition = {
      ...editorPuzzle,
      pieces: [...editorPuzzle.pieces, nextPiece],
    }

    if (applyEditorPuzzle(next, '駒を追加しました。')) {
      setSelectedEditorPieceId(candidateId)
    }
  }

  const removeSelectedPiece = () => {
    if (!selectedEditorPiece) {
      setEditorMessage('駒を選択してください。')
      return
    }

    if (selectedEditorPiece.isGoal) {
      setEditorMessage('ゴール駒は削除できません。')
      return
    }

    const next: TruckPuzzleDefinition = {
      ...editorPuzzle,
      pieces: editorPuzzle.pieces.filter((piece) => piece.id !== selectedEditorPiece.id),
    }

    applyEditorPuzzle(next, '駒を削除しました。')
  }

  const exportEditorPuzzle = async () => {
    const serialized = JSON.stringify(editorPuzzle, null, 2)
    setSerializedText(serialized)

    if (!navigator.clipboard) {
      setEditorMessage('JSONをテキスト欄へ出力しました。')
      return
    }

    try {
      await navigator.clipboard.writeText(serialized)
      setEditorMessage('JSONを出力し、クリップボードへコピーしました。')
    } catch {
      setEditorMessage('JSONをテキスト欄へ出力しました。')
    }
  }

  const importEditorPuzzle = () => {
    if (!serializedText.trim()) {
      setEditorMessage('インポートするJSONを入力してください。')
      return
    }

    try {
      const parsed = JSON.parse(serializedText)
      const imported = normalizeImportedPuzzle(parsed)
      const validation = validateTruckPuzzle(imported)
      if (!validation.ok) {
        setEditorMessage(validation.message ?? 'インポート内容が不正です。')
        return
      }

      const normalized = cloneTruckPuzzle(imported)
      setEditorPuzzle(normalized)
      setSelectedEditorPieceId(normalized.pieces[0]?.id ?? '')
      setSelectedProblemId(undefined)
      setEditorMessage('JSONをインポートしました。')
    } catch {
      setEditorMessage('JSONの読み込みに失敗しました。')
    }
  }

  const renderCoursePreview = (
    entry: PuzzleCatalogEntry<TruckPuzzleDefinition>,
  ) => {
    const boardWidth = entry.puzzle.board.width
    const boardHeight = entry.puzzle.board.height

    return (
      <span className="truck-course-preview" aria-hidden="true">
        <span
          className="truck-course-preview-grid"
          style={{
            gridTemplateColumns: `repeat(${boardWidth}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${boardHeight}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: boardWidth * boardHeight }, (_, index) => (
            <span key={`preview-cell-${entry.id}-${index}`} className="truck-course-preview-cell" />
          ))}
        </span>
        <span className="truck-course-preview-pieces">
          {entry.puzzle.pieces.map((piece) => {
            const size = getPieceSize(piece)

            return (
              <span
                key={`${entry.id}-${piece.id}`}
                className={piece.isGoal ? 'truck-course-preview-piece is-goal' : 'truck-course-preview-piece'}
                style={{
                  width: `calc(${size.width} * ((100% - (${boardWidth} - 1) * var(--preview-gap)) / ${boardWidth}) + (${size.width} - 1) * var(--preview-gap))`,
                  height: `calc(${size.height} * ((100% - (${boardHeight} - 1) * var(--preview-gap)) / ${boardHeight}) + (${size.height} - 1) * var(--preview-gap))`,
                  left: `calc(${piece.position.x} * ((100% - (${boardWidth} - 1) * var(--preview-gap)) / ${boardWidth} + var(--preview-gap)))`,
                  top: `calc(${piece.position.y} * ((100% - (${boardHeight} - 1) * var(--preview-gap)) / ${boardHeight} + var(--preview-gap)))`,
                }}
              />
            )
          })}
        </span>
      </span>
    )
  }

  return (
    <section className="panel">
      <div className="mode-layout">
        <div className="mode-main">
          <div className="play-column">
            <p className="editor-banner">トラックパズル エディット画面</p>
            <div className="board-stage">
              <TruckBoard
                puzzle={editorPuzzle}
                motionSettings={defaultPuzzleMotionSettings}
                editorMode
                selectedPieceId={selectedEditorPieceId}
                onSelectPiece={(pieceId) => setSelectedEditorPieceId(pieceId)}
                onMovePieceToPosition={movePieceToPosition}
                onMovePiece={() => undefined}
              />
            </div>

            <div className="bottom-action-bar">
              <button
                type="button"
                className="mode-button"
                onClick={() => setIsCourseMenuOpen(true)}
              >
                コース読込
              </button>
              <button type="button" className="mode-button" onClick={resetEditorPuzzle}>
                編集を初期化
              </button>
              <button type="button" className="mode-button" onClick={() => void exportEditorPuzzle()}>
                エクスポート
              </button>
              <button type="button" className="mode-button" onClick={importEditorPuzzle}>
                インポート
              </button>
            </div>
          </div>

          {isCourseMenuOpen ? (
            <div className="course-menu-overlay" onClick={() => setIsCourseMenuOpen(false)}>
              <div
                className="course-menu-panel"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="course-menu-header">
                  <p className="side-label">Course Select</p>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setIsCourseMenuOpen(false)}
                    aria-label="閉じる"
                    title="閉じる"
                  >
                    ×
                  </button>
                </div>
                <PuzzleCatalog
                  entries={truckCatalog}
                  selectedId={selectedProblemId}
                  onSelect={selectProblem}
                  renderPreview={renderCoursePreview}
                />
              </div>
            </div>
          ) : null}
        </div>

        <aside className={showSettings ? 'mode-sidebar is-open' : 'mode-sidebar'}>
          <div className="side-panel">
            <p className="side-label">Truck Editor</p>

            <label className="size-field size-field-wide">
              <span>盤面サイズ</span>
              <div className="editor-inline-fields">
                <select
                  value={editorPuzzle.board.width}
                  onChange={(event) => {
                    const width = Number(event.target.value)
                    applyEditorPuzzle({
                      ...editorPuzzle,
                      board: { ...editorPuzzle.board, width },
                    })
                  }}
                >
                  {[4, 5, 6, 7, 8].map((value) => (
                    <option key={`edit-width-${value}`} value={value}>{value}</option>
                  ))}
                </select>
                <select
                  value={editorPuzzle.board.height}
                  onChange={(event) => {
                    const height = Number(event.target.value)
                    applyEditorPuzzle({
                      ...editorPuzzle,
                      board: { ...editorPuzzle.board, height },
                    })
                  }}
                >
                  {[4, 5, 6, 7, 8].map((value) => (
                    <option key={`edit-height-${value}`} value={value}>{value}</option>
                  ))}
                </select>
              </div>
            </label>

            <label className="size-field size-field-wide">
              <span>ゴール行</span>
              <select
                value={editorPuzzle.goalRow}
                onChange={(event) => {
                  const goalRow = Number(event.target.value)
                  applyEditorPuzzle({
                    ...editorPuzzle,
                    goalRow,
                  })
                }}
              >
                {Array.from({ length: editorPuzzle.board.height }, (_, index) => (
                  <option key={`goal-row-${index}`} value={index}>
                    {index + 1}
                  </option>
                ))}
              </select>
            </label>

            <div className="editor-divider" />

            <label className="size-field size-field-wide">
              <span>選択中の駒</span>
              <select
                value={selectedEditorPieceId}
                onChange={(event) => setSelectedEditorPieceId(event.target.value)}
              >
                {editorPuzzle.pieces.map((piece) => (
                  <option key={`piece-select-${piece.id}`} value={piece.id}>
                    {piece.label} ({piece.id})
                  </option>
                ))}
              </select>
            </label>

            <div className="editor-move-grid" role="group" aria-label="駒移動">
              <span />
              <button type="button" className="mode-button" onClick={() => moveSelectedEditorPiece({ x: 0, y: -1 })}>↑</button>
              <span />
              <button type="button" className="mode-button" onClick={() => moveSelectedEditorPiece({ x: -1, y: 0 })}>←</button>
              <button type="button" className="mode-button" onClick={() => moveSelectedEditorPiece({ x: 1, y: 0 })}>→</button>
              <span />
              <button type="button" className="mode-button" onClick={() => moveSelectedEditorPiece({ x: 0, y: 1 })}>↓</button>
              <span />
            </div>

            <label className="size-field size-field-wide">
              <span>ラベル</span>
              <input
                type="text"
                value={selectedEditorPiece?.label ?? ''}
                onChange={(event) => {
                  const value = event.target.value
                  updateSelectedPiece((piece) => ({ ...piece, label: value }))
                }}
              />
            </label>

            <label className="size-field size-field-wide">
              <span>駒ID</span>
              <input
                type="text"
                value={selectedEditorPiece?.id ?? ''}
                onChange={(event) => {
                  const value = event.target.value.trim()
                  if (!selectedEditorPiece || !value) {
                    return
                  }

                  const hasConflict = editorPuzzle.pieces.some(
                    (piece) => piece.id === value && piece.id !== selectedEditorPiece.id,
                  )

                  if (hasConflict) {
                    setEditorMessage('同じ駒IDは使えません。')
                    return
                  }

                  updateSelectedPiece((piece) => ({ ...piece, id: value }))
                  setSelectedEditorPieceId(value)
                }}
              />
            </label>

            <div className="editor-inline-fields">
              <label className="size-field size-field-wide">
                <span>向き</span>
                <select
                  value={selectedEditorPiece?.orientation ?? 'horizontal'}
                  onChange={(event) => {
                    const orientation = event.target.value as TruckOrientation
                    updateSelectedPiece((piece) => ({ ...piece, orientation }))
                  }}
                >
                  <option value="horizontal">横</option>
                  <option value="vertical">縦</option>
                </select>
              </label>

              <label className="size-field size-field-wide">
                <span>長さ</span>
                <select
                  value={selectedEditorPiece?.length ?? 2}
                  onChange={(event) => {
                    const length = Number(event.target.value)
                    updateSelectedPiece((piece) => ({ ...piece, length }))
                  }}
                >
                  {[2, 3, 4].map((value) => (
                    <option key={`piece-length-${value}`} value={value}>{value}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="editor-inline-fields">
              <label className="size-field size-field-wide">
                <span>色</span>
                <input
                  type="color"
                  value={selectedEditorPiece?.color ?? '#2563eb'}
                  onChange={(event) => {
                    const color = event.target.value
                    updateSelectedPiece((piece) => ({ ...piece, color }))
                  }}
                />
              </label>

              <label className="size-field size-field-wide editor-checkbox-field">
                <span>ゴール駒</span>
                <input
                  type="checkbox"
                  checked={Boolean(selectedEditorPiece?.isGoal)}
                  onChange={(event) => {
                    if (!selectedEditorPiece) {
                      return
                    }

                    const checked = event.target.checked
                    const next: TruckPuzzleDefinition = {
                      ...editorPuzzle,
                      pieces: editorPuzzle.pieces.map((piece) => {
                        if (piece.id === selectedEditorPiece.id) {
                          return { ...piece, isGoal: checked }
                        }

                        if (checked) {
                          return { ...piece, isGoal: false }
                        }

                        return piece
                      }),
                    }

                    applyEditorPuzzle(next)
                  }}
                />
              </label>
            </div>

            <div className="editor-inline-actions">
              <button type="button" className="mode-button" onClick={addEditorPiece}>駒を追加</button>
              <button type="button" className="mode-button" onClick={removeSelectedPiece}>駒を削除</button>
            </div>

            <div className="editor-divider" />

            <label className="size-field size-field-wide">
              <span>インポート / エクスポート JSON</span>
              <textarea
                className="editor-json"
                value={serializedText}
                onChange={(event) => setSerializedText(event.target.value)}
                placeholder="ここにJSONを貼り付けてインポート、またはエクスポート結果を確認"
              />
            </label>

            {editorMessage ? <p className="side-count">{editorMessage}</p> : null}
          </div>
        </aside>
      </div>
    </section>
  )
}

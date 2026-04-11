import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { hakoiriCatalog, hakoiriPuzzle } from '../game/puzzles/hakoiri'
import { defaultPuzzleMotionSettings } from '../game/settings'
import type { HakoiriPiece, HakoiriPuzzleDefinition } from '../game/hakoiri/types'
import { hakoiriRule, isHakoiriSolved, moveHakoiriPiece } from '../game/rules/hakoiri'
import type { PuzzleCatalogEntry } from '../shared/catalog/types'
import { PuzzleCatalog } from '../shared/ui/PuzzleCatalog'
import { HakoiriBoard } from '../ui/HakoiriBoard'

interface HakoiriEditModeProps {
  showSettings?: boolean
}

interface ValidationResult {
  ok: boolean
  message?: string
}

function cloneHakoiriPuzzle(puzzle: HakoiriPuzzleDefinition): HakoiriPuzzleDefinition {
  return {
    ...puzzle,
    board: { ...puzzle.board },
    goalPosition: { ...puzzle.goalPosition },
    pieces: puzzle.pieces.map((piece) => ({
      ...piece,
      position: { ...piece.position },
    })),
    rule: { ...puzzle.rule },
  }
}

function validateHakoiriPuzzle(puzzle: HakoiriPuzzleDefinition): ValidationResult {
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
    !Number.isInteger(puzzle.goalPosition.x) ||
    !Number.isInteger(puzzle.goalPosition.y) ||
    puzzle.goalPosition.x < 0 ||
    puzzle.goalPosition.y < 0 ||
    puzzle.goalPosition.x >= puzzle.board.width ||
    puzzle.goalPosition.y >= puzzle.board.height
  ) {
    return { ok: false, message: 'ゴール座標が盤面外です。' }
  }

  if (puzzle.pieces.length === 0) {
    return { ok: false, message: '最低1つは駒が必要です。' }
  }

  const occupied = new Set<string>()
  const idSet = new Set<string>()
  let goalCount = 0

  for (const piece of puzzle.pieces) {
    if (!piece.id) {
      return { ok: false, message: '空の駒IDは使えません。' }
    }
    if (idSet.has(piece.id)) {
      return { ok: false, message: `駒IDが重複しています: ${piece.id}` }
    }
    idSet.add(piece.id)

    if (
      !Number.isInteger(piece.width) ||
      !Number.isInteger(piece.height) ||
      piece.width < 1 ||
      piece.height < 1 ||
      piece.width > 4 ||
      piece.height > 4
    ) {
      return { ok: false, message: `駒 ${piece.id} のサイズが不正です。` }
    }

    if (
      !Number.isInteger(piece.position.x) ||
      !Number.isInteger(piece.position.y) ||
      piece.position.x < 0 ||
      piece.position.y < 0 ||
      piece.position.x + piece.width > puzzle.board.width ||
      piece.position.y + piece.height > puzzle.board.height
    ) {
      return { ok: false, message: `駒 ${piece.id} が盤面外にはみ出しています。` }
    }

    if (piece.isGoal) {
      goalCount += 1
    }

    for (let y = 0; y < piece.height; y += 1) {
      for (let x = 0; x < piece.width; x += 1) {
        const key = `${piece.position.x + x},${piece.position.y + y}`
        if (occupied.has(key)) {
          return { ok: false, message: `駒が重なっています (${key})。` }
        }
        occupied.add(key)
      }
    }
  }

  if (goalCount !== 1) {
    return { ok: false, message: 'ゴール駒は1つだけにしてください。' }
  }

  return { ok: true }
}

function normalizePiece(input: unknown, index: number): HakoiriPiece {
  if (typeof input !== 'object' || input === null) {
    throw new Error(`pieces[${index}] の形式が不正です。`)
  }

  const item = input as Partial<HakoiriPiece>
  return {
    id: typeof item.id === 'string' ? item.id : `piece-${index + 1}`,
    label: typeof item.label === 'string' ? item.label : `P${index + 1}`,
    position: {
      x: Number(item.position?.x ?? 0),
      y: Number(item.position?.y ?? 0),
    },
    width: Number(item.width ?? 1),
    height: Number(item.height ?? 1),
    color: typeof item.color === 'string' ? item.color : '#2563eb',
    isGoal: Boolean(item.isGoal),
  }
}

function normalizeImportedPuzzle(input: unknown): HakoiriPuzzleDefinition {
  if (typeof input !== 'object' || input === null) {
    throw new Error('JSONの形式が不正です。')
  }

  const source = input as Partial<HakoiriPuzzleDefinition> & { puzzle?: unknown }
  const payload =
    source.puzzle && typeof source.puzzle === 'object'
      ? (source.puzzle as Partial<HakoiriPuzzleDefinition>)
      : source

  const rawPieces = Array.isArray(payload.pieces) ? payload.pieces : null
  if (!payload.board || typeof payload.board !== 'object' || !rawPieces) {
    throw new Error('board / pieces を含むJSONを指定してください。')
  }

  return {
    id: typeof payload.id === 'string' ? payload.id : 'hakoiri-custom',
    title: typeof payload.title === 'string' ? payload.title : 'カスタム箱入り娘',
    board: {
      width: Number((payload.board as { width?: unknown }).width),
      height: Number((payload.board as { height?: unknown }).height),
    },
    goalPosition: {
      x: Number(payload.goalPosition?.x ?? 1),
      y: Number(payload.goalPosition?.y ?? 1),
    },
    pieces: rawPieces.map((piece, index) => normalizePiece(piece, index)),
    rule: hakoiriRule,
  }
}

export function HakoiriEditMode({ showSettings = false }: HakoiriEditModeProps) {
  const importFileInputRef = useRef<HTMLInputElement | null>(null)
  const [selectedProblemId, setSelectedProblemId] = useState<string | undefined>(
    hakoiriCatalog[0].id,
  )
  const [isCourseMenuOpen, setIsCourseMenuOpen] = useState(false)
  const [editorPuzzle, setEditorPuzzle] = useState<HakoiriPuzzleDefinition>(
    cloneHakoiriPuzzle(hakoiriPuzzle),
  )
  const [selectedPieceId, setSelectedPieceId] = useState(
    hakoiriPuzzle.pieces[0]?.id ?? '',
  )
  const [serializedText, setSerializedText] = useState('')
  const [editorMessage, setEditorMessage] = useState<string | null>(null)
  const [isTestPlaying, setIsTestPlaying] = useState(false)
  const [testPuzzle, setTestPuzzle] = useState<HakoiriPuzzleDefinition>(
    cloneHakoiriPuzzle(hakoiriPuzzle),
  )
  const [testMoveCount, setTestMoveCount] = useState(0)

  const selectedPiece = useMemo(
    () => editorPuzzle.pieces.find((piece) => piece.id === selectedPieceId),
    [editorPuzzle.pieces, selectedPieceId],
  )

  const isTestSolved = isHakoiriSolved(testPuzzle)

  const applyEditorPuzzle = (
    nextPuzzle: HakoiriPuzzleDefinition,
    message: string | null = null,
  ): boolean => {
    const validation = validateHakoiriPuzzle(nextPuzzle)
    if (!validation.ok) {
      setEditorMessage(validation.message ?? '編集内容が不正です。')
      return false
    }

    setEditorPuzzle(nextPuzzle)
    setSelectedPieceId((current) => {
      if (nextPuzzle.pieces.some((piece) => piece.id === current)) {
        return current
      }
      return nextPuzzle.pieces[0]?.id ?? ''
    })
    setEditorMessage(message)
    return true
  }

  const loadPuzzle = (puzzle: HakoiriPuzzleDefinition, message: string) => {
    const next = cloneHakoiriPuzzle(puzzle)
    setEditorPuzzle(next)
    setSelectedPieceId(next.pieces[0]?.id ?? '')
    setEditorMessage(message)
  }

  const selectProblem = (problemId: string) => {
    const selected = hakoiriCatalog.find((entry) => entry.id === problemId)
    if (!selected) {
      return
    }
    setSelectedProblemId(problemId)
    loadPuzzle(selected.puzzle, 'コースを読み込みました。')
    setSerializedText('')
    setIsCourseMenuOpen(false)
  }

  const resetEditorPuzzle = () => {
    const sourcePuzzle = selectedProblemId
      ? hakoiriCatalog.find((entry) => entry.id === selectedProblemId)?.puzzle
      : hakoiriPuzzle
    if (!sourcePuzzle) {
      return
    }
    loadPuzzle(sourcePuzzle, '編集内容を初期化しました。')
  }

  const updateSelectedPiece = (updater: (piece: HakoiriPiece) => HakoiriPiece) => {
    if (!selectedPiece) {
      setEditorMessage('駒を選択してください。')
      return
    }
    const nextPuzzle: HakoiriPuzzleDefinition = {
      ...editorPuzzle,
      pieces: editorPuzzle.pieces.map((piece) =>
        piece.id === selectedPiece.id ? updater(piece) : piece,
      ),
    }
    applyEditorPuzzle(nextPuzzle)
  }

  const movePieceToPosition = (pieceId: string, position: { x: number; y: number }) => {
    const nextPuzzle: HakoiriPuzzleDefinition = {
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
    applyEditorPuzzle(nextPuzzle)
  }

  const addEditorPiece = () => {
    const usedIds = new Set(editorPuzzle.pieces.map((piece) => piece.id))
    let index = editorPuzzle.pieces.length + 1
    let candidateId = `piece-${index}`
    while (usedIds.has(candidateId)) {
      index += 1
      candidateId = `piece-${index}`
    }

    const nextPiece: HakoiriPiece = {
      id: candidateId,
      label: `P${index}`,
      position: { x: 0, y: 0 },
      width: 1,
      height: 1,
      color: '#2563eb',
      isGoal: false,
    }

    if (
      applyEditorPuzzle(
        { ...editorPuzzle, pieces: [...editorPuzzle.pieces, nextPiece] },
        '駒を追加しました。',
      )
    ) {
      setSelectedPieceId(nextPiece.id)
    }
  }

  const removeSelectedPiece = () => {
    if (!selectedPiece) {
      setEditorMessage('駒を選択してください。')
      return
    }
    if (selectedPiece.isGoal) {
      setEditorMessage('ゴール駒は削除できません。')
      return
    }
    applyEditorPuzzle(
      {
        ...editorPuzzle,
        pieces: editorPuzzle.pieces.filter((piece) => piece.id !== selectedPiece.id),
      },
      '駒を削除しました。',
    )
  }

  const exportEditorPuzzle = async () => {
    const serialized = JSON.stringify(editorPuzzle, null, 2)
    setSerializedText(serialized)

    const blob = new Blob([serialized], { type: 'application/json;charset=utf-8' })
    const fileNameBase = editorPuzzle.id?.trim() || 'hakoiri-custom'
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${fileNameBase}.json`
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    URL.revokeObjectURL(url)

    setEditorMessage('JSONファイルをダウンロードしました。')
  }

  const importPuzzleFromText = (rawText: string) => {
    if (!rawText.trim()) {
      setEditorMessage('インポートするJSONを入力してください。')
      return
    }

    try {
      const parsed = JSON.parse(rawText)
      const imported = normalizeImportedPuzzle(parsed)
      const validation = validateHakoiriPuzzle(imported)
      if (!validation.ok) {
        setEditorMessage(validation.message ?? 'インポート内容が不正です。')
        return
      }
      setSelectedProblemId(undefined)
      loadPuzzle(imported, 'JSONをインポートしました。')
    } catch {
      setEditorMessage('JSONの読み込みに失敗しました。')
    }
  }

  const importEditorPuzzle = () => {
    importPuzzleFromText(serializedText)
  }

  const openImportFilePicker = () => {
    importFileInputRef.current?.click()
  }

  const importEditorPuzzleFromFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }
    try {
      const text = await file.text()
      setSerializedText(text)
      importPuzzleFromText(text)
    } catch {
      setEditorMessage('ファイルの読み込みに失敗しました。')
    } finally {
      event.target.value = ''
    }
  }

  const startTestPlay = () => {
    const validation = validateHakoiriPuzzle(editorPuzzle)
    if (!validation.ok) {
      setEditorMessage(validation.message ?? 'テストプレイを開始できません。')
      return
    }
    setTestPuzzle(cloneHakoiriPuzzle(editorPuzzle))
    setTestMoveCount(0)
    setIsTestPlaying(true)
    setEditorMessage('テストプレイを開始しました。')
  }

  const resetTestPlay = () => {
    setTestPuzzle(cloneHakoiriPuzzle(editorPuzzle))
    setTestMoveCount(0)
  }

  const endTestPlay = () => {
    setIsTestPlaying(false)
    setEditorMessage('テストプレイを終了しました。')
  }

  const renderCoursePreview = (
    entry: PuzzleCatalogEntry<HakoiriPuzzleDefinition>,
  ) => {
    const boardWidth = entry.puzzle.board.width
    const boardHeight = entry.puzzle.board.height

    return (
      <span className="hakoiri-course-preview" aria-hidden="true">
        <span
          className="hakoiri-course-preview-grid"
          style={{
            gridTemplateColumns: `repeat(${boardWidth}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${boardHeight}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: boardWidth * boardHeight }, (_, index) => (
            <span key={`preview-cell-${entry.id}-${index}`} className="hakoiri-course-preview-cell" />
          ))}
        </span>
        <span className="hakoiri-course-preview-pieces">
          {entry.puzzle.pieces.map((piece) => (
            <span
              key={`${entry.id}-${piece.id}`}
              className={
                piece.isGoal
                  ? 'hakoiri-course-preview-piece is-goal'
                  : 'hakoiri-course-preview-piece'
              }
              style={{
                width: `calc(${piece.width} * ((100% - (${boardWidth} - 1) * var(--preview-gap)) / ${boardWidth}) + (${piece.width} - 1) * var(--preview-gap))`,
                height: `calc(${piece.height} * ((100% - (${boardHeight} - 1) * var(--preview-gap)) / ${boardHeight}) + (${piece.height} - 1) * var(--preview-gap))`,
                left: `calc(${piece.position.x} * ((100% - (${boardWidth} - 1) * var(--preview-gap)) / ${boardWidth} + var(--preview-gap)))`,
                top: `calc(${piece.position.y} * ((100% - (${boardHeight} - 1) * var(--preview-gap)) / ${boardHeight} + var(--preview-gap)))`,
              }}
            />
          ))}
        </span>
      </span>
    )
  }

  return (
    <section className="panel">
      <div className="mode-layout">
        <div className="mode-main">
          <div className="play-column">
            <p className="editor-banner">
              {isTestPlaying
                ? `テストプレイ中  手数: ${testMoveCount}  状態: ${isTestSolved ? 'クリア' : 'プレイ中'}`
                : '箱入り娘 エディット画面'}
            </p>
            <div className="board-stage">
              <HakoiriBoard
                puzzle={isTestPlaying ? testPuzzle : editorPuzzle}
                motionSettings={defaultPuzzleMotionSettings}
                editorMode={!isTestPlaying}
                disabled={isTestPlaying ? isTestSolved : false}
                selectedPieceId={!isTestPlaying ? selectedPieceId : undefined}
                onSelectPiece={(pieceId) => {
                  if (!isTestPlaying) {
                    setSelectedPieceId(pieceId)
                  }
                }}
                onMovePieceToPosition={movePieceToPosition}
                onMovePiece={(pieceId, direction) => {
                  if (!isTestPlaying) {
                    return
                  }
                  setTestPuzzle((current) => {
                    const next = moveHakoiriPiece(current, pieceId, direction)
                    if (next !== current) {
                      setTestMoveCount((count) => count + 1)
                    }
                    return next
                  })
                }}
              />
            </div>

            <div className="bottom-action-bar">
              {isTestPlaying ? (
                <>
                  <button type="button" className="mode-button" onClick={resetTestPlay}>
                    テストをリセット
                  </button>
                  <button type="button" className="mode-button" onClick={endTestPlay}>
                    テスト終了
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="mode-button" onClick={() => setIsCourseMenuOpen(true)}>
                    コース読込
                  </button>
                  <button type="button" className="mode-button" onClick={resetEditorPuzzle}>
                    編集を初期化
                  </button>
                  <button type="button" className="mode-button" onClick={() => void exportEditorPuzzle()}>
                    エクスポート
                  </button>
                  <button type="button" className="mode-button" onClick={openImportFilePicker}>
                    インポート
                  </button>
                  <button type="button" className="mode-button" onClick={startTestPlay}>
                    テストプレイ
                  </button>
                </>
              )}
            </div>
          </div>

          {isCourseMenuOpen ? (
            <div className="course-menu-overlay" onClick={() => setIsCourseMenuOpen(false)}>
              <div className="course-menu-panel" onClick={(event) => event.stopPropagation()}>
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
                  entries={hakoiriCatalog}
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
            <p className="side-label">Hakoiri Editor</p>

            <label className="size-field size-field-wide">
              <span>盤面サイズ</span>
              <div className="editor-inline-fields">
                <select
                  value={editorPuzzle.board.width}
                  onChange={(event) =>
                    applyEditorPuzzle({
                      ...editorPuzzle,
                      board: { ...editorPuzzle.board, width: Number(event.target.value) },
                    })
                  }
                >
                  {[4, 5, 6, 7, 8].map((value) => (
                    <option key={`hakoiri-edit-width-${value}`} value={value}>{value}</option>
                  ))}
                </select>
                <select
                  value={editorPuzzle.board.height}
                  onChange={(event) =>
                    applyEditorPuzzle({
                      ...editorPuzzle,
                      board: { ...editorPuzzle.board, height: Number(event.target.value) },
                    })
                  }
                >
                  {[4, 5, 6, 7, 8].map((value) => (
                    <option key={`hakoiri-edit-height-${value}`} value={value}>{value}</option>
                  ))}
                </select>
              </div>
            </label>

            <div className="editor-inline-fields">
              <label className="size-field size-field-wide">
                <span>ゴールX</span>
                <select
                  value={editorPuzzle.goalPosition.x}
                  onChange={(event) =>
                    applyEditorPuzzle({
                      ...editorPuzzle,
                      goalPosition: {
                        ...editorPuzzle.goalPosition,
                        x: Number(event.target.value),
                      },
                    })
                  }
                >
                  {Array.from({ length: editorPuzzle.board.width }, (_, index) => (
                    <option key={`hakoiri-goal-x-${index}`} value={index}>{index + 1}</option>
                  ))}
                </select>
              </label>
              <label className="size-field size-field-wide">
                <span>ゴールY</span>
                <select
                  value={editorPuzzle.goalPosition.y}
                  onChange={(event) =>
                    applyEditorPuzzle({
                      ...editorPuzzle,
                      goalPosition: {
                        ...editorPuzzle.goalPosition,
                        y: Number(event.target.value),
                      },
                    })
                  }
                >
                  {Array.from({ length: editorPuzzle.board.height }, (_, index) => (
                    <option key={`hakoiri-goal-y-${index}`} value={index}>{index + 1}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="editor-divider" />

            <label className="size-field size-field-wide">
              <span>選択中の駒</span>
              <select
                value={selectedPieceId}
                onChange={(event) => setSelectedPieceId(event.target.value)}
              >
                {editorPuzzle.pieces.map((piece) => (
                  <option key={`hakoiri-piece-select-${piece.id}`} value={piece.id}>
                    {piece.label} ({piece.id})
                  </option>
                ))}
              </select>
            </label>

            <div className="editor-inline-actions">
              <button type="button" className="mode-button" onClick={addEditorPiece}>駒を追加</button>
              <button type="button" className="mode-button" onClick={removeSelectedPiece}>駒を削除</button>
            </div>

            <label className="size-field size-field-wide">
              <span>ラベル</span>
              <input
                type="text"
                value={selectedPiece?.label ?? ''}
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
                value={selectedPiece?.id ?? ''}
                onChange={(event) => {
                  const value = event.target.value.trim()
                  if (!selectedPiece || !value) {
                    return
                  }
                  const hasConflict = editorPuzzle.pieces.some(
                    (piece) => piece.id === value && piece.id !== selectedPiece.id,
                  )
                  if (hasConflict) {
                    setEditorMessage('同じ駒IDは使えません。')
                    return
                  }
                  updateSelectedPiece((piece) => ({ ...piece, id: value }))
                  setSelectedPieceId(value)
                }}
              />
            </label>

            <div className="editor-inline-fields">
              <label className="size-field size-field-wide">
                <span>X</span>
                <select
                  value={selectedPiece?.position.x ?? 0}
                  onChange={(event) => {
                    const x = Number(event.target.value)
                    updateSelectedPiece((piece) => ({
                      ...piece,
                      position: { ...piece.position, x },
                    }))
                  }}
                >
                  {Array.from({ length: editorPuzzle.board.width }, (_, index) => (
                    <option key={`hakoiri-piece-x-${index}`} value={index}>{index + 1}</option>
                  ))}
                </select>
              </label>
              <label className="size-field size-field-wide">
                <span>Y</span>
                <select
                  value={selectedPiece?.position.y ?? 0}
                  onChange={(event) => {
                    const y = Number(event.target.value)
                    updateSelectedPiece((piece) => ({
                      ...piece,
                      position: { ...piece.position, y },
                    }))
                  }}
                >
                  {Array.from({ length: editorPuzzle.board.height }, (_, index) => (
                    <option key={`hakoiri-piece-y-${index}`} value={index}>{index + 1}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="editor-inline-fields">
              <label className="size-field size-field-wide">
                <span>幅</span>
                <select
                  value={selectedPiece?.width ?? 1}
                  onChange={(event) => {
                    const width = Number(event.target.value)
                    updateSelectedPiece((piece) => ({ ...piece, width }))
                  }}
                >
                  {[1, 2, 3, 4].map((value) => (
                    <option key={`hakoiri-piece-width-${value}`} value={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label className="size-field size-field-wide">
                <span>高さ</span>
                <select
                  value={selectedPiece?.height ?? 1}
                  onChange={(event) => {
                    const height = Number(event.target.value)
                    updateSelectedPiece((piece) => ({ ...piece, height }))
                  }}
                >
                  {[1, 2, 3, 4].map((value) => (
                    <option key={`hakoiri-piece-height-${value}`} value={value}>{value}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="editor-inline-fields">
              <label className="size-field size-field-wide">
                <span>色</span>
                <input
                  type="color"
                  value={selectedPiece?.color ?? '#2563eb'}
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
                  checked={Boolean(selectedPiece?.isGoal)}
                  onChange={(event) => {
                    if (!selectedPiece) {
                      return
                    }
                    const checked = event.target.checked
                    const nextPuzzle: HakoiriPuzzleDefinition = {
                      ...editorPuzzle,
                      pieces: editorPuzzle.pieces.map((piece) => {
                        if (piece.id === selectedPiece.id) {
                          return { ...piece, isGoal: checked }
                        }
                        if (checked) {
                          return { ...piece, isGoal: false }
                        }
                        return piece
                      }),
                    }
                    applyEditorPuzzle(nextPuzzle)
                  }}
                />
              </label>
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
            <button type="button" className="mode-button" onClick={importEditorPuzzle}>
              テキストをインポート
            </button>
            <input
              ref={importFileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={importEditorPuzzleFromFile}
              style={{ display: 'none' }}
            />

            {editorMessage ? <p className="side-count">{editorMessage}</p> : null}
          </div>
        </aside>
      </div>
    </section>
  )
}

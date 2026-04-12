import { useMemo, useRef, useState } from 'react'
import { truckCatalog, truckPuzzle } from '../game/puzzles/truck'
import { defaultPuzzleMotionSettings } from '../game/settings'
import type {
  TruckOrientation,
  TruckPiece,
  TruckPuzzleDefinition,
} from '../game/truck/types'
import {
  isTruckPuzzleSolved,
  moveTruckPiece,
  truckPuzzleRule,
} from '../game/rules/truck'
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

type PieceSource = 'board' | 'reserve'

interface ImportPayload {
  puzzle: TruckPuzzleDefinition
  reservePieces: TruckPiece[]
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

function cloneTruckPiece(piece: TruckPiece): TruckPiece {
  return {
    ...piece,
    position: { ...piece.position },
  }
}

function getPieceSize(piece: TruckPiece): { width: number; height: number } {
  return piece.orientation === 'horizontal'
    ? { width: piece.length, height: 1 }
    : { width: 1, height: piece.length }
}

function toSafeFileName(raw: string, fallback: string): string {
  const normalized = raw
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

  return normalized || fallback
}

function validatePieceCommon(piece: TruckPiece): ValidationResult {
  if (!piece.id) {
    return { ok: false, message: '空の駒IDは使えません。' }
  }

  if (!Number.isInteger(piece.length) || piece.length < 2 || piece.length > 4) {
    return { ok: false, message: `駒 ${piece.id} の長さは 2〜4 にしてください。` }
  }

  if (piece.orientation !== 'horizontal' && piece.orientation !== 'vertical') {
    return { ok: false, message: `駒 ${piece.id} の向きが不正です。` }
  }

  return { ok: true }
}

function validateEditorState(
  puzzle: TruckPuzzleDefinition,
  reservePieces: TruckPiece[],
): ValidationResult {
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

  if (puzzle.pieces.length === 0 && reservePieces.length === 0) {
    return { ok: false, message: '最低1つは駒が必要です。' }
  }

  const idSet = new Set<string>()
  const occupied = new Set<string>()

  for (const piece of puzzle.pieces) {
    const common = validatePieceCommon(piece)
    if (!common.ok) {
      return common
    }

    if (idSet.has(piece.id)) {
      return { ok: false, message: `駒IDが重複しています: ${piece.id}` }
    }
    idSet.add(piece.id)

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

  for (const piece of reservePieces) {
    const common = validatePieceCommon(piece)
    if (!common.ok) {
      return common
    }

    if (idSet.has(piece.id)) {
      return { ok: false, message: `駒IDが重複しています: ${piece.id}` }
    }
    idSet.add(piece.id)

    if (piece.isGoal) {
      return { ok: false, message: 'ゴール駒は待機フィールドに置けません。' }
    }
  }

  const boardGoalPieces = puzzle.pieces.filter((piece) => piece.isGoal)
  if (boardGoalPieces.length !== 1) {
    return { ok: false, message: '盤面上にゴール駒を1つだけ配置してください。' }
  }

  if (boardGoalPieces[0].orientation !== 'horizontal') {
    return { ok: false, message: 'ゴール駒は横向きにしてください。' }
  }

  return { ok: true }
}

function normalizePiece(input: unknown, index: number): TruckPiece {
  if (typeof input !== 'object' || input === null) {
    throw new Error(`pieces[${index}] の形式が不正です。`)
  }

  const item = input as Partial<TruckPiece>
  const orientation = item.orientation === 'vertical' ? 'vertical' : 'horizontal'

  return {
    id: typeof item.id === 'string' ? item.id : `piece-${index + 1}`,
    label: typeof item.label === 'string' ? item.label : `P${index + 1}`,
    position: {
      x: Number(item.position?.x ?? 0),
      y: Number(item.position?.y ?? 0),
    },
    length: Number(item.length),
    orientation,
    color: typeof item.color === 'string' ? item.color : '#2563eb',
    isGoal: Boolean(item.isGoal),
  }
}

function normalizeImportedPayload(input: unknown): ImportPayload {
  if (typeof input !== 'object' || input === null) {
    throw new Error('JSONの形式が不正です。')
  }

  const source = input as Partial<TruckPuzzleDefinition> & {
    reservePieces?: unknown
    puzzle?: unknown
  }

  const payloadSource =
    source.puzzle && typeof source.puzzle === 'object'
      ? (source.puzzle as Partial<TruckPuzzleDefinition> & { reservePieces?: unknown })
      : source

  const rawPieces = Array.isArray(payloadSource.pieces) ? payloadSource.pieces : null
  if (!payloadSource.board || typeof payloadSource.board !== 'object' || !rawPieces) {
    throw new Error('board / pieces を含むJSONを指定してください。')
  }

  const puzzle: TruckPuzzleDefinition = {
    id: typeof payloadSource.id === 'string' ? payloadSource.id : 'truck-custom',
    title: typeof payloadSource.title === 'string' ? payloadSource.title : 'カスタムトラック',
    board: {
      width: Number((payloadSource.board as { width?: unknown }).width),
      height: Number((payloadSource.board as { height?: unknown }).height),
    },
    pieces: rawPieces.map((piece, index) => normalizePiece(piece, index)),
    goalRow: Number(payloadSource.goalRow),
    rule: truckPuzzleRule,
  }

  const rawReserve = Array.isArray(payloadSource.reservePieces)
    ? payloadSource.reservePieces
    : Array.isArray(source.reservePieces)
      ? source.reservePieces
      : []

  const reservePieces = rawReserve.map((piece, index) => {
    const normalized = normalizePiece(piece, index)
    return {
      ...normalized,
      isGoal: false,
      position: { x: 0, y: 0 },
    }
  })

  return { puzzle, reservePieces }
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
  const importFileInputRef = useRef<HTMLInputElement | null>(null)
  const [selectedProblemId, setSelectedProblemId] = useState<string | undefined>(
    truckCatalog[0].id,
  )
  const [isCourseMenuOpen, setIsCourseMenuOpen] = useState(false)
  const [editorPuzzle, setEditorPuzzle] = useState<TruckPuzzleDefinition>(
    cloneTruckPuzzle(truckPuzzle),
  )
  const [reservePieces, setReservePieces] = useState<TruckPiece[]>([])
  const [selectedSource, setSelectedSource] = useState<PieceSource>('board')
  const [selectedPieceId, setSelectedPieceId] = useState<string>(
    truckPuzzle.pieces[0]?.id ?? '',
  )
  const [reserveDraggingPiece, setReserveDraggingPiece] = useState<TruckPiece | null>(null)
  const [isReserveDropHovering, setIsReserveDropHovering] = useState(false)
  const [serializedText, setSerializedText] = useState('')
  const [editorMessage, setEditorMessage] = useState<string | null>(null)
  const [isTestPlaying, setIsTestPlaying] = useState(false)
  const [testPuzzle, setTestPuzzle] = useState<TruckPuzzleDefinition>(
    cloneTruckPuzzle(truckPuzzle),
  )
  const [testMoveCount, setTestMoveCount] = useState(0)

  const selectedPiece = useMemo(() => {
    if (selectedSource === 'board') {
      return editorPuzzle.pieces.find((piece) => piece.id === selectedPieceId)
    }
    return reservePieces.find((piece) => piece.id === selectedPieceId)
  }, [editorPuzzle.pieces, reservePieces, selectedPieceId, selectedSource])

  const boardPieceIds = useMemo(
    () => new Set(editorPuzzle.pieces.map((piece) => piece.id)),
    [editorPuzzle.pieces],
  )
  const isTestSolved = isTruckPuzzleSolved(testPuzzle)

  const applyEditorState = (
    nextPuzzle: TruckPuzzleDefinition,
    nextReservePieces: TruckPiece[],
    message: string | null = null,
  ): boolean => {
    const validation = validateEditorState(nextPuzzle, nextReservePieces)
    if (!validation.ok) {
      setEditorMessage(validation.message ?? '編集内容が不正です。')
      return false
    }

    setEditorPuzzle(nextPuzzle)
    setReservePieces(nextReservePieces)
    setSelectedPieceId((current) => {
      if (nextPuzzle.pieces.some((piece) => piece.id === current)) {
        setSelectedSource('board')
        return current
      }
      if (nextReservePieces.some((piece) => piece.id === current)) {
        setSelectedSource('reserve')
        return current
      }
      if (nextPuzzle.pieces.length > 0) {
        setSelectedSource('board')
        return nextPuzzle.pieces[0].id
      }
      if (nextReservePieces.length > 0) {
        setSelectedSource('reserve')
        return nextReservePieces[0].id
      }
      return ''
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
    setReservePieces([])
    setSelectedSource('board')
    setSelectedPieceId(basePuzzle.pieces[0]?.id ?? '')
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
    setReservePieces([])
    setSelectedSource('board')
    setSelectedPieceId(next.pieces[0]?.id ?? '')
    setEditorMessage('編集内容を初期化しました。')
  }

  const updateSelectedPiece = (updater: (piece: TruckPiece) => TruckPiece) => {
    if (!selectedPiece) {
      setEditorMessage('駒を選択してください。')
      return
    }

    if (selectedSource === 'board') {
      const nextPuzzle: TruckPuzzleDefinition = {
        ...editorPuzzle,
        pieces: editorPuzzle.pieces.map((piece) =>
          piece.id === selectedPiece.id ? updater(piece) : piece,
        ),
      }
      applyEditorState(nextPuzzle, reservePieces)
      return
    }

    const nextReserve = reservePieces.map((piece) =>
      piece.id === selectedPiece.id
        ? {
            ...updater(piece),
            isGoal: false,
            position: { x: 0, y: 0 },
          }
        : piece,
    )
    applyEditorState(editorPuzzle, nextReserve)
  }

  const movePieceToPosition = (pieceId: string, position: { x: number; y: number }) => {
    const nextPuzzle: TruckPuzzleDefinition = {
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

    applyEditorState(nextPuzzle, reservePieces)
  }

  const addEditorPiece = () => {
    const usedIds = new Set([
      ...editorPuzzle.pieces.map((piece) => piece.id),
      ...reservePieces.map((piece) => piece.id),
    ])

    let index = editorPuzzle.pieces.length + reservePieces.length + 1
    let candidateId = `piece-${index}`

    while (usedIds.has(candidateId)) {
      index += 1
      candidateId = `piece-${index}`
    }

    const nextPiece: TruckPiece = {
      id: candidateId,
      label: `P${index}`,
      length: 2,
      orientation: 'horizontal',
      color: '#2563eb',
      position: { x: 0, y: 0 },
      isGoal: false,
    }

    const nextReserve = [...reservePieces, nextPiece]
    if (applyEditorState(editorPuzzle, nextReserve, '駒を待機フィールドへ追加しました。')) {
      setSelectedSource('reserve')
      setSelectedPieceId(candidateId)
    }
  }

  const placeSelectedReservePiece = () => {
    if (selectedSource !== 'reserve') {
      setEditorMessage('待機フィールドの駒を選択してください。')
      return
    }

    const piece = reservePieces.find((item) => item.id === selectedPieceId)
    if (!piece) {
      setEditorMessage('駒を選択してください。')
      return
    }

    const position = findFirstAvailablePosition(
      editorPuzzle,
      piece.orientation,
      piece.length,
    )

    if (!position) {
      setEditorMessage('盤面に空きがないため配置できません。')
      return
    }

    const nextPuzzle: TruckPuzzleDefinition = {
      ...editorPuzzle,
      pieces: [...editorPuzzle.pieces, { ...piece, position }],
    }
    const nextReserve = reservePieces.filter((item) => item.id !== piece.id)

    if (applyEditorState(nextPuzzle, nextReserve, '駒を盤面に配置しました。')) {
      setSelectedSource('board')
      setSelectedPieceId(piece.id)
    }
  }

  const dropPieceToCell = (
    pieceId: string,
    source: PieceSource,
    position: { x: number; y: number },
  ) => {
    if (source === 'reserve') {
      setReserveDraggingPiece(null)
    }

    if (source === 'reserve') {
      const piece = reservePieces.find((item) => item.id === pieceId)
      if (!piece) {
        return
      }

      const nextPuzzle: TruckPuzzleDefinition = {
        ...editorPuzzle,
        pieces: [...editorPuzzle.pieces, { ...piece, position }],
      }
      const nextReserve = reservePieces.filter((item) => item.id !== pieceId)
      if (applyEditorState(nextPuzzle, nextReserve, '待機フィールドから配置しました。')) {
        setSelectedSource('board')
        setSelectedPieceId(pieceId)
      }
      return
    }

    const nextPuzzle: TruckPuzzleDefinition = {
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
    applyEditorState(nextPuzzle, reservePieces)
  }

  const dropPieceToReserve = (pieceId: string, source: PieceSource) => {
    if (source !== 'board') {
      return
    }

    const piece = editorPuzzle.pieces.find((item) => item.id === pieceId)
    if (!piece || piece.isGoal) {
      return
    }

    const nextPuzzle: TruckPuzzleDefinition = {
      ...editorPuzzle,
      pieces: editorPuzzle.pieces.filter((item) => item.id !== pieceId),
    }
    const nextReserve = [...reservePieces, { ...piece, position: { x: 0, y: 0 }, isGoal: false }]
    if (applyEditorState(nextPuzzle, nextReserve, '盤面から待機フィールドへ移動しました。')) {
      setSelectedSource('reserve')
      setSelectedPieceId(pieceId)
    }
  }

  const moveSelectedBoardPieceToReserve = () => {
    if (selectedSource !== 'board') {
      setEditorMessage('盤面上の駒を選択してください。')
      return
    }

    const piece = editorPuzzle.pieces.find((item) => item.id === selectedPieceId)
    if (!piece) {
      setEditorMessage('駒を選択してください。')
      return
    }

    if (piece.isGoal) {
      setEditorMessage('ゴール駒は待機フィールドへ移動できません。')
      return
    }

    const nextPuzzle: TruckPuzzleDefinition = {
      ...editorPuzzle,
      pieces: editorPuzzle.pieces.filter((item) => item.id !== piece.id),
    }
    const nextReserve = [...reservePieces, { ...piece, position: { x: 0, y: 0 }, isGoal: false }]

    if (applyEditorState(nextPuzzle, nextReserve, '駒を待機フィールドへ移動しました。')) {
      setSelectedSource('reserve')
      setSelectedPieceId(piece.id)
    }
  }

  const removeSelectedPiece = () => {
    if (!selectedPiece) {
      setEditorMessage('駒を選択してください。')
      return
    }

    if (selectedSource === 'board') {
      if (selectedPiece.isGoal) {
        setEditorMessage('ゴール駒は削除できません。')
        return
      }

      const nextPuzzle: TruckPuzzleDefinition = {
        ...editorPuzzle,
        pieces: editorPuzzle.pieces.filter((piece) => piece.id !== selectedPiece.id),
      }
      applyEditorState(nextPuzzle, reservePieces, '盤面の駒を削除しました。')
      return
    }

    const nextReserve = reservePieces.filter((piece) => piece.id !== selectedPiece.id)
    applyEditorState(editorPuzzle, nextReserve, '待機フィールドの駒を削除しました。')
  }

  const exportEditorPuzzle = async () => {
    const serialized = JSON.stringify(
      {
        ...editorPuzzle,
        reservePieces,
      },
      null,
      2,
    )
    setSerializedText(serialized)

    const blob = new Blob([serialized], { type: 'application/json;charset=utf-8' })
    const fileNameBase = toSafeFileName(
      editorPuzzle.title || editorPuzzle.id || '',
      'truck-custom',
    )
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

  const importEditorPuzzleFromText = (rawText: string) => {
    if (!rawText.trim()) {
      setEditorMessage('インポートするJSONを入力してください。')
      return
    }

    try {
      const parsed = JSON.parse(rawText)
      const { puzzle, reservePieces: importedReserve } = normalizeImportedPayload(parsed)
      const validation = validateEditorState(puzzle, importedReserve)
      if (!validation.ok) {
        setEditorMessage(validation.message ?? 'インポート内容が不正です。')
        return
      }

      setEditorPuzzle(cloneTruckPuzzle(puzzle))
      setReservePieces(importedReserve.map((piece) => cloneTruckPiece(piece)))
      setSelectedProblemId(undefined)
      if (puzzle.pieces.length > 0) {
        setSelectedSource('board')
        setSelectedPieceId(puzzle.pieces[0].id)
      } else if (importedReserve.length > 0) {
        setSelectedSource('reserve')
        setSelectedPieceId(importedReserve[0].id)
      } else {
        setSelectedPieceId('')
      }
      setEditorMessage('JSONをインポートしました。')
    } catch {
      setEditorMessage('JSONの読み込みに失敗しました。')
    }
  }

  const importEditorPuzzle = () => {
    importEditorPuzzleFromText(serializedText)
  }

  const openImportFilePicker = () => {
    importFileInputRef.current?.click()
  }

  const importEditorPuzzleFromFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    try {
      const text = await file.text()
      setSerializedText(text)
      importEditorPuzzleFromText(text)
    } catch {
      setEditorMessage('ファイルの読み込みに失敗しました。')
    } finally {
      event.target.value = ''
    }
  }

  const startTestPlay = () => {
    const validation = validateEditorState(editorPuzzle, reservePieces)
    if (!validation.ok) {
      setEditorMessage(validation.message ?? 'テストプレイを開始できません。')
      return
    }

    const next = cloneTruckPuzzle(editorPuzzle)
    setTestPuzzle(next)
    setTestMoveCount(0)
    setIsTestPlaying(true)
    if (reservePieces.length > 0) {
      setEditorMessage('待機フィールドの駒はテストプレイに含まれません。')
    } else {
      setEditorMessage('テストプレイを開始しました。')
    }
  }

  const resetTestPlay = () => {
    setTestPuzzle(cloneTruckPuzzle(editorPuzzle))
    setTestMoveCount(0)
  }

  const endTestPlay = () => {
    setIsTestPlaying(false)
    setEditorMessage('テストプレイを終了しました。')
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
    <section className="panel panel-truck-edit">
      <div className="mode-layout">
        <div className="mode-main">
          <div className="play-column">
            <p className="editor-banner">
              {isTestPlaying
                ? `テストプレイ中  手数: ${testMoveCount}  状態: ${isTestSolved ? 'クリア' : 'プレイ中'}`
                : 'トラックパズル エディット画面'}
            </p>
            <div className="board-stage">
              <TruckBoard
                puzzle={isTestPlaying ? testPuzzle : editorPuzzle}
                motionSettings={defaultPuzzleMotionSettings}
                editorMode={!isTestPlaying}
                disabled={isTestPlaying ? isTestSolved : false}
                reserveDraggingPieceSize={
                  !isTestPlaying && reserveDraggingPiece
                    ? getPieceSize(reserveDraggingPiece)
                    : null
                }
                selectedPieceId={
                  !isTestPlaying && selectedSource === 'board'
                    ? selectedPieceId
                    : undefined
                }
                onSelectPiece={(pieceId) => {
                  if (isTestPlaying) {
                    return
                  }
                  setSelectedSource('board')
                  setSelectedPieceId(pieceId)
                }}
                onMovePieceToPosition={movePieceToPosition}
                onDropPieceToCell={dropPieceToCell}
                onDropBoardPieceToReserve={(pieceId) =>
                  dropPieceToReserve(pieceId, 'board')
                }
                onReserveDropHoverChange={(isHovering) => {
                  setIsReserveDropHovering(isHovering)
                }}
                onMovePiece={(pieceId, direction) => {
                  if (!isTestPlaying) {
                    return
                  }

                  setTestPuzzle((current) => {
                    const next = moveTruckPiece(current, pieceId, direction)
                    if (next !== current) {
                      setTestMoveCount((count) => count + 1)
                    }
                    return next
                  })
                }}
              />
            </div>

            {!isTestPlaying ? (
              <div
                className={
                  isReserveDropHovering ? 'reserve-field is-drop-hover' : 'reserve-field'
                }
                data-reserve-drop="true"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  setIsReserveDropHovering(false)
                  const pieceId = event.dataTransfer.getData('application/x-truck-piece-id')
                  const source = event.dataTransfer.getData('application/x-truck-piece-source')
                  if (!pieceId || (source !== 'board' && source !== 'reserve')) {
                    return
                  }
                  dropPieceToReserve(pieceId, source)
                }}
              >
                <p className="side-label">待機フィールド</p>
                {isReserveDropHovering ? (
                  <div className="reserve-drop-guide" aria-hidden="true">
                    <span className="reserve-drop-guide-arrow">↓</span>
                    <span>ここでドロップすると待機へ移動</span>
                  </div>
                ) : null}
                <div className="reserve-list">
                  {reservePieces.length === 0 ? (
                    <p className="side-count">待機中のコマはありません</p>
                  ) : (
                    reservePieces.map((piece) => (
                      <button
                        key={`reserve-${piece.id}`}
                        type="button"
                        className={
                          selectedSource === 'reserve' && selectedPieceId === piece.id
                            ? 'reserve-piece-button active'
                            : 'reserve-piece-button'
                        }
                        onClick={() => {
                          setSelectedSource('reserve')
                          setSelectedPieceId(piece.id)
                        }}
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.setData('application/x-truck-piece-id', piece.id)
                          event.dataTransfer.setData('application/x-truck-piece-source', 'reserve')
                          event.dataTransfer.effectAllowed = 'move'
                          setReserveDraggingPiece(piece)
                        }}
                        onDragEnd={() => {
                          setReserveDraggingPiece(null)
                        }}
                        data-orientation={piece.orientation}
                        data-length={piece.length}
                        style={{ backgroundColor: piece.color }}
                      >
                        <span className="reserve-piece-label">{piece.label}</span>
                        <span className="reserve-piece-meta">
                          {piece.orientation === 'horizontal' ? '横' : '縦'} / {piece.length}マス
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : null}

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
              <span>フィールド名</span>
              <input
                type="text"
                value={editorPuzzle.title}
                onChange={(event) => {
                  applyEditorState(
                    {
                      ...editorPuzzle,
                      title: event.target.value,
                    },
                    reservePieces,
                  )
                }}
              />
            </label>

            <label className="size-field size-field-wide">
              <span>盤面サイズ</span>
              <div className="editor-inline-fields">
                <select
                  value={editorPuzzle.board.width}
                  onChange={(event) => {
                    const width = Number(event.target.value)
                    applyEditorState(
                      {
                        ...editorPuzzle,
                        board: { ...editorPuzzle.board, width },
                      },
                      reservePieces,
                    )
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
                    applyEditorState(
                      {
                        ...editorPuzzle,
                        board: { ...editorPuzzle.board, height },
                      },
                      reservePieces,
                    )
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
                  applyEditorState(
                    {
                      ...editorPuzzle,
                      goalRow,
                    },
                    reservePieces,
                  )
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
              <span>選択元</span>
              <select
                value={selectedSource}
                onChange={(event) => {
                  const source = event.target.value as PieceSource
                  setSelectedSource(source)
                  if (source === 'board') {
                    setSelectedPieceId(editorPuzzle.pieces[0]?.id ?? '')
                  } else {
                    setSelectedPieceId(reservePieces[0]?.id ?? '')
                  }
                }}
              >
                <option value="board">盤面</option>
                <option value="reserve">待機</option>
              </select>
            </label>

            <label className="size-field size-field-wide">
              <span>選択中の駒</span>
              <select
                value={selectedPieceId}
                onChange={(event) => setSelectedPieceId(event.target.value)}
              >
                {(selectedSource === 'board' ? editorPuzzle.pieces : reservePieces).map((piece) => (
                  <option key={`piece-select-${piece.id}`} value={piece.id}>
                    {piece.label} ({piece.id})
                  </option>
                ))}
              </select>
            </label>

            <div className="editor-inline-actions">
              <button type="button" className="mode-button" onClick={addEditorPiece}>駒を追加</button>
              <button
                type="button"
                className="mode-button"
                onClick={selectedSource === 'board' ? moveSelectedBoardPieceToReserve : placeSelectedReservePiece}
              >
                {selectedSource === 'board' ? '待機へ移動' : '盤面へ配置'}
              </button>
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

                  const hasConflict =
                    boardPieceIds.has(value) && value !== selectedPiece.id
                      ? true
                      : reservePieces.some(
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
                <span>向き</span>
                <select
                  value={selectedPiece?.orientation ?? 'horizontal'}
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
                  value={selectedPiece?.length ?? 2}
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
                  checked={Boolean(selectedSource === 'board' && selectedPiece?.isGoal)}
                  disabled={selectedSource !== 'board'}
                  onChange={(event) => {
                    if (selectedSource !== 'board' || !selectedPiece) {
                      return
                    }

                    const checked = event.target.checked
                    const nextPuzzle: TruckPuzzleDefinition = {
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

                    applyEditorState(nextPuzzle, reservePieces)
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

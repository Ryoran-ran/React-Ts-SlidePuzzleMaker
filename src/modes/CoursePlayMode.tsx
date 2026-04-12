import { useEffect, useMemo, useRef, useState } from 'react'
import type { HakoiriPuzzleDefinition } from '../game/hakoiri/types'
import { hakoiriRule, isHakoiriSolved, moveHakoiriPiece } from '../game/rules/hakoiri'
import { defaultPuzzleMotionSettings } from '../game/settings'
import type { TruckPuzzleDefinition } from '../game/truck/types'
import { isTruckPuzzleSolved, moveTruckPiece, truckPuzzleRule } from '../game/rules/truck'
import { usePlayTimer } from '../shared/hooks/usePlayTimer'
import { ClearOverlay } from '../shared/ui/ClearOverlay'
import { PlayStats } from '../shared/ui/PlayStats'
import { ResetButton } from '../shared/ui/ResetButton'
import { HakoiriBoard } from '../ui/HakoiriBoard'
import { TruckBoard } from '../ui/TruckBoard'
import { unzip } from '../shared/utils/zip'

interface CoursePlayModeProps {
  showSettings?: boolean
}

type CourseKind = 'truck' | 'hakoiri'

interface CourseEntry {
  id: string
  title: string
  type: CourseKind
  sourceName: string
  truckPuzzle?: TruckPuzzleDefinition
  hakoiriPuzzle?: HakoiriPuzzleDefinition
}

function kindLabel(type: CourseKind): string {
  return type === 'truck' ? 'トラック' : '箱入り娘'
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

function toCourseId(sourceName: string, index: number): string {
  const base = sourceName
    .replace(/^.*[\\/]/, '')
    .replace(/\.json$/i, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()

  return base ? `${base}-${index + 1}` : `course-${index + 1}`
}

function parseCourseFromJson(raw: string, sourceName: string, index: number): CourseEntry | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return null
  }

  const payload = parsed as Record<string, unknown>
  const title =
    typeof payload.title === 'string' && payload.title.trim().length > 0
      ? payload.title
      : sourceName.replace(/^.*[\\/]/, '').replace(/\.json$/i, '')

  const id = toCourseId(sourceName, index)

  // Truck puzzle detection
  if (
    typeof payload.goalRow === 'number' &&
    payload.board &&
    typeof payload.board === 'object' &&
    Array.isArray(payload.pieces)
  ) {
    const truckPuzzle: TruckPuzzleDefinition = {
      id,
      title,
      board: {
        width: Number((payload.board as Record<string, unknown>).width),
        height: Number((payload.board as Record<string, unknown>).height),
      },
      goalRow: Number(payload.goalRow),
      pieces: (payload.pieces as Array<Record<string, unknown>>).map((piece, pieceIndex) => ({
        id: typeof piece.id === 'string' ? piece.id : `piece-${pieceIndex + 1}`,
        label: typeof piece.label === 'string' ? piece.label : `P${pieceIndex + 1}`,
        position: {
          x: Number((piece.position as Record<string, unknown> | undefined)?.x ?? 0),
          y: Number((piece.position as Record<string, unknown> | undefined)?.y ?? 0),
        },
        length: Number(piece.length ?? 2),
        orientation: piece.orientation === 'vertical' ? 'vertical' : 'horizontal',
        color: typeof piece.color === 'string' ? piece.color : '#2563eb',
        isGoal: Boolean(piece.isGoal),
      })),
      rule: truckPuzzleRule,
    }

    return {
      id,
      title,
      type: 'truck',
      sourceName,
      truckPuzzle,
    }
  }

  // Hakoiri puzzle detection
  if (
    payload.goalPosition &&
    typeof payload.goalPosition === 'object' &&
    payload.board &&
    typeof payload.board === 'object' &&
    Array.isArray(payload.pieces)
  ) {
    const hakoiriPuzzle: HakoiriPuzzleDefinition = {
      id,
      title,
      board: {
        width: Number((payload.board as Record<string, unknown>).width),
        height: Number((payload.board as Record<string, unknown>).height),
      },
      goalPosition: {
        x: Number((payload.goalPosition as Record<string, unknown>).x),
        y: Number((payload.goalPosition as Record<string, unknown>).y),
      },
      pieces: (payload.pieces as Array<Record<string, unknown>>).map((piece, pieceIndex) => ({
        id: typeof piece.id === 'string' ? piece.id : `piece-${pieceIndex + 1}`,
        label: typeof piece.label === 'string' ? piece.label : `P${pieceIndex + 1}`,
        position: {
          x: Number((piece.position as Record<string, unknown> | undefined)?.x ?? 0),
          y: Number((piece.position as Record<string, unknown> | undefined)?.y ?? 0),
        },
        width: Number(piece.width ?? 1),
        height: Number(piece.height ?? 1),
        color: typeof piece.color === 'string' ? piece.color : '#2563eb',
        isGoal: Boolean(piece.isGoal),
      })),
      rule: hakoiriRule,
    }

    return {
      id,
      title,
      type: 'hakoiri',
      sourceName,
      hakoiriPuzzle,
    }
  }

  return null
}

export function CoursePlayMode({ showSettings = false }: CoursePlayModeProps) {
  const importZipInputRef = useRef<HTMLInputElement | null>(null)
  const timer = usePlayTimer()
  const [courses, setCourses] = useState<CourseEntry[]>([])
  const [isCourseMenuOpen, setIsCourseMenuOpen] = useState(false)
  const [showClearEffect, setShowClearEffect] = useState(false)
  const [selectedCourseId, setSelectedCourseId] = useState<string>('')
  const [moveCount, setMoveCount] = useState(0)
  const [truckPuzzle, setTruckPuzzle] = useState<TruckPuzzleDefinition | null>(null)
  const [hakoiriPuzzle, setHakoiriPuzzle] = useState<HakoiriPuzzleDefinition | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const selectedCourse = useMemo(
    () => courses.find((course) => course.id === selectedCourseId) ?? null,
    [courses, selectedCourseId],
  )
  const isSolved =
    selectedCourse?.type === 'truck'
      ? truckPuzzle
        ? isTruckPuzzleSolved(truckPuzzle)
        : false
      : selectedCourse?.type === 'hakoiri'
        ? hakoiriPuzzle
          ? isHakoiriSolved(hakoiriPuzzle)
          : false
        : false
  const previousSolvedRef = useRef(isSolved)
  const suppressNextClearEffectRef = useRef(false)

  useEffect(() => {
    if (suppressNextClearEffectRef.current) {
      suppressNextClearEffectRef.current = false
      previousSolvedRef.current = isSolved
      setShowClearEffect(false)
      return undefined
    }

    if (!previousSolvedRef.current && isSolved) {
      timer.stop()
      setShowClearEffect(true)

      const timeoutId = window.setTimeout(() => {
        setShowClearEffect(false)
      }, 2200)

      previousSolvedRef.current = isSolved
      return () => window.clearTimeout(timeoutId)
    }

    previousSolvedRef.current = isSolved
    return undefined
  }, [isSolved, timer])

  const loadCourse = (course: CourseEntry) => {
    setShowClearEffect(false)
    suppressNextClearEffectRef.current = true
    setSelectedCourseId(course.id)
    setMoveCount(0)
    timer.reset()

    if (course.type === 'truck' && course.truckPuzzle) {
      setTruckPuzzle(cloneTruckPuzzle(course.truckPuzzle))
      setHakoiriPuzzle(null)
      setMessage(`コースを読み込みました: ${course.title}`)
      return
    }

    if (course.type === 'hakoiri' && course.hakoiriPuzzle) {
      setHakoiriPuzzle(cloneHakoiriPuzzle(course.hakoiriPuzzle))
      setTruckPuzzle(null)
      setMessage(`コースを読み込みました: ${course.title}`)
      return
    }

    setMessage('コースの読み込みに失敗しました。')
  }

  const resetCourse = () => {
    if (!selectedCourse) {
      return
    }
    loadCourse(selectedCourse)
    setMessage('コースをリセットしました。')
  }

  const openZipPicker = () => {
    importZipInputRef.current?.click()
  }

  const importCourseZip = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    try {
      const buffer = await file.arrayBuffer()
      const zipEntries = await unzip(buffer)
      const decoder = new TextDecoder('utf-8')
      const jsonEntries = zipEntries.filter((entry) => entry.name.toLowerCase().endsWith('.json'))

      if (jsonEntries.length === 0) {
        setMessage('ZIP内にJSONファイルが見つかりません。')
        return
      }

      const importedCourses = jsonEntries
        .map((entry, index) => parseCourseFromJson(decoder.decode(entry.data), entry.name, index))
        .filter((course): course is CourseEntry => course !== null)

      if (importedCourses.length === 0) {
        setMessage('読み込めるコース形式のJSONがありませんでした。')
        return
      }

      setCourses(importedCourses)
      setShowClearEffect(false)
      suppressNextClearEffectRef.current = true
      setSelectedCourseId('')
      setMoveCount(0)
      setTruckPuzzle(null)
      setHakoiriPuzzle(null)
      timer.reset()
      setIsCourseMenuOpen(true)
      setMessage(`${importedCourses.length}件のコースを読み込みました。コース一覧の「選択」を押してください。`)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'ZIPの読み込みに失敗しました。'
      setMessage(errorMessage)
    } finally {
      event.target.value = ''
    }
  }

  return (
    <section className="panel">
      <div className="mode-layout">
        <div className={showClearEffect ? 'mode-main is-cleared' : 'mode-main'}>
          <div className="play-column">
            <PlayStats moveCount={moveCount} elapsedSeconds={timer.elapsedSeconds} />
            <div className="board-stage">
              {selectedCourse?.type === 'truck' && truckPuzzle ? (
                <TruckBoard
                  puzzle={truckPuzzle}
                  motionSettings={defaultPuzzleMotionSettings}
                  disabled={isSolved}
                  onMovePiece={(pieceId, direction) => {
                    const next = moveTruckPiece(truckPuzzle, pieceId, direction)
                    if (next !== truckPuzzle) {
                      if (moveCount === 0) {
                        timer.start()
                      }
                      setShowClearEffect(false)
                      setTruckPuzzle(next)
                      setMoveCount((count) => count + 1)
                    }
                  }}
                />
              ) : selectedCourse?.type === 'hakoiri' && hakoiriPuzzle ? (
                <HakoiriBoard
                  puzzle={hakoiriPuzzle}
                  motionSettings={defaultPuzzleMotionSettings}
                  disabled={isSolved}
                  onMovePiece={(pieceId, direction) => {
                    const next = moveHakoiriPiece(hakoiriPuzzle, pieceId, direction)
                    if (next !== hakoiriPuzzle) {
                      if (moveCount === 0) {
                        timer.start()
                      }
                      setShowClearEffect(false)
                      setHakoiriPuzzle(next)
                      setMoveCount((count) => count + 1)
                    }
                  }}
                />
              ) : (
                <div className="placeholder-card">
                  <p className="placeholder-title">コースを読み込んでください</p>
                  <p className="placeholder-copy">ZIPをインポートするとここで遊べます。</p>
                </div>
              )}

              {showClearEffect ? <ClearOverlay /> : null}
            </div>

            <div className="bottom-action-bar">
              <button type="button" className="mode-button" onClick={openZipPicker}>
                ZIPをインポート
              </button>
              <button
                type="button"
                className="mode-button"
                onClick={() => setIsCourseMenuOpen(true)}
                disabled={courses.length === 0}
              >
                コース選択
              </button>
              <ResetButton onReset={resetCourse} />
            </div>
            <input
              ref={importZipInputRef}
              type="file"
              accept=".zip,application/zip"
              onChange={importCourseZip}
              style={{ display: 'none' }}
            />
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
                <div className="course-builder-grid course-play-menu-list">
                  {courses.length === 0 ? (
                    <div className="course-builder-card is-empty">
                      <p className="placeholder-title">コース未読込</p>
                      <p className="placeholder-copy">ZIPをインポートするとここに一覧表示されます。</p>
                    </div>
                  ) : (
                    courses.map((course, index) => (
                      <article
                        key={course.id}
                        className={
                          selectedCourseId === course.id
                            ? 'course-builder-card is-selected'
                            : 'course-builder-card'
                        }
                      >
                        <div className="course-play-row">
                          <div className="course-builder-select">
                            <span className="course-builder-order">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <span className="course-builder-summary">
                              <strong>{course.sourceName}</strong>
                              {' | '}
                              種類: {kindLabel(course.type)}
                              {' | '}
                              コース名: {course.title}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="mode-button course-play-select-button"
                            onClick={() => {
                              loadCourse(course)
                              setIsCourseMenuOpen(false)
                            }}
                            disabled={selectedCourseId === course.id}
                          >
                            {selectedCourseId === course.id ? '選択中' : '選択'}
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <aside className={showSettings ? 'mode-sidebar is-open' : 'mode-sidebar'}>
          <div className="side-panel">
            <p className="side-label">Course Play</p>
            <p className="side-status">状態: {isSolved ? 'クリア' : 'プレイ中'}</p>
            {message ? <p className="side-count">{message}</p> : null}
            {selectedCourse ? (
              <>
                <div className="editor-divider" />
                <p className="side-count">選択中: {selectedCourse.title}</p>
                <p className="side-count">種類: {kindLabel(selectedCourse.type)}</p>
                <p className="side-count">元ファイル: {selectedCourse.sourceName}</p>
              </>
            ) : null}
          </div>
        </aside>
      </div>
    </section>
  )
}

import { useMemo, useRef, useState } from 'react'
import { unzip, zip } from '../shared/utils/zip'

interface CourseBuilderModeProps {
  showSettings?: boolean
}

type CourseKind = 'truck' | 'hakoiri' | 'unknown'

interface BuilderCourseEntry {
  id: string
  title: string
  type: CourseKind
  sourceName: string
  payload: unknown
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

function toEntryId(sourceName: string, index: number): string {
  return `${sourceName}-${index + 1}-${Math.random().toString(36).slice(2, 8)}`
}

function detectCourseKind(payload: Record<string, unknown>): CourseKind {
  if (
    typeof payload.goalRow === 'number' &&
    payload.board &&
    typeof payload.board === 'object' &&
    Array.isArray(payload.pieces)
  ) {
    return 'truck'
  }
  if (
    payload.goalPosition &&
    typeof payload.goalPosition === 'object' &&
    payload.board &&
    typeof payload.board === 'object' &&
    Array.isArray(payload.pieces)
  ) {
    return 'hakoiri'
  }
  return 'unknown'
}

function parseBuilderEntry(raw: string, sourceName: string, index: number): BuilderCourseEntry | null {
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

  return {
    id: toEntryId(sourceName, index),
    title,
    type: detectCourseKind(payload),
    sourceName,
    payload,
  }
}

function kindLabel(type: CourseKind): string {
  if (type === 'truck') {
    return 'トラック'
  }
  if (type === 'hakoiri') {
    return '箱入り娘'
  }
  return '不明'
}

export function CourseBuilderMode({ showSettings = false }: CourseBuilderModeProps) {
  const importJsonInputRef = useRef<HTMLInputElement | null>(null)
  const importZipInputRef = useRef<HTMLInputElement | null>(null)
  const [courses, setCourses] = useState<BuilderCourseEntry[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState<string>('')
  const [draggingCourseId, setDraggingCourseId] = useState<string | null>(null)
  const [dropIndicator, setDropIndicator] = useState<{
    courseId: string
    placement: 'before' | 'after'
  } | null>(null)
  const [zipFileName, setZipFileName] = useState(`course-set-${new Date().toISOString().slice(0, 10)}`)
  const [message, setMessage] = useState<string | null>(null)

  const selectedCourse = useMemo(
    () => courses.find((course) => course.id === selectedCourseId) ?? null,
    [courses, selectedCourseId],
  )

  const openJsonPicker = () => {
    importJsonInputRef.current?.click()
  }

  const openZipPicker = () => {
    importZipInputRef.current?.click()
  }

  const importJsonFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    if (files.length === 0) {
      return
    }

    try {
      const imported: BuilderCourseEntry[] = []
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]
        const text = await file.text()
        const entry = parseBuilderEntry(text, file.name, i)
        if (entry) {
          imported.push(entry)
        }
      }

      if (imported.length === 0) {
        setMessage('読み込めるJSONがありませんでした。')
        return
      }

      setCourses((current) => {
        const next = [...current, ...imported]
        if (!selectedCourseId && next.length > 0) {
          setSelectedCourseId(next[0].id)
        }
        return next
      })
      setMessage(`${imported.length}件のJSONを追加しました。`)
    } catch {
      setMessage('JSONファイルの読み込みに失敗しました。')
    } finally {
      event.target.value = ''
    }
  }

  const importZipFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    try {
      const buffer = await file.arrayBuffer()
      const zipEntries = await unzip(buffer)
      const decoder = new TextDecoder('utf-8')
      const jsonEntries = zipEntries.filter((entry) => entry.name.toLowerCase().endsWith('.json'))
      const imported = jsonEntries
        .map((entry, index) => parseBuilderEntry(decoder.decode(entry.data), entry.name, index))
        .filter((entry): entry is BuilderCourseEntry => entry !== null)

      if (imported.length === 0) {
        setMessage('ZIP内に編集できるJSONがありませんでした。')
        return
      }

      setCourses(imported)
      setSelectedCourseId(imported[0]?.id ?? '')
      setMessage(`${imported.length}件のコースをZIPから読み込みました。`)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'ZIPファイルの読み込みに失敗しました。'
      setMessage(errorMessage)
    } finally {
      event.target.value = ''
    }
  }

  const moveCourseById = (courseId: string, delta: -1 | 1) => {
    const index = courses.findIndex((course) => course.id === courseId)
    if (index < 0) {
      return
    }
    const targetIndex = index + delta
    if (targetIndex < 0 || targetIndex >= courses.length) {
      return
    }

    const next = [...courses]
    const [item] = next.splice(index, 1)
    next.splice(targetIndex, 0, item)
    setCourses(next)
    setSelectedCourseId(item.id)
    setMessage(`順番を変更しました: ${item.title}`)
  }

  const updateCourseTitle = (courseId: string, nextTitle: string) => {
    const trimmedTitle = nextTitle.trim()
    setCourses((current) =>
      current.map((course) => {
        if (course.id !== courseId) {
          return course
        }

        const payload =
          typeof course.payload === 'object' && course.payload !== null
            ? {
                ...(course.payload as Record<string, unknown>),
                title: trimmedTitle || course.title,
              }
            : course.payload

        return {
          ...course,
          title: trimmedTitle || course.title,
          payload,
        }
      }),
    )
  }

  const moveCourseToTarget = (sourceId: string, targetId: string, placement: 'before' | 'after') => {
    if (sourceId === targetId) {
      return
    }

    const sourceIndex = courses.findIndex((course) => course.id === sourceId)
    const targetIndex = courses.findIndex((course) => course.id === targetId)
    if (sourceIndex < 0 || targetIndex < 0) {
      return
    }

    const next = [...courses]
    const [item] = next.splice(sourceIndex, 1)
    const adjustedTargetIndex =
      sourceIndex < targetIndex
        ? placement === 'before'
          ? targetIndex - 1
          : targetIndex
        : placement === 'before'
          ? targetIndex
          : targetIndex + 1
    next.splice(adjustedTargetIndex, 0, item)
    setCourses(next)
    setSelectedCourseId(item.id)
    setMessage(`順番を変更しました: ${item.title}`)
  }

  const handleDragOverCourse = (
    event: React.DragEvent<HTMLElement>,
    targetCourseId: string,
  ) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (draggingCourseId && draggingCourseId !== targetCourseId) {
      const bounds = event.currentTarget.getBoundingClientRect()
      const placement = event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after'
      setDropIndicator({
        courseId: targetCourseId,
        placement,
      })
    }
  }

  const handleDropCourse = (
    event: React.DragEvent<HTMLElement>,
    targetCourseId: string,
  ) => {
    event.preventDefault()
    const sourceId = event.dataTransfer.getData('text/plain') || draggingCourseId
    if (sourceId && dropIndicator) {
      moveCourseToTarget(sourceId, targetCourseId, dropIndicator.placement)
    }
    setDraggingCourseId(null)
    setDropIndicator(null)
  }

  const removeCourseById = (courseId: string) => {
    const index = courses.findIndex((course) => course.id === courseId)
    if (index < 0) {
      return
    }
    const next = courses.filter((course) => course.id !== courseId)
    setCourses(next)
    if (selectedCourseId === courseId) {
      setSelectedCourseId(next[0]?.id ?? '')
    }
    setMessage('選択コースを削除しました。')
  }

  const clearCourses = () => {
    setCourses([])
    setSelectedCourseId('')
    setMessage('コース一覧をクリアしました。')
  }

  const exportZip = async () => {
    if (courses.length === 0) {
      setMessage('エクスポートするコースがありません。')
      return
    }

    const encoder = new TextEncoder()
    const zipBytes = zip(
      courses.map((course, index) => ({
        name: `${String(index + 1).padStart(3, '0')}_${toSafeFileName(course.title, `course-${index + 1}`)}.json`,
        data: encoder.encode(JSON.stringify(course.payload, null, 2)),
      })),
    )

    const stable = new Uint8Array(zipBytes.byteLength)
    stable.set(zipBytes)
    const blob = new Blob([stable], { type: 'application/zip' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${toSafeFileName(zipFileName, `course-set-${new Date().toISOString().slice(0, 10)}`)}.zip`
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    URL.revokeObjectURL(url)

    setMessage(`${courses.length}件のコースをZIPで出力しました。`)
  }

  return (
    <section className="panel panel-course-builder">
      <div className="mode-layout">
        <div className="mode-main">
          <div className="play-column">
            <div className="course-builder-header">
              <p className="editor-banner">コース作成モード（JSON / ZIP → ZIP）</p>
              <div className="bottom-action-bar course-builder-action-bar">
                <button
                  type="button"
                  className="mode-button course-builder-action-button"
                  onClick={openJsonPicker}
                >
                  JSONを追加
                </button>
                <button
                  type="button"
                  className="mode-button course-builder-action-button"
                  onClick={openZipPicker}
                >
                  ZIPを読込
                </button>
                <button
                  type="button"
                  className="mode-button course-builder-action-button"
                  onClick={() => void exportZip()}
                >
                  ZIPを出力
                </button>
                <button
                  type="button"
                  className="mode-button course-builder-action-button"
                  onClick={clearCourses}
                >
                  一覧をクリア
                </button>
              </div>

              <p className="side-label">インポート済みファイル一覧</p>
            </div>
            <div className="course-builder-grid course-builder-main-grid">
              {courses.length === 0 ? (
                <div className="course-builder-card is-empty">
                  <p className="placeholder-title">ファイル未追加</p>
                  <p className="placeholder-copy">
                    「JSONを追加」または「ZIPを読込」からコースを読み込み、カード単位で順番を調整してください。
                  </p>
                </div>
              ) : (
                courses.map((course, index) => (
                  <article
                    key={course.id}
                    className={
                      [
                        'course-builder-card',
                        selectedCourseId === course.id ? 'is-selected' : '',
                        draggingCourseId === course.id ? 'is-dragging' : '',
                        dropIndicator?.courseId === course.id ? 'is-drop-target' : '',
                        dropIndicator?.courseId === course.id &&
                        dropIndicator.placement === 'before'
                          ? 'is-drop-before'
                          : '',
                        dropIndicator?.courseId === course.id &&
                        dropIndicator.placement === 'after'
                          ? 'is-drop-after'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')
                    }
                    draggable
                    onDragStart={(event) => {
                      setDraggingCourseId(course.id)
                      setDropIndicator(null)
                      event.dataTransfer.effectAllowed = 'move'
                      event.dataTransfer.setData('text/plain', course.id)
                    }}
                    onDragOver={(event) => handleDragOverCourse(event, course.id)}
                    onDrop={(event) => handleDropCourse(event, course.id)}
                    onDragEnd={() => {
                      setDraggingCourseId(null)
                      setDropIndicator(null)
                    }}
                  >
                    <button
                      type="button"
                      className="course-builder-select"
                      draggable={false}
                      onDragOver={(event) => handleDragOverCourse(event, course.id)}
                      onDrop={(event) => handleDropCourse(event, course.id)}
                      onClick={() => setSelectedCourseId(course.id)}
                    >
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
                    </button>
                    <div
                      className="editor-inline-actions course-builder-card-actions"
                      onDragOver={(event) => handleDragOverCourse(event, course.id)}
                      onDrop={(event) => handleDropCourse(event, course.id)}
                    >
                      <button
                        type="button"
                        className="mode-button course-builder-card-button"
                        draggable={false}
                        onClick={() => moveCourseById(course.id, -1)}
                        disabled={index === 0}
                      >
                        上へ
                      </button>
                      <button
                        type="button"
                        className="mode-button course-builder-card-button"
                        draggable={false}
                        onClick={() => moveCourseById(course.id, 1)}
                        disabled={index >= courses.length - 1}
                      >
                        下へ
                      </button>
                      <button
                        type="button"
                        className="mode-button course-builder-card-button"
                        draggable={false}
                        onClick={() => removeCourseById(course.id)}
                      >
                        削除
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
            <input
              ref={importJsonInputRef}
              type="file"
              accept="application/json,.json"
              multiple
              onChange={importJsonFiles}
              style={{ display: 'none' }}
            />
            <input
              ref={importZipInputRef}
              type="file"
              accept=".zip,application/zip"
              onChange={importZipFile}
              style={{ display: 'none' }}
            />
          </div>
        </div>

        <aside className={showSettings ? 'mode-sidebar is-open' : 'mode-sidebar'}>
          <div className="side-panel">
            <p className="side-label">Course Builder</p>
            {message ? <p className="side-count">{message}</p> : null}
            <label className="size-field size-field-wide">
              <span>ZIPファイル名</span>
              <input
                type="text"
                value={zipFileName}
                onChange={(event) => setZipFileName(event.target.value)}
              />
            </label>
            {selectedCourse ? (
              <>
                <div className="editor-divider" />
                <label className="size-field size-field-wide">
                  <span>コース名</span>
                  <input
                    type="text"
                    value={selectedCourse.title}
                    onChange={(event) => updateCourseTitle(selectedCourse.id, event.target.value)}
                  />
                </label>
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

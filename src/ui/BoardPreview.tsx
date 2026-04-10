export interface PreviewCell {
  x: number
  y: number
  key: string
  kind: 'floor' | 'void' | 'wall' | 'exit'
}

interface BoardPreviewProps {
  width: number
  height: number
  cells: PreviewCell[]
}

export function BoardPreview({ width, height, cells }: BoardPreviewProps) {
  return (
    <div className="board-preview">
      <div
        className="board"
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
              cell.kind === 'void' ? 'is-void' : '',
              cell.kind === 'wall' ? 'is-wall' : '',
              cell.kind === 'exit' ? 'is-exit' : '',
            ].join(' ')}
          >
            <span className="cell-label">
              {cell.x},{cell.y}
            </span>
          </div>
        ))}
      </div>

      <div className="legend">
        <span><i className="swatch floor"></i>通常</span>
        <span><i className="swatch wall"></i>壁</span>
        <span><i className="swatch exit"></i>出口</span>
        <span><i className="swatch void"></i>穴</span>
      </div>
    </div>
  )
}

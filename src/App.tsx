import './App.css'
import { boardHeight, boardWidth, previewCells } from './data/boardPreview'
import { BoardPreview } from './ui/BoardPreview'

function App() {
  return (
    <main className="app-shell">
      <section className="panel">
        <BoardPreview
          width={boardWidth}
          height={boardHeight}
          cells={previewCells}
        />
      </section>
    </main>
  )
}

export default App

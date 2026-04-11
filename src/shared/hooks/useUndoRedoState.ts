import { useState } from 'react'
import { getMoveCount } from '../history/getMoveCount'

interface UndoRedoState<T> {
  past: T[]
  present: T
  future: T[]
}

interface UndoRedoActions<T> {
  canUndo: boolean
  canRedo: boolean
  moveCount: number
  present: T
  push: (next: T) => void
  reset: (next: T) => void
  undo: () => void
  redo: () => void
}

export function useUndoRedoState<T>(
  initialPresent: T,
  maxHistory = 200,
): UndoRedoActions<T> {
  const [state, setState] = useState<UndoRedoState<T>>({
    past: [],
    present: initialPresent,
    future: [],
  })

  const push = (next: T) => {
    setState((current) => {
      if (Object.is(current.present, next)) {
        return current
      }

      return {
        past: [...current.past, current.present].slice(-maxHistory),
        present: next,
        future: [],
      }
    })
  }

  const reset = (next: T) => {
    setState({
      past: [],
      present: next,
      future: [],
    })
  }

  const undo = () => {
    setState((current) => {
      if (current.past.length === 0) {
        return current
      }

      const previous = current.past[current.past.length - 1]

      return {
        past: current.past.slice(0, -1),
        present: previous,
        future: [current.present, ...current.future].slice(0, maxHistory),
      }
    })
  }

  const redo = () => {
    setState((current) => {
      if (current.future.length === 0) {
        return current
      }

      const [next, ...restFuture] = current.future

      return {
        past: [...current.past, current.present].slice(-maxHistory),
        present: next,
        future: restFuture,
      }
    })
  }

  return {
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    moveCount: getMoveCount(state.past.length),
    present: state.present,
    push,
    reset,
    undo,
    redo,
  }
}

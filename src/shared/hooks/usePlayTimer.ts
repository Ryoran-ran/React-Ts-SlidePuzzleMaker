import { useEffect, useRef, useState } from 'react'

interface PlayTimer {
  elapsedSeconds: number
  isRunning: boolean
  reset: () => void
  start: () => void
  stop: () => void
}

export function usePlayTimer(): PlayTimer {
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const startedAtRef = useRef<number | null>(null)
  const carriedSecondsRef = useRef(0)

  useEffect(() => {
    if (!isRunning || startedAtRef.current === null) {
      return undefined
    }

    const intervalId = window.setInterval(() => {
      if (startedAtRef.current === null) {
        return
      }

      const nextElapsed =
        carriedSecondsRef.current +
        (Date.now() - startedAtRef.current) / 1000

      setElapsedSeconds(nextElapsed)
    }, 250)

    return () => window.clearInterval(intervalId)
  }, [isRunning])

  const start = () => {
    if (isRunning) {
      return
    }

    startedAtRef.current = Date.now()
    setIsRunning(true)
  }

  const stop = () => {
    if (!isRunning || startedAtRef.current === null) {
      return
    }

    carriedSecondsRef.current =
      carriedSecondsRef.current + (Date.now() - startedAtRef.current) / 1000
    setElapsedSeconds(carriedSecondsRef.current)
    startedAtRef.current = null
    setIsRunning(false)
  }

  const reset = () => {
    startedAtRef.current = null
    carriedSecondsRef.current = 0
    setElapsedSeconds(0)
    setIsRunning(false)
  }

  return {
    elapsedSeconds,
    isRunning,
    reset,
    start,
    stop,
  }
}

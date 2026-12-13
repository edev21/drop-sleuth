// A random stage: generated in a worker, then played on the normal play screen.
// App gives it a `key` per pack and seed, so every random stage starts fresh.

import { useEffect, useState } from 'react'
import { FallingBoard } from './Artwork.jsx'
import { goalName, sizeName } from './labels.js'
import PlayScreen from './PlayScreen.jsx'
import ScreenHeader from './ScreenHeader.jsx'

export default function RandomStage({ pack, seed, onBack, onAnother, onSolved }) {
  const [puzzle, setPuzzle] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    // Vite only bundles a worker that is written exactly like this.
    const worker = new Worker(new URL('./puzzle.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      setPuzzle(data)
      worker.terminate() // free its memory: big boards use a lot
    }
    worker.onerror = () => setFailed(true)
    worker.postMessage({ level: pack.id, seed })
    return () => worker.terminate() // left the screen: stop generating
  }, [pack.id, seed])

  if (puzzle) {
    return (
      <PlayScreen
        stage={puzzle}
        pack={pack}
        title="Random stage"
        nextLabel="Another random"
        onBack={onBack}
        onNext={onAnother}
        onFinish={onSolved}
      />
    )
  }

  return (
    <div className="making">
      <ScreenHeader
        band
        title="Random stage"
        subtitle={`${sizeName(pack)} · ${goalName(pack)}`}
        backLabel="stages"
        onBack={onBack}
      />
      {failed ? (
        <div className="making-text" role="alert">
          <h2>Could not make this stage</h2>
          <button type="button" className="random-button" onClick={onAnother}>
            Try another
          </button>
        </div>
      ) : (
        <>
          <div className="making-text" role="status">
            <h2>Making a random stage</h2>
            <p>Big boards can take a few seconds, sometimes longer.</p>
          </div>
          <FallingBoard rows={4} fallRow={5} />
        </>
      )}
    </div>
  )
}

import { useState } from 'react'
import DesignSwitcher from './DesignSwitcher'
import { loadDesign, saveDesign, type DesignId } from './designPreference'
import Design1 from './designs/design1/App'
import Design2 from './designs/design2/App'

export default function App() {
  const [design, setDesign] = useState<DesignId>(() => loadDesign())

  function select(id: DesignId) {
    setDesign(id)
    saveDesign(id)
  }

  return (
    <>
      <DesignSwitcher value={design} onChange={select} />
      {design === 'design1' ? <Design1 /> : <Design2 />}
    </>
  )
}

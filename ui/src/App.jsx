import { BrowserRouter, Routes, Route } from 'react-router-dom'
import NotifLookup from './components/NotifLookup'

function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/health" element={<div>OK</div>} />
        <Route path="/" element={<NotifLookup />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App

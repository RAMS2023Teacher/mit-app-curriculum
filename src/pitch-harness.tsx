import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/display.css'
import './styles/pitch.css'
import { FundingBoard } from './components/FundingBoard'
import { useCompanies } from './data/hooks'
function H() {
  const cos = useCompanies('demo-class')
  if (!cos) return null
  return <div className="page" style={{ maxWidth: 1100 }}><FundingBoard classId="demo-class" companies={cos} big /><div style={{ height: 30 }} /><FundingBoard classId="demo-class" companies={cos} /></div>
}
createRoot(document.getElementById('root')!).render(<H />)

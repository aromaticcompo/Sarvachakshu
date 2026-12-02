import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { loadData } from './data.js'
import { loadSession } from './session.js'
import './styles.css'

Promise.all([loadSession(), loadData()]).finally(() => createRoot(document.getElementById('root')).render(<App />))

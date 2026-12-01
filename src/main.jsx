import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { loadData } from './data.js'
import './styles.css'

loadData().finally(() => createRoot(document.getElementById('root')).render(<App />))

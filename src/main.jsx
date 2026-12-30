import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/bodoni-moda/standard.css'
import '@fontsource-variable/bodoni-moda/standard-italic.css'
import '@fontsource-variable/jost'
import './styles.css'
import App from './App'

createRoot(document.getElementById('root')).render(
  <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <App />
  </BrowserRouter>
)

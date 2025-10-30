import React from 'react'
import ReactDOM from 'react-dom/client'
// Importa o BrowserRouter para gerenciar as rotas
import { BrowserRouter } from 'react-router-dom';

// Importa o componente principal do App.jsx (que colaremos a seguir)
// Nota: Usamos RootApp como nome para evitar confusão
import RootApp from './App.jsx' 

// Importa o CSS do Tailwind
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <RootApp />
    </BrowserRouter>
  </React.StrictMode>,
)


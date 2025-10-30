import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Routes, Route, Link, useNavigate, NavLink, Navigate, useLocation } from 'react-router-dom';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ComposedChart, ScatterChart, Scatter, ReferenceLine, PieChart, Pie, Cell
} from 'recharts';
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, startOfToday, endOfToday, parseISO, subMonths, isValid } from 'date-fns';

// --- Importa o Firebase (Frontend) ---
import { initializeApp, getApp, getApps } from "firebase/app";
import { getDatabase, ref, onValue } from "firebase/database";

// --- NOVOS IMPORTS DO SHADCN/UI ---
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip as ShadTooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";


// --- Configuração do Firebase (Frontend) ---
const firebaseConfig = {
  apiKey: "AIzaSyCaKsp-lKFcIBMbZk0JxYNQFOStx0spj5o",
  authDomain: "hemoflow-90e08.firebaseapp.com",
  databaseURL: "https://hemoflow-90e08-default-rtdb.firebaseio.com",
  projectId: "hemoflow-90e08",
  storageBucket: "hemoflow-90e08.appspot.com",
  messagingSenderId: "79377663175",
  appId: "1:79377663175:web:18779c47d88b49f8c2aae2",
  measurementId: "G-1QCDS6TZZE"
};

// --- Inicialização Robusta do Firebase ---
let app; let database;
try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    if (!app) throw new Error("initializeApp falhou.");
    database = getDatabase(app);
    if (!database) throw new Error("getDatabase(app) falhou.");
    console.log("[Firebase Init] Inicialização BEM SUCEDIDA.");
} catch (error) {
    console.error(">>> ERRO FATAL NA INICIALIZAÇÃO DO FIREBASE <<<", error.message, error, firebaseConfig);
    app = null; database = null;
}
// -------------------------------------------

// --- Constantes de Cores ---
const COLORS = { incorRed: '#da251c', blue: '#4A90E2', green: '#00B894', yellow: '#FDCB6E', purple: '#6C5CE7', gray: '#7F8C8D', va: '#00B894', nva: '#D63031', };

// --- Funções de Cálculo ---
const median = arr => { if(!arr || arr.length === 0) return 0; const a=[...arr].sort((x,y)=>x-y); const n=a.length; const m=Math.floor(n/2); return n%2? a[m]: (a[m-1]+a[m])/2; };
const percentile = (arr,p)=>{ if(!arr || arr.length === 0) return 0; const a=[...arr].sort((x,y)=>x-y); const idx=(p/100)*(a.length-1); const lo=Math.floor(idx), hi=Math.ceil(idx); if(lo===hi) return a[lo]; return a[lo]+(a[hi]-a[lo])*(idx-lo); };
const calculateQuartiles = (arr) => { if (!arr || arr.length < 2) return { q1: median(arr), q3: median(arr), iqr: 0 }; const sortedArr = [...arr].sort((a, b) => a - b); const mid = Math.floor(sortedArr.length / 2); const q1 = median(sortedArr.slice(0, mid)); const q3 = median(sortedArr.slice(mid + (sortedArr.length % 2), sortedArr.length)); const iqr = q3 - q1; return { q1, q3, iqr }; };

// --- Hook de Autenticação ---
const useAuth = () => { const [isAuthenticated, setIsAuthenticated] = useState( () => localStorage.getItem('isGestorAutenticado') === 'true' ); const login = (password) => { if (password === 'incor-2025') { localStorage.setItem('isGestorAutenticado', 'true'); setIsAuthenticated(true); return true; } return false; }; const logout = () => { localStorage.removeItem('isGestorAutenticado'); setIsAuthenticated(false); }; return { isAuthenticated, login, logout }; };

// --- Rota Protegida ---
function ProtectedRoute({ children }) { const { isAuthenticated } = useAuth(); if (!isAuthenticated) { console.log("[ProtectedRoute] Não autenticado, redirecionando para /login"); return <Navigate to="/login" replace />; } return children; }

// --- TELA DE LOGIN (COM LOGS DE DEBUG) ---
// --- TELA DE LOGIN (CORRIGIDA COM TAG <form> PADRÃO) ---
function LoginScreen() {
  const [password, setPassword] = useState('');
  const [erro, setErro] = useState(null);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    console.log('[LoginScreen] Botão clicado! Senha digitada:', password);
    e.preventDefault(); // Impede o recarregamento padrão da página
    setErro(null);
    if (login(password)) {
      console.log('[LoginScreen] login() retornou true. Navegando para /');
      navigate('/'); // Navega para o dashboard
    } else {
      console.log('[LoginScreen] login() retornou false.');
      setErro('Senha de acesso incorreta.');
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-muted/40">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <img
            src="https://media.licdn.com/dms/image/C4E0BAQGv-1V8fSqb6A/company-logo_200_200/0/1630651817730/hospital_das_clnicas_da_faculdade_de_medicina_da_usp_logo?e=2147483647&v=beta&t=cWJtM4B-uA2mBmW-hLqABjA-tQW-b-m2B-k-Sg-Y-1I"
            alt="Logo Incor"
            onError={(e) => e.target.style.display='none'}
            className="w-24 h-24 mx-auto mb-4"
          />
          <CardTitle className="text-2xl">Painel de Gestão</CardTitle>
          <CardDescription>Hemo Tracker</CardDescription>
        </CardHeader>
        {/* Removido as="form" e onSubmit daqui */}
        <CardContent className="grid gap-4">
          {/* Adicionada a tag <form> aqui */}
          <form onSubmit={handleSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="password">Senha de Acesso</Label>
              <Input
                type="password"
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {erro && <p className="text-sm font-medium text-destructive">{erro}</p>}
            {/* O type="submit" continua importante */}
            <Button type="submit" className="w-full">Entrar</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

// --- Helper para Download CSV ---
const downloadCSV = (data, filename = 'export.csv') => { if (!data || data.length === 0) { alert("Não há dados para exportar com os filtros atuais."); return; } const headers = Object.keys(data[0]); const csvRows = [ headers.join(','), ...data.map(row => headers.map(fieldName => JSON.stringify(row[fieldName] ?? '', (key, value) => value ?? '')).join(',')) ]; const csvString = csvRows.join('\n'); const blob = new Blob(["\uFEFF"+csvString], { type: 'text/csv;charset=utf-8;' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.setAttribute('href', url); link.setAttribute('download', filename); document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url); };

// --- Ícones para Sidebar ---
const IconVisaoGeral = () => <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z"/></svg>;
const IconAnaliseSalas = () => <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2-2V7a2 2 0 012-2h2a2 2 0 002 2v2a2 2 0 002 2h6a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2-2V3a2 2 0 012-2h2a2 2 0 012 2v2"/></svg>;
const IconGargalos = () => <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" /></svg>;
const IconVariabilidade = () => <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 0 0 6 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0 1 18 16.5h-2.25m-7.5 0h7.5m-7.5 0-1 3m8.5-3 1 3m0 0 .5 1.5m-.5-1.5h-9.5m0 0-.5 1.5M9 11.25v1.5M12 9v3.75m3-6v6" /></svg>;
const IconLogout = () => <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9" /></svg>;
const IconDownload = () => <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>;


// --- O DASHBOARD DE GESTÃO (Layout Principal REFATORADO) ---
function DashboardLayout({ historicoCompleto, salasDisponiveis }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [filtroData, setFiltroData] = useState('month');
  const [filtroSala, setFiltroSala] = useState('all');
  const location = useLocation();

  const handleLogout = () => { logout(); navigate('/login'); };

  // --- Lógica de Filtragem ---
  const dadosFiltrados = useMemo(() => {
    if (!historicoCompleto || historicoCompleto.length === 0) return [];
    let filtrados = historicoCompleto; const agora = new Date(); let dataInicio = null, dataFim = null;
    if (filtroData === 'month') { dataInicio = startOfMonth(agora); dataFim = endOfMonth(agora); }
    else if (filtroData === 'week') { dataInicio = startOfWeek(agora, { weekStartsOn: 1 }); dataFim = endOfWeek(agora, { weekStartsOn: 1 }); }
    else if (filtroData === 'today') { dataInicio = startOfToday(); dataFim = endOfToday(); }
    if (dataInicio && dataFim) { const inicioMs = dataInicio.getTime(); const fimMs = dataFim.getTime(); filtrados = filtrados.filter(log => { const logFimMs = log.timestamp_fim * 1000; return logFimMs >= inicioMs && logFimMs <= fimMs; }); }
    if (filtroSala !== 'all') { filtrados = filtrados.filter(log => log.sala_id === filtroSala); }
    return filtrados;
  }, [historicoCompleto, filtroData, filtroSala]);

  const dadosAnterior = useMemo(() => {
    if (!historicoCompleto) return [];
    let filtrados = historicoCompleto; const agora = new Date(); let dataInicioAnterior = null, dataFimAnterior = null;
    if (filtroData === 'month') { const prev = subMonths(agora, 1); dataInicioAnterior = startOfMonth(prev); dataFimAnterior = endOfMonth(prev); }
    else if (filtroData === 'week') { const prev = new Date(agora.getTime() - 7 * 86400000); dataInicioAnterior = startOfWeek(prev, { weekStartsOn: 1 }); dataFimAnterior = endOfWeek(prev, { weekStartsOn: 1 }); }
    else if (filtroData === 'today') { const prev = new Date(agora.getTime() - 86400000); dataInicioAnterior = startOfToday(prev); dataFimAnterior = endOfToday(prev); }
    else { return []; }
    if (dataInicioAnterior && dataFimAnterior) { const inicioMs = dataInicioAnterior.getTime(); const fimMs = dataFimAnterior.getTime(); filtrados = filtrados.filter(log => { const logFimMs = log.timestamp_fim * 1000; return logFimMs >= inicioMs && logFimMs <= fimMs; }); } else { return []; }
    if (filtroSala !== 'all') { filtrados = filtrados.filter(log => log.sala_id === filtroSala); }
    return filtrados;
  }, [historicoCompleto, filtroData, filtroSala]);
  // --- Fim da Lógica de Filtragem ---

  const handleDownload = () => { const dataParaCSV = dadosFiltrados.map(log => ({ Data: new Date(log.timestamp_fim * 1000).toLocaleDateString('pt-BR'), Hora: new Date(log.timestamp_fim * 1000).toLocaleTimeString('pt-BR'), Sala: log.sala_id, Paciente: log.paciente_id, Etapa: log.status_finalizado, Duracao_Segundos: log.duracao_segundos, Inicio_Timestamp: log.timestamp_inicio, Fim_Timestamp: log.timestamp_fim })); downloadCSV(dataParaCSV, `hemo_historico_${filtroData}_${filtroSala}.csv`); };

  const getNavLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 transition-all ${
      isActive
        ? 'bg-primary text-primary-foreground' // Ativo
        : 'text-muted-foreground hover:text-primary' // Inativo
    }`;

  return (
    <div className="grid min-h-screen w-full md:grid-cols-[280px_1fr]">
      {/* --- SIDEBAR REFATORADA --- */}
      <aside className="hidden border-r bg-muted/40 md:block">
        <div className="flex h-full max-h-screen flex-col gap-2">
          <div className="flex h-14 items-center border-b px-6">
            <Link to="/" className="flex items-center gap-2 font-semibold">
              <img src="https://media.licdn.com/dms/image/C4E0BAQGv-1V8fSqb6A/company-logo_200_200/0/1630651817730/hospital_das_clnicas_da_faculdade_de_medicina_da_usp_logo?e=2147483647&v=beta&t=cWJtM4B-uA2mBmW-hLqABjA-tQW-b-m2B-k-Sg-Y-1I" alt="Logo Incor" className="h-8 w-8" onError={(e) => e.target.style.display='none'} />
              <span>Hemo Tracker Gestão</span>
            </Link>
          </div>
          <div className="flex-1 overflow-auto py-2">
            <nav className="grid items-start px-4 text-sm font-medium">
              <NavLink to="/" end className={getNavLinkClass}><IconVisaoGeral /> Visão Geral</NavLink>
              <NavLink to="/salas" className={getNavLinkClass}><IconAnaliseSalas /> Análise por Sala</NavLink>
              <NavLink to="/gargalos" className={getNavLinkClass}><IconGargalos /> Gargalos (Pareto)</NavLink>
              <NavLink to="/variabilidade" className={getNavLinkClass}><IconVariabilidade /> Variabilidade</NavLink>
            </nav>
          </div>
          {/* --- FILTROS REFATORADOS --- */}
          <div className="mt-auto p-4 grid gap-4">
            <h3 className="font-semibold text-lg px-2">Filtros</h3>
            <div className="grid gap-2">
              <Label htmlFor="filtroData">Período</Label>
              {/* NOVO: Componente Select do Shadcn */}
              <Select value={filtroData} onValueChange={setFiltroData}>
                <SelectTrigger><SelectValue placeholder="Selecione o período" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todo o Período</SelectItem>
                  <SelectItem value="month">Este Mês</SelectItem>
                  <SelectItem value="week">Esta Semana</SelectItem>
                  <SelectItem value="today">Hoje</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="filtroSala">Sala</Label>
              {/* NOVO: Componente Select do Shadcn */}
              <Select value={filtroSala} onValueChange={setFiltroSala}>
                <SelectTrigger><SelectValue placeholder="Selecione a sala" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as Salas</SelectItem>
                  {salasDisponiveis.map(salaId => (
                    <SelectItem key={salaId} value={salaId}>{salaId.replace('-', ' ')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button variant="secondary" onClick={handleDownload} className="gap-2">
              <IconDownload /> Download CSV
            </Button>
            <Button variant="ghost" onClick={handleLogout} className="justify-start gap-3 text-muted-foreground hover:text-destructive">
              <IconLogout /> Sair
            </Button>
          </div>
        </div>
      </aside>
      {/* --- CONTEÚDO PRINCIPAL --- */}
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-6 bg-muted/40">
        <Routes>
          <Route path="/" element={<VisaoGeral historicoFiltrado={dadosFiltrados} historicoAnterior={dadosAnterior} />} />
          <Route path="/salas" element={<AnaliseSalas historicoFiltrado={dadosFiltrados} />} />
          <Route path="/gargalos" element={<GargalosPareto historicoFiltrado={dadosFiltrados} />} />
          <Route path="/variabilidade" element={<VariabilidadeBoxPlot historicoFiltrado={dadosFiltrados} />} />
        </Routes>
      </main>
    </div>
  );
}

// --- Componente de KPI (REFATORADO COM SHADCN) ---
const KpiCard = ({ title, value, unit, previousValue, colorClass = 'neutro', deltaIcon = true }) => {
  const prevValNumber = (previousValue !== null && previousValue !== undefined) ? Number(previousValue) : null;
  const valNumber = (value !== null && value !== undefined) ? Number(value) : null;
  const delta = (prevValNumber !== null && prevValNumber !== 0 && valNumber !== null) ? ((valNumber - prevValNumber) / prevValNumber) * 100 : null;

  let deltaText = '--', deltaClass = 'text-muted-foreground', icon = null;

  if (delta !== null && prevValNumber !== null && prevValNumber !== 0) {
    const isPositive = delta > 0;
    deltaText = `${isPositive ? '+' : ''}${delta.toFixed(1)}%`;
    // Lógica do Tailwind: se o KPI for "perigo" (ex: tempo), um aumento é ruim (vermelho)
    // Se o KPI for "positivo" (ex: SLA), um aumento é bom (verde)
    const deltaEffect = (colorClass === 'perigo' && isPositive) || (colorClass !== 'perigo' && !isPositive)
      ? 'text-destructive' // negativo (ruim)
      : 'text-green-600'; // positivo (bom)

    deltaClass = deltaEffect;
    if (deltaIcon) {
      icon = deltaEffect === 'text-green-600' ? '▲' : '▼';
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold">
          {valNumber ?? '--'}
          {unit && <span className="text-xl font-normal text-muted-foreground ml-1">{unit}</span>}
        </div>
      </CardContent>
      <CardFooter>
        <p className={`text-sm font-medium ${deltaClass}`}>
          {icon} {deltaText}
          <span className="text-muted-foreground ml-1">vs período anterior</span>
        </p>
      </CardFooter>
    </Card>
  );
};

// --- Função IA (Chamada Replicate) (NENHUMA MUDANÇA) ---
const fetchAIBriefing = async (currentMetrics, previousMetrics) => {
  const replicateToken = import.meta.env.VITE_REPLICATE_API_TOKEN;
  if (!replicateToken) { console.error("VITE_REPLICATE_API_TOKEN não encontrado!"); return "Erro: Chave da API de IA não configurada."; }
  const cleanToken = replicateToken.replace(/^Bearer\s+/i, '');
  if (!currentMetrics || currentMetrics.totalProcedimentos === undefined || currentMetrics.totalProcedimentos === 0) { return "Não há dados suficientes neste período para gerar uma análise."; }
  let prompt = `Aja como um analista de processos hospitalares experiente em Lean Healthcare, focado na hemodinâmica do InCor. Analise os seguintes dados do período atual e compare com o período anterior, se disponível. Gere um briefing **MUITO CONCISO** (máximo 3 frases curtas) destacando os **pontos MAIS IMPORTANTES** (volume, tempo de giro, SLA) e a **principal oportunidade de melhoria** (maior tempo mediano por etapa). Seja direto e use linguagem clara para gestores. Use markdown para **negrito** onde for relevante. NÃO inclua saudações ou despedidas. \n\nDados Atuais:\n- Total de Procedimentos: ${currentMetrics.totalProcedimentos}\n- Tempo Mediano Total de Giro: ${currentMetrics.tempoMedianoTotal} min\n- Conformidade SLA (Meta < 90 min): ${currentMetrics.slaCompliance}%\n- Etapa Mais Longa (Mediana): ${currentMetrics.tempoMedianoEtapa[0]?.name || 'N/D'} (${currentMetrics.tempoMedianoEtapa[0]?.["Tempo Mediano (min)"] || 0} min)`;
  if (previousMetrics && previousMetrics.totalProcedimentos !== undefined && previousMetrics.totalProcedimentos > 0) { prompt += `\n\nDados Período Anterior:\n- Total de Procedimentos: ${previousMetrics.totalProcedimentos}\n- Tempo Mediano Total de Giro: ${previousMetrics.tempoMedianoTotal} min\n- Conformidade SLA: ${previousMetrics.slaCompliance}%`; } else { prompt += "\n\nNão há dados do período anterior para comparação."; }
  const model = "meta/meta-llama-3-8b-instruct"; const version = "81c166c8053641b31a3f01c2105c317585f6e80b8751f8a85f6c8d7e0f2b3b0d";
  try {
      const startResponse = await fetch("https://api.replicate.com/v1/predictions", { method: "POST", headers: { Authorization: `Token ${cleanToken}`, "Content-Type": "application/json", }, body: JSON.stringify({ version: version, input: { prompt: prompt, max_new_tokens: 150, temperature: 0.6, }, }), });
      if (!startResponse.ok) { const errorBody = await startResponse.json(); console.error("Erro ao iniciar predição no Replicate:", startResponse.status, errorBody); throw new Error(`Replicate API Error (${startResponse.status}): ${errorBody?.detail || 'Falha ao iniciar'}`); }
      let prediction = await startResponse.json(); const predictionId = prediction.id; const getUrl = prediction.urls?.get;
      if (!getUrl) { console.error("Resposta do Replicate sem URL de resultado:", prediction); throw new Error("Falha ao obter URL de resultado do Replicate."); }
      let finalResult, status; const maxAttempts = 15, delay = 2000;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
          await new Promise(resolve => setTimeout(resolve, delay));
          const getResponse = await fetch(getUrl, { headers: { Authorization: `Token ${cleanToken}` }, });
          if (!getResponse.ok) { console.warn(`Tentativa ${attempt + 1}: Erro ${getResponse.status} ao buscar resultado.`); continue; }
          finalResult = await getResponse.json(); status = finalResult.status; if (status === "succeeded" || status === "failed" || status === "canceled") break;
      }
      if (status === "succeeded") { const outputText = finalResult.output?.join("").trim() || "IA não retornou texto."; return outputText.replace(/\*/g, '**'); }
      else { console.error("Predição do Replicate falhou ou cancelou:", finalResult); throw new Error(`A geração do briefing falhou (status: ${status}).`); }
  } catch (error) { console.error("Erro na função fetchAIBriefing:", error); return `Erro ao gerar briefing (${error.message}).`; }
};
// --- Fim da função da IA ---

// --- PÁGINA: Visão Geral (REFATORADA COM SHADCN) ---
function VisaoGeral({ historicoFiltrado, historicoAnterior }) {
  const [calculating, setCalculating] = useState(true);
  const calcularMetricasInterno = useCallback((historico) => {
    const defaultMetrics = { totalProcedimentos: 0, tempoMedianoTotal: 0, p90Total: 0, slaCompliance: 0, tempoMedianoEtapa: [], temposEtapasBrutos: {}, vsmData: [{ name: 'VA', value: 0 }, { name: 'NVA', value: 0 }] };
    if (!historico || historico.length === 0) return defaultMetrics;
    try {
      const etapas = {}; const pacientesProcedimentosCompletos = {}; let totalVA_seg = 0; let totalNVA_seg = 0;
      historico.forEach(log => {
        const duracao = Number(log?.duracao_segundos); const tsInicio = Number(log?.timestamp_inicio); const tsFim = Number(log?.timestamp_fim); const etapa = log?.status_finalizado; const salaId = log?.sala_id; const pacienteId = log?.paciente_id;
        if (!etapa || !salaId || isNaN(duracao) || duracao < 0 || isNaN(tsInicio) || isNaN(tsFim)) return;
        const isLimpeza = etapa === 'Início da Limpeza' || etapa === 'Término da Limpeza'; const isLivre = etapa === 'livre';
        if (!isLimpeza && !isLivre) { const isVA = etapa === 'Início do Procedimento' || etapa === 'Término do Procedimento'; if (isVA) totalVA_seg += duracao; else totalNVA_seg += duracao; if (!etapas[etapa]) etapas[etapa] = { tempos: [] }; etapas[etapa].tempos.push(duracao); }
        if(pacienteId && !isLimpeza && !isLivre) { const procKey = `${pacienteId}-${salaId}`; if (!pacientesProcedimentosCompletos[procKey]) { pacientesProcedimentosCompletos[procKey] = { inicio: Infinity, fim: 0 }; } pacientesProcedimentosCompletos[procKey].inicio = Math.min(pacientesProcedimentosCompletos[procKey].inicio, tsInicio); if (etapa === 'Saída da Sala') { pacientesProcedimentosCompletos[procKey].fim = Math.max(pacientesProcedimentosCompletos[procKey].fim, tsFim); } }
      });
      const temposGiroCompletos = Object.values(pacientesProcedimentosCompletos).map(proc => (proc.fim > proc.inicio && proc.fim !== Infinity && proc.inicio !== Infinity) ? proc.fim - proc.inicio : 0).filter(duracao => duracao > 0);
      const temposEtapasBrutos = {}; Object.keys(etapas).forEach(etapaName => { temposEtapasBrutos[etapaName] = etapas[etapaName].tempos; });
      const tempoMedianoEtapa = Object.keys(etapas).map(nomeEtapa => ({ name: nomeEtapa, "Tempo Mediano (min)": parseFloat((median(etapas[nomeEtapa].tempos) / 60).toFixed(1)) || 0 })).sort((a, b) => b["Tempo Mediano (min)"] - a["Tempo Mediano (min)"]);
      const medianaGiroTotalSeg = median(temposGiroCompletos) || 0; const p90GiroTotalSeg = percentile(temposGiroCompletos, 90) || 0; const metaSLA_segundos = 90 * 60; const dentroDoSLA = temposGiroCompletos.filter(t => t <= metaSLA_segundos).length; const slaCompliance = temposGiroCompletos.length > 0 ? Math.round((dentroDoSLA / temposGiroCompletos.length) * 100) : 0;
      const vsmDataResult = [ { name: 'Valor Agregado (VA)', value: parseFloat((totalVA_seg / 60).toFixed(1)) }, { name: 'Não Agregado (NVA)', value: parseFloat((totalNVA_seg / 60).toFixed(1)) }, ];
      const result = { totalProcedimentos: Object.keys(pacientesProcedimentosCompletos).length, tempoMedianoTotal: parseFloat((medianaGiroTotalSeg / 60).toFixed(1)), p90Total: parseFloat((p90GiroTotalSeg / 60).toFixed(1)), slaCompliance, tempoMedianoEtapa, temposEtapasBrutos, vsmData: vsmDataResult };
      return result;
    } catch (error) { console.error("Erro CRÍTICO ao calcular métricas:", error); return defaultMetrics; }
  }, []);

  const metricas = useMemo(() => {
    setCalculating(false);
    return calcularMetricasInterno(historicoFiltrado);
  }, [historicoFiltrado, calcularMetricasInterno]);

  const metricasAnterior = useMemo(() => {
    return calcularMetricasInterno(historicoAnterior);
  }, [historicoAnterior, calcularMetricasInterno]);


  const [aiBriefingText, setAiBriefingText] = useState("Gerando análise...");
  const [loadingBriefing, setLoadingBriefing] = useState(true);

  useEffect(() => {
    if (!calculating && metricas && metricas.totalProcedimentos !== undefined) {
      if (metricas.totalProcedimentos > 0 || metricas.vsmData.some(d => d.value > 0)) {
        setLoadingBriefing(true);
        fetchAIBriefing(metricas, metricasAnterior)
          .then(briefing => setAiBriefingText(briefing))
          .catch(err => { console.error("Erro no fetchAIBriefing:", err); setAiBriefingText("Erro ao gerar análise da IA."); })
          .finally(() => setLoadingBriefing(false));
      } else {
        setAiBriefingText("Não há dados suficientes neste período para gerar uma análise.");
        setLoadingBriefing(false);
      }
    } else if (!calculating) {
        setAiBriefingText("Não há dados suficientes para gerar uma análise.");
        setLoadingBriefing(false);
    }
  }, [metricas, metricasAnterior, calculating]);

  if (calculating) {
      return ( <div className="text-center p-10"><p className="text-lg text-muted-foreground">Calculando métricas...</p></div> );
  }
  if (!historicoFiltrado || historicoFiltrado.length === 0 || !metricas) {
      return ( <div> <h1 className="text-3xl font-bold mb-4">Visão Geral</h1> <p className="text-lg text-muted-foreground mb-6">Nenhum dado encontrado para os filtros selecionados.</p> <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"> <KpiCard title="Total de Procedimentos" value={0} /> <KpiCard title="Tempo Mediano Total" value={0} unit="min" /> <KpiCard title="Percentil 90 (P90)" value={0} unit="min" /> <KpiCard title="Conformidade SLA" value={0} unit="%" /> </div> </div> );
  }

  return (
    <div className="grid gap-6">
      <h1 className="text-3xl font-bold">Visão Geral</h1>

      {/* NOVO: Card de Análise da IA */}
      <Card>
        <CardHeader>
          <CardTitle>Análise Rápida (IA: Llama 3)</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingBriefing ? ( <p className="text-muted-foreground">Gerando briefing...</p> ) : (
            <p className="text-base" style={{ whiteSpace: 'pre-wrap' }} dangerouslySetInnerHTML={{ __html: (aiBriefingText || '').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
          )}
        </CardContent>
      </Card>

      {/* NOVO: Grid de KPIs */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Total de Procedimentos" value={metricas.totalProcedimentos} previousValue={metricasAnterior?.totalProcedimentos} />
        <KpiCard title="Tempo Mediano Total" value={metricas.tempoMedianoTotal} unit="min" previousValue={metricasAnterior?.tempoMedianoTotal} colorClass="perigo" />
        <KpiCard title="Percentil 90 (P90)" value={metricas.p90Total} unit="min" previousValue={metricasAnterior?.p90Total} colorClass="perigo" />
        <KpiCard title="Conformidade SLA" value={metricas.slaCompliance} unit="%" previousValue={metricasAnterior?.slaCompliance} colorClass="positivo" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* NOVO: Gráfico VSM em um Card */}
        <Card>
          <CardHeader>
            <CardTitle>Mapa de Fluxo de Valor (VA vs NVA) - Tempo Total</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={350}>
              <PieChart>
                <Pie data={metricas.vsmData} cx="50%" cy="50%" innerRadius={80} outerRadius={120} fill="#8884d8" paddingAngle={3} dataKey="value" label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}>
                  {metricas.vsmData.map((entry, index) => ( <Cell key={`cell-${index}`} fill={index === 0 ? COLORS.va : COLORS.nva} /> ))}
                </Pie>
                <Tooltip formatter={(value) => `${value.toFixed(1)} min`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* NOVO: Gráfico de Etapas em um Card */}
        <Card>
          <CardHeader>
            <CardTitle>Tempo Mediano por Etapa (minutos)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={metricas.tempoMedianoEtapa} layout="vertical" margin={{ top: 5, right: 30, left: 100, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} /> <XAxis type="number" /> <YAxis dataKey="name" type="category" width={150} tick={{fontSize: 12}} /> <Tooltip formatter={(value) => `${value} min`} /> <Legend /> <Bar dataKey="Tempo Mediano (min)" fill={COLORS.incorRed} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


// --- PÁGINA: Análise por Sala (REFATORADA COM SHADCN) ---
function AnaliseSalas({ historicoFiltrado }) {
  const calcularMetricasPorSala = useCallback((historico) => { const defaultResult = []; if (!historico || historico.length === 0) return defaultResult; try { const salasData = {}; historico.forEach(log => { if (log.status_finalizado === 'Início da Limpeza' || log.status_finalizado === 'Término da Limpeza' || !log.sala_id) return; const salaId = log.sala_id; if (!salasData[salaId]) salasData[salaId] = { temposGiro: [], procedimentos: new Set() }; const duracao = Number(log.duracao_segundos); if (!isNaN(duracao) && duracao >= 0) salasData[salaId].temposGiro.push(duracao); if(log.paciente_id) salasData[salaId].procedimentos.add(`${log.paciente_id}-${log.sala_id}`); }); const resultado = Object.keys(salasData).map(salaId => ({ name: salaId.replace('-', ' '), "Tempo Mediano Giro (min)": parseFloat((median(salasData[salaId].temposGiro) / 60).toFixed(1)) || 0, "Total de Procedimentos": salasData[salaId].procedimentos.size })); return resultado.sort((a,b) => a.name.localeCompare(b.name)); } catch(error) { console.error("Erro em calcularMetricasPorSala:", error); return defaultResult; } }, []);

  const metricasSalas = useMemo(() => calcularMetricasPorSala(historicoFiltrado), [historicoFiltrado, calcularMetricasPorSala]);

  if (!historicoFiltrado || historicoFiltrado.length === 0 || !metricasSalas || metricasSalas.length === 0) {
    return (<div> <h1 className="text-3xl font-bold mb-4">Análise por Sala</h1> <p className="text-lg text-muted-foreground">Nenhum dado encontrado...</p> </div>);
  }

  return (
    <div className="grid gap-6">
      <h1 className="text-3xl font-bold">Análise por Sala</h1>
      <p className="text-muted-foreground">Comparativo de performance entre as salas de hemodinâmica.</p>

      {/* NOVO: Grid de KPIs para Salas */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {metricasSalas.map(sala => (
          <Card key={sala.name}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-medium">{sala.name}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">
                {sala["Tempo Mediano Giro (min)"]}
                <span className="text-xl font-normal text-muted-foreground ml-1">min</span>
              </div>
            </CardContent>
            <CardFooter>
              <p className="text-sm text-muted-foreground">Total: {sala["Total de Procedimentos"]} proc.</p>
            </CardFooter>
          </Card>
        ))}
      </div>

      {/* NOVO: Gráfico em Card */}
      <Card>
        <CardHeader>
          <CardTitle>Tempo Mediano por Sala (min)</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={metricasSalas} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip formatter={(value) => `${value} min`} />
              <Legend />
              <Bar dataKey="Tempo Mediano Giro (min)" fill={COLORS.blue} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

// --- PÁGINA: Gargalos (Gráfico de Pareto) (REFATORADA COM SHADCN) ---
function GargalosPareto({ historicoFiltrado }) {
  const calcularPareto = useCallback((historico) => { const defaultResult = []; if (!historico || historico.length === 0) return defaultResult; try { const etapaTempos = {}; historico.forEach(log => { if (['Início da Limpeza', 'Término da Limpeza', 'livre'].includes(log?.status_finalizado) || !log?.status_finalizado) return; const etapa = log.status_finalizado; if (!etapaTempos[etapa]) etapaTempos[etapa] = { totalDuracao: 0 }; const duracao = Number(log.duracao_segundos); if (!isNaN(duracao) && duracao >= 0) etapaTempos[etapa].totalDuracao += duracao; }); const data = Object.keys(etapaTempos).map(etapa => ({ name: etapa, "Tempo Total (min)": parseFloat((etapaTempos[etapa].totalDuracao / 60).toFixed(1)) })).filter(item => item["Tempo Total (min)"] > 0).sort((a, b) => b["Tempo Total (min)"] - a["Tempo Total (min)"]); let cumulativePercentage = 0; const totalOverallTime = data.reduce((sum, item) => sum + item["Tempo Total (min)"], 0); const result = data.map(item => { const percentage = totalOverallTime > 0 ? (item["Tempo Total (min)"] / totalOverallTime) * 100 : 0; cumulativePercentage += percentage; return { ...item, "Porcentagem Acumulada (%)": parseFloat(cumulativePercentage.toFixed(1)) }; }); return result; } catch(error) { console.error("Erro em calcularPareto:", error); return defaultResult; } }, []);

  const paretoData = useMemo(() => calcularPareto(historicoFiltrado), [historicoFiltrado, calcularPareto]);

  if (!historicoFiltrado || historicoFiltrado.length === 0 || !paretoData || paretoData.length === 0) {
    return (<div> <h1 className="text-3xl font-bold mb-4">Gargalos (Pareto)</h1> <p className="text-lg text-muted-foreground">Nenhum dado encontrado...</p> </div>);
  }

  return (
    <div className="grid gap-6">
      <h1 className="text-3xl font-bold">Gargalos (Pareto)</h1>
      <p className="text-muted-foreground">Identifique as etapas que mais consomem tempo no processo (Princípio 80/20).</p>

      {/* NOVO: Gráfico em Card */}
      <Card>
        <CardHeader>
          <CardTitle>Distribuição e Acumulado (Pareto)</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={450}>
            <ComposedChart data={paretoData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" angle={-45} textAnchor="end" interval={0} height={80} tick={{fontSize: 12}} />
              <YAxis yAxisId="left" orientation="left" stroke={COLORS.incorRed} label={{ value: 'Tempo Total (min)', angle: -90, position: 'insideLeft' }} />
              <YAxis yAxisId="right" orientation="right" stroke={COLORS.purple} label={{ value: 'Acumulado (%)', angle: 90, position: 'insideRight' }} domain={[0, 100]}/>
              <Tooltip formatter={(value, name) => name === 'Porcentagem Acumulada (%)' ? `${value.toFixed(1)}%` : `${value.toFixed(1)} min`} />
              <Legend />
              <Bar yAxisId="left" dataKey="Tempo Total (min)" fill={COLORS.incorRed} />
              <Line yAxisId="right" type="monotone" dataKey="Porcentagem Acumulada (%)" stroke={COLORS.purple} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              <ReferenceLine yAxisId="right" y={80} stroke={COLORS.yellow} strokeDasharray="3 3" label={{ value: '80%', position: 'right', fill: COLORS.yellow }} />
            </ComposedChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

// --- PÁGINA: Variabilidade (REFATORADA COM SHADCN) ---
function VariabilidadeBoxPlot({ historicoFiltrado }) {
  const prepareBoxPlotData = useCallback((historico) => { const defaultResult = []; if (!historico || historico.length === 0) return defaultResult; try { const etapaTempos = {}; historico.forEach(log => { if (['Início da Limpeza', 'Término da Limpeza', 'livre'].includes(log?.status_finalizado) || !log?.status_finalizado) return; const etapa = log.status_finalizado; if (!etapaTempos[etapa]) etapaTempos[etapa] = []; const duracao = Number(log.duracao_segundos); if (!isNaN(duracao) && duracao >= 0) etapaTempos[etapa].push(duracao); }); const data = Object.keys(etapaTempos).map(etapa => { const temposEmMinutos = etapaTempos[etapa].map(t => parseFloat((t / 60).toFixed(1))); const { q1, q3, iqr } = calculateQuartiles(temposEmMinutos); const medianValue = median(temposEmMinutos); const minVal = Math.max(0, q1 - 1.5 * iqr); const maxVal = q3 + 1.5 * iqr; return { name: etapa, min: parseFloat(minVal.toFixed(1)), q1: parseFloat(q1.toFixed(1)), mediana: parseFloat(medianValue.toFixed(1)), q3: parseFloat(q3.toFixed(1)), max: parseFloat(maxVal.toFixed(1)) }; }); return data.sort((a,b) => a.name.localeCompare(b.name)); } catch(error) { console.error("Erro em prepareBoxPlotData:", error); return defaultResult; } }, []);

  const boxPlotData = useMemo(() => prepareBoxPlotData(historicoFiltrado), [historicoFiltrado, prepareBoxPlotData]);

  if (!historicoFiltrado || historicoFiltrado.length === 0 || !boxPlotData || boxPlotData.length === 0) {
    return (<div> <h1 className="text-3xl font-bold mb-4">Análise de Variabilidade</h1> <p className="text-lg text-muted-foreground">Nenhum dado encontrado...</p> </div>);
  }

  return (
    <div className="grid gap-6">
      <h1 className="text-3xl font-bold">Análise de Variabilidade</h1>
      <p className="text-muted-foreground">Entenda a distribuição e a previsibilidade dos tempos de cada etapa.</p>

      {/* NOVO: Gráfico em Card */}
      <Card>
        <CardHeader>
          <CardTitle>Distribuição por Etapa (minutos)</CardTitle>
          <CardDescription>*Nota: Gráfico de barras simplificado mostrando Mediana, Q1 e Q3. A Etapa 2 substituirá por um BoxPlot real.</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={450}>
            <BarChart data={boxPlotData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" angle={-45} textAnchor="end" interval={0} height={80} tick={{fontSize: 12}} />
              <YAxis label={{ value: 'Tempo (min)', angle: -90, position: 'insideLeft' }}/>
              <Tooltip formatter={(value) => `${value} min`} />
              <Legend />
              <Bar dataKey="mediana" fill={COLORS.purple} name="Mediana" />
              <Bar dataKey="q1" fill={COLORS.blue} name="Quartil 1 (Q1)" />
              <Bar dataKey="q3" fill={COLORS.blue} name="Quartil 3 (Q3)" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

// --- Componente Raiz (REFATORADO COM SHADCN) ---
function RootApp() {
  const [historicoCompleto, setHistoricoCompleto] = useState([]);
  const [salasDisponiveis, setSalasDisponiveis] = useState([]);
  const [carregandoInicial, setCarregandoInicial] = useState(true);
  const [erroInicial, setErroInicial] = useState(null);

  useEffect(() => {
    if (!database) { console.error("RootApp useEffect: Instância do Firebase Database NULA!"); setErroInicial("Falha crítica ao inicializar conexão."); setCarregandoInicial(false); return; }
    const historicoRef = ref(database, 'historico_procedimentos');
    const unsubscribe = onValue(historicoRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const logs = Object.values(data);
        const logsValidos = logs.filter(log => log && typeof log.timestamp_inicio === 'number' && typeof log.timestamp_fim === 'number' && typeof log.duracao_segundos === 'number' && log.duracao_segundos >= 0 && log.sala_id && log.status_finalizado);
        console.log("RootApp: Logs validados:", logsValidos.length);
        setHistoricoCompleto(logsValidos);
        const salas = [...new Set(logsValidos.map(log => log.sala_id))].sort();
        setSalasDisponiveis(salas);
        if(erroInicial === "Não foi possível carregar os dados do histórico.") setErroInicial(null);
      } else {
        console.log("RootApp: Nenhum dado no histórico, limpando estados.");
        setHistoricoCompleto([]); setSalasDisponiveis([]);
      }
      setCarregandoInicial(false);
    }, (error) => {
        console.error("RootApp: Erro no listener onValue:", error);
        setErroInicial("Não foi possível carregar os dados do histórico.");
        setCarregandoInicial(false);
    });
    return () => { unsubscribe(); }
  }, []);

  // NOVO: Telas de Loading e Erro com Tailwind
  if (carregandoInicial) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <p className="text-xl text-muted-foreground">Carregando dados iniciais...</p>
      </div>
    );
  }
  if (erroInicial || !database) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="p-6 bg-destructive/10 border border-destructive rounded-lg">
          <p className="text-xl text-destructive font-semibold">{erroInicial || "Erro Crítico: Falha ao conectar ao Firebase Database."}</p>
        </div>
      </div>
    );
  }

  return (
    // NOVO: TooltipProvider é necessário para os tooltips do shadcn
    <TooltipProvider>
      <Routes>
        <Route path="/login" element={<LoginScreen />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <DashboardLayout
                historicoCompleto={historicoCompleto}
                salasDisponiveis={salasDisponiveis}
              />
            </ProtectedRoute>
          }
        />
      </Routes>
    </TooltipProvider>
  );
} // Fim da função RootApp
// A linha 'E' foi removida daqui

export default RootApp;
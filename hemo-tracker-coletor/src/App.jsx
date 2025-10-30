import { useState, useEffect, useRef } from 'react';

// --- Importa Firebase ---
import { initializeApp } from "firebase/app";
import { getDatabase, ref, onValue, update, serverTimestamp } from "firebase/database";
// --------------------

// --- Configuração do Firebase --- (Usando as credenciais que você forneceu)
const firebaseConfig = {
  apiKey: "AIzaSyCaKsp-lKFcIBMbZk0JxYNQFOStx0spj5o",
  authDomain: "hemoflow-90e08.firebaseapp.com",
  databaseURL: "https://hemoflow-90e08-default-rtdb.firebaseio.com",
  projectId: "hemoflow-90e08",
  storageBucket: "hemoflow-90e08.firebasestorage.app",
  messagingSenderId: "79377663175",
  appId: "1:79377663175:web:18779c47d88b49f8c2aae2",
  measurementId: "G-1QCDS6TZZE"
};

// --- Inicializa Firebase ---
let app;
let database;
try {
  app = initializeApp(firebaseConfig);
  database = getDatabase(app);
  console.log("Firebase RTDB inicializado com sucesso para Coletor.");
} catch (error) {
  console.error("ERRO CRÍTICO ao inicializar Firebase para Coletor:", error);
  // Você pode querer mostrar uma mensagem de erro na UI se a inicialização falhar
}
// ------------------------

// --- Componentes Helper (Spinner, Error) ---
function Spinner() { return <div className="loading-spinner"></div>; }
function ErrorMessage({ mensagem }) { return <div className="error-message">{mensagem}</div>; }

// --- ETAPA 1: Identificar Paciente ---
function EtapaIdentificar({ onRegistroIniciado }) {
  const [pacienteId, setPacienteId] = useState('');
  const handleSubmit = (e) => { e.preventDefault(); if (pacienteId.trim()) { onRegistroIniciado(pacienteId.trim()); } };

  return (
    <>
      <h1>HemoFlow Coletor</h1>
      <p>Registro de Tempos de Procedimento</p>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="pacienteId">ID do Paciente (Scan/Digite)</label>
          <input
            type="text" id="pacienteId" value={pacienteId}
            onChange={(e) => setPacienteId(e.target.value)}
            autoFocus placeholder='Ex: 123456-7'
            className="input-text" // Adicionado para estilização
          />
        </div>
        <button type="submit" className="btn btn-primario" disabled={!pacienteId.trim()}>
          Iniciar Registro
        </button>
      </form>
    </>
  );
}

// --- ETAPA 2: Selecionar Sala Livre (Usando Firebase RTDB) ---
function EtapaSelecionarSala({ onSalaSelecionada, onVoltar }) {
  const [salas, setSalas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    if (!database) { // Verifica se o Firebase inicializou
        setErro("Erro na conexão com o banco de dados.");
        setCarregando(false);
        return;
    }
    setCarregando(true);
    const salasRef = ref(database, 'salas/');
    console.log("Coletor: Iniciando escuta em /salas/");

    const unsubscribe = onValue(salasRef, (snapshot) => {
      console.log("Coletor: Dados recebidos de /salas/");
      const data = snapshot.val();
      if (data) {
        const salasArray = Object.keys(data).map(key => ({
          id: key,
          ...data[key]
        })).sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
        setSalas(salasArray);
        setErro(null);
      } else {
        setSalas([]);
        console.log("Coletor: Nenhum dado em /salas/");
      }
      setCarregando(false);
    }, (error) => {
      console.error("Coletor: Erro ao escutar Firebase RTDB (/salas/):", error);
      setErro("Não foi possível conectar ao banco de dados em tempo real.");
      setCarregando(false);
    });

    return () => {
      console.log("Coletor: Removendo escuta de /salas/");
      unsubscribe();
    };
  }, []); // Dependência vazia, roda na montagem/desmontagem

  const salasLivres = salas.filter(sala => sala.status === 'livre');

  return (
    <>
      <h2>Selecione a Sala Livre</h2>
      {carregando && <Spinner />}
      {erro && <ErrorMessage mensagem={erro} />}
      {!carregando && !erro && salasLivres.length === 0 && (<ErrorMessage mensagem="Nenhuma sala livre encontrada no momento." />)}
      {!carregando && !erro && (
        <div className="salas-list">
          {salasLivres.map((sala) => (
            <button key={sala.id} className="btn btn-sala" onClick={() => onSalaSelecionada(sala)}>
              {sala.nome || `Sala ${sala.id}`} {/* Fallback para nome */}
            </button>
          ))}
        </div>
      )}
      <button className="btn btn-voltar" onClick={onVoltar}>
        Voltar (Digitar ID)
      </button>
    </>
  );
}

// --- ETAPA 3: Controlar Sala (Usando Firebase RTDB) ---
function EtapaControlarSala({ salaInicial, pacienteId, onVoltar, onFinalizado }) {
    const [sala, setSala] = useState(salaInicial);
    const [carregandoAcao, setCarregandoAcao] = useState(false);
    const [erroAcao, setErroAcao] = useState(null);

    // Escuta mudanças APENAS nesta sala
    useEffect(() => {
        if (!database) { // Verifica Firebase
            setErroAcao("Erro na conexão com o banco de dados.");
            return;
        }
        const salaRef = ref(database, `salas/${salaInicial.id}`);
        console.log(`Coletor: Iniciando escuta em /salas/${salaInicial.id}`);

        const unsubscribe = onValue(salaRef, (snapshot) => {
            const data = snapshot.val();
            if(data) {
                console.log(`Coletor: Dados recebidos para sala ${salaInicial.id}:`, data);
                setSala(prevSala => ({ ...prevSala, id: salaInicial.id, ...data })); // Atualiza estado local
                setErroAcao(null); // Limpa erro se receber dados
            } else {
                 console.warn(`Coletor: Sala ${salaInicial.id} não encontrada no Firebase RTDB durante escuta.`);
                 setErroAcao(`Sala ${salaInicial.id} não encontrada.`);
                 // Considerar voltar para seleção: onVoltar();
            }
        }, (error) => {
             console.error(`Coletor: Erro ao escutar sala ${salaInicial.id} no Firebase:`, error);
             setErroAcao("Erro ao sincronizar status da sala.");
        });
        return () => {
            console.log(`Coletor: Removendo escuta de /salas/${salaInicial.id}`);
            unsubscribe();
        };
    }, [salaInicial.id]); // Dependência apenas no ID da sala inicial

    // --- Fluxos de Botões ---
    const fluxoNormal = [
        'Chegada na Hemodinâmica', 'Entrada na Sala', 'Início do Procedimento',
        'Término do Procedimento', 'Saída da Sala', 'Início da Limpeza', 'Término da Limpeza'
    ];
    const fluxoAnestesia = [
        'Entrada na Sala', 'Início do Procedimento', 'Início da Anestesia',
        'Término do Procedimento', 'Acordar da Anestesia', 'Saída da Sala',
        'Início da Limpeza', 'Término da Limpeza'
    ];
    // Usa nome E ID para segurança, caso ID não seja 'sala-3' mas nome seja 'Sala 3'
    const fluxo = (sala.id === 'sala-3' || sala.nome === 'Sala 3') ? fluxoAnestesia : fluxoNormal;
    const statusAtual = sala.status;
    let proximaEtapa = null;

    if (!statusAtual) {
         // Se o status ainda não carregou, não mostra botões
         proximaEtapa = null;
    } else if (statusAtual === 'livre' || statusAtual === 'Aguardando novo paciente') {
        proximaEtapa = fluxo[0];
    } else {
        const indexAtual = fluxo.indexOf(statusAtual);
        if (indexAtual > -1 && indexAtual < fluxo.length - 1) {
            proximaEtapa = fluxo[indexAtual + 1];
        } else if (indexAtual === fluxo.length - 1 && statusAtual !== 'Término da Limpeza') {
            // Se já está no último passo definido E não é "Término da Limpeza",
            // a próxima ação só pode ser "Término da Limpeza"
             proximaEtapa = 'Término da Limpeza';
        }
        // Garante que após "Início da Limpeza", o próximo é sempre "Término da Limpeza"
        if (statusAtual === 'Início da Limpeza') {
             proximaEtapa = 'Término da Limpeza';
        }
    }


    // --- Função de Ação (Escreve no Firebase RTDB) ---
    const handleAcao = async (statusAlvo) => {
        if (!database) {
            setErroAcao("Erro na conexão com o banco de dados.");
            return;
        }
        setCarregandoAcao(true);
        setErroAcao(null);

        const salaRef = ref(database, `salas/${sala.id}`);
        const dadosUpdateFirebase = {};

        const statusFinalFirebase = (statusAlvo === 'Término da Limpeza') ? 'livre' : statusAlvo;
        dadosUpdateFirebase['status'] = statusFinalFirebase;

        if (statusFinalFirebase === 'livre') {
            dadosUpdateFirebase['paciente_id'] = null;
            dadosUpdateFirebase['status_inicio_em'] = null; // Firebase aceita null para remover
        } else {
             // Define paciente_id apenas se não estiver já definido ou se for a primeira etapa pós-livre
             if(!sala.paciente_id || statusAtual === 'livre' || statusAtual === 'Aguardando novo paciente'){
                 dadosUpdateFirebase['paciente_id'] = pacienteId;
             }
             dadosUpdateFirebase['status_inicio_em'] = serverTimestamp(); // Usa timestamp do servidor
        }
        // Adiciona timestamp da última atualização para referência
        dadosUpdateFirebase['ultima_atualizacao'] = serverTimestamp();

        console.log(`Coletor: Atualizando Firebase para sala ${sala.id}:`, dadosUpdateFirebase);

        try {
            await update(salaRef, dadosUpdateFirebase);
            console.log(`Coletor: Firebase atualizado para sala ${sala.id}.`);
            // Estado local será atualizado pelo listener onValue

            if (statusFinalFirebase === 'livre') {
                onFinalizado(); // Volta para a tela inicial
            }
        } catch (err) {
            console.error("Coletor: Erro ao atualizar Firebase RTDB:", err);
            setErroAcao("Falha ao atualizar status. Verifique a conexão.");
        } finally {
            setCarregandoAcao(false);
        }
    };

    return (
        <>
            <h2>{sala.nome || `Sala ${sala.id}`}</h2>
            {carregandoAcao && <Spinner />}
            {erroAcao && <ErrorMessage mensagem={erroAcao} />}
            <p>
                Paciente: <strong>{pacienteId || 'N/A'}</strong> <br />
                Status Atual: <strong>{sala.status || 'Carregando...'}</strong>
            </p>
            <div className="botoes-acao-lista">
                {proximaEtapa ? (
                    <button
                        className={`btn ${proximaEtapa === 'Término da Limpeza' ? 'btn-finalizar' : 'btn-acao'}`}
                        onClick={() => handleAcao(proximaEtapa)}
                        disabled={carregandoAcao}
                    >
                        {proximaEtapa}
                    </button>
                ) : (
                    // Mostra mensagem apenas se o status já carregou e não é livre
                    statusAtual && statusAtual !== 'livre' && <p>Procedimento finalizado para esta sala.</p>
                )}
            </div>
            <button className="btn btn-voltar" onClick={onVoltar} disabled={carregandoAcao}>
                Voltar (Trocar Sala)
            </button>
        </>
    );
}

// --- COMPONENTE PRINCIPAL App (Controlador de Etapas) ---
function App() {
    const [etapa, setEtapa] = useState('IDENTIFICAR');
    const [pacienteId, setPacienteId] = useState(null);
    const [salaSelecionada, setSalaSelecionada] = useState(null);

    // Funções de navegação (sem alterações)
    const handleRegistroIniciado = (id) => { setPacienteId(id); setEtapa('SELECIONAR_SALA'); };
    const handleSalaSelecionada = (sala) => { setSalaSelecionada(sala); setEtapa('CONTROLAR_SALA'); };
    const handleVoltarParaSelecao = () => { setSalaSelecionada(null); setEtapa('SELECIONAR_SALA'); };
    const handleVoltarParaIdentificar = () => { setPacienteId(null); setEtapa('IDENTIFICAR'); };
    const handleCicloFinalizado = () => { setPacienteId(null); setSalaSelecionada(null); setEtapa('IDENTIFICAR'); };

    // Renderiza a etapa correta
    const renderizarEtapa = () => {
        // Verifica se o Firebase inicializou antes de renderizar etapas que o usam
        if (!database && (etapa === 'SELECIONAR_SALA' || etapa === 'CONTROLAR_SALA')) {
            return <ErrorMessage mensagem="Erro fatal: Não foi possível conectar ao banco de dados Firebase." />;
        }

        switch (etapa) {
            case 'IDENTIFICAR': return <EtapaIdentificar onRegistroIniciado={handleRegistroIniciado} />;
            case 'SELECIONAR_SALA': return (<EtapaSelecionarSala onSalaSelecionada={handleSalaSelecionada} onVoltar={handleVoltarParaIdentificar} />);
            case 'CONTROLAR_SALA':
                 if (!salaSelecionada) { // Segurança extra
                    console.warn("Tentou renderizar CONTROLAR_SALA sem sala selecionada. Voltando...");
                    setEtapa('SELECIONAR_SALA'); return null;
                 }
                 return (<EtapaControlarSala salaInicial={salaSelecionada} pacienteId={pacienteId} onVoltar={handleVoltarParaSelecao} onFinalizado={handleCicloFinalizado}/>);
            default: return <EtapaIdentificar onRegistroIniciado={handleRegistroIniciado} />;
        }
    };

    return (<div className="coletor-container">{renderizarEtapa()}</div>);
}

export default App;

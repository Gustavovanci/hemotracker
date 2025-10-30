/**
 * Import function triggers from their respective submodules:
 *
 * const {onCall} = require("firebase-functions/v2/https");
 * const {onDocumentWritten} = require("firebase-functions/v2/firestore");
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

const functions = require("firebase-functions");
const admin = require("firebase-admin");
const fetch = require("node-fetch"); // Para fazer chamadas HTTP

// Inicializa o Firebase Admin (necessário para acessar config)
// Não precisa de credenciais aqui, ele pega automaticamente no ambiente do Functions
try {
  admin.initializeApp();
} catch (e) {
  console.warn("Firebase Admin já inicializado.");
}


// --- Função HTTPS 'generateBriefing' ---
// Será acionada por uma requisição POST do nosso frontend React.
// Usa V1 para não forçar billing (HTTPS V1 não exige billing para chamadas externas básicas)
exports.generateBriefing = functions.region('southamerica-east1') // Especifique uma região perto de você
    .https.onRequest(async (req, res) => {
        // 1. Configurar CORS para permitir requisições do seu frontend
        // Substitua 'http://localhost:5175' pela URL real do seu dashboard de gestão se for diferente
        const allowedOrigins = ['http://localhost:5175', 'SUA_URL_DE_PRODUCAO_AQUI']; // Adicione a URL de produção
        const origin = req.headers.origin;
        if (allowedOrigins.includes(origin)) {
            res.set('Access-Control-Allow-Origin', origin);
        }
        res.set('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
        res.set('Access-Control-Allow-Headers', 'Content-Type');
        res.set('Access-Control-Max-Age', '3600');

        // Handle OPTIONS preflight request (necessário para CORS com POST)
        if (req.method === 'OPTIONS') {
            res.status(204).send('');
            return;
        }

        // Garante que é um POST request
        if (req.method !== 'POST') {
            res.status(405).send('Method Not Allowed');
            return;
        }

        // 2. Extrair dados do corpo da requisição
        const { currentMetrics, previousMetrics } = req.body;

        // Validação básica
        if (!currentMetrics || currentMetrics.totalProcedimentos === undefined) {
             console.error("Dados inválidos recebidos:", req.body);
             res.status(400).json({ error: "Dados de métricas inválidos ou ausentes." });
             return;
        }

        // 3. Construir o Prompt para Llama 3
        let prompt = `Aja como um analista de processos hospitalares experiente em Lean Healthcare, focado na hemodinâmica do InCor. 
Analise os seguintes dados do período atual e compare com o período anterior, se disponível. 
Gere um briefing **MUITO CONCISO** (máximo 3-4 frases curtas) destacando os **pontos MAIS IMPORTANTES** (volume, tempo de giro, SLA) e a **principal oportunidade de melhoria** (maior tempo mediano por etapa).
Seja direto e use linguagem clara para gestores. Use markdown para **negrito** onde for relevante. NÃO inclua saudações ou despedidas.

Dados Atuais:
- Total de Procedimentos: ${currentMetrics.totalProcedimentos}
- Tempo Mediano Total de Giro: ${currentMetrics.tempoMedianoTotal} min
- Conformidade SLA (Meta < 90 min): ${currentMetrics.slaCompliance}%
- Etapa Mais Longa (Mediana): ${currentMetrics.tempoMedianoEtapa[0]?.name || 'N/D'} (${currentMetrics.tempoMedianoEtapa[0]?.["Tempo Mediano (min)"] || 0} min)
`;

        if (previousMetrics && previousMetrics.totalProcedimentos !== undefined && previousMetrics.totalProcedimentos > 0) {
            prompt += `
Dados Período Anterior:
- Total de Procedimentos: ${previousMetrics.totalProcedimentos}
- Tempo Mediano Total de Giro: ${previousMetrics.tempoMedianoTotal} min
- Conformidade SLA: ${previousMetrics.slaCompliance}%
`;
        } else {
            prompt += "\nNão há dados do período anterior para comparação.";
        }

        console.log("--- PROMPT PARA LLAMA 3 ---");
        console.log(prompt);
        console.log("--------------------------");

        // 4. Chamar a API do Replicate (com segurança)
        try {
            // Pega o token seguro da configuração do Firebase Functions
            const replicateToken = functions.config().replicate?.token;
            if (!replicateToken) {
                console.error("Token do Replicate não configurado nas Firebase Functions!");
                throw new Error("Configuração de API ausente no servidor.");
            }

            // Modelo Llama 3 8B Instruct no Replicate
            const model = "meta/meta-llama-3-8b-instruct"; 
            const version = "81c166c8053641b31a3f01c2105c317585f6e80b8751f8a85f6c8d7e0f2b3b0d"; // Versão específica pode mudar, verifique no Replicate

            console.log(`Chamando Replicate API para modelo ${model} versão ${version}...`);

            // Inicia a predição no Replicate
            const startResponse = await fetch("https://api.replicate.com/v1/predictions", {
                method: "POST",
                headers: {
                    Authorization: `Token ${replicateToken}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    version: version,
                    input: { 
                        prompt: prompt,
                        // Parâmetros opcionais do Llama 3
                        max_new_tokens: 150, // Limita o tamanho da resposta
                        temperature: 0.6, 
                        // top_p: 0.9, 
                     },
                }),
            });

            if (!startResponse.ok) {
                 const errorBody = await startResponse.json();
                 console.error("Erro ao iniciar predição no Replicate:", startResponse.status, errorBody);
                 throw new Error(`Replicate API Error (${startResponse.status}): ${errorBody?.detail || 'Falha ao iniciar'}`);
            }

            const prediction = await startResponse.json();
            const predictionId = prediction.id;
            const getUrl = prediction.urls?.get;

            if (!getUrl) {
                 console.error("Resposta do Replicate não contém URL para buscar resultado:", prediction);
                 throw new Error("Falha ao obter URL de resultado do Replicate.");
            }
            
            console.log(`Predição iniciada com ID: ${predictionId}. Aguardando resultado...`);

            // 5. Polling para buscar o resultado (Replicate é assíncrono)
            let finalResult;
            let status;
            const maxAttempts = 15; // Tenta por ~30 segundos
            const delay = 2000; // Espera 2 segundos entre tentativas

            for (let attempt = 0; attempt < maxAttempts; attempt++) {
                await new Promise(resolve => setTimeout(resolve, delay)); // Espera

                const getResponse = await fetch(getUrl, {
                    headers: { Authorization: `Token ${replicateToken}` },
                });

                if (!getResponse.ok) {
                     // Se o Replicate retornar erro aqui, loga mas continua tentando
                     console.warn(`Tentativa ${attempt + 1}: Erro ${getResponse.status} ao buscar resultado.`);
                     continue; // Tenta novamente
                }
                
                finalResult = await getResponse.json();
                status = finalResult.status;

                console.log(`Tentativa ${attempt + 1}: Status = ${status}`);

                if (status === "succeeded" || status === "failed" || status === "canceled") {
                    break; // Sai do loop se terminou (com sucesso ou falha)
                }
            }

            // 6. Processar o resultado final
            if (status === "succeeded") {
                // O resultado do Llama 3 geralmente é uma lista de strings
                const outputText = finalResult.output?.join("").trim() || "IA não retornou texto."; 
                console.log("Briefing recebido do Replicate:", outputText);
                res.status(200).json({ briefing: outputText.replace(/\*/g, '**') }); // Envia de volta para o frontend
            } else {
                 console.error("Predição do Replicate falhou ou cancelou:", finalResult);
                 throw new Error(`A geração do briefing falhou (status: ${status}).`);
            }

        } catch (error) {
            console.error("Erro na Cloud Function generateBriefing:", error);
            res.status(500).json({ error: error.message || "Erro interno ao gerar briefing." });
        }
    });

// --- Adicione outras Cloud Functions aqui se precisar ---


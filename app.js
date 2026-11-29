
import { initializeApp } from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
  getAuth,
  signInAnonymously
} from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  serverTimestamp
} from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";

// FIREBASE WALKER-MIDIA
const firebaseConfig = {
  apiKey: "AIzaSyDsZUHfZ7EBatnMwwR4FKgPWLjZybIm9KI",
  authDomain: "walker-midia.firebaseapp.com",
  databaseURL: "https://walker-midia-default-rtdb.firebaseio.com",
  projectId: "walker-midia",
  storageBucket: "walker-midia.firebasestorage.app",
  messagingSenderId: "223143706690",
  appId: "1:223143706690:web:3c9e81a0d21173a59caddb"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

const galeria = document.getElementById("galeria");
const processar = document.getElementById("processar");
const statusEl = document.getElementById("status");
const lista = document.getElementById("lista");

let usuario = null;
let arquivos = [];
let documentos = [];
let filtroAtual = "todos";

const moeda = valor =>
  Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });

// CAMINHO DA PASTA NO FIREBASE
function pastaFirestore() {
  return collection(
    db,
    "usuarios",
    usuario.uid,
    "comprovantes"
  );
}

// CONEXÃO
async function iniciar() {
  try {
    let resultado;

    if (auth.currentUser) {
      resultado = { user: auth.currentUser };
    } else {
      resultado = await signInAnonymously(auth);
    }

    usuario = resultado.user;

    document.getElementById("conexao").textContent =
      "● Firebase conectado";

    carregarPasta();

  } catch (erro) {
    console.error(erro);

    document.getElementById("conexao").textContent =
      "Firebase não conectado";

    statusEl.textContent =
      "Confira Authentication, Firestore e Storage no Firebase.";
  }
}

iniciar();

// ABRIR GALERIA
galeria.addEventListener("change", evento => {
  arquivos = Array.from(evento.target.files || []);

  document.getElementById("selecionados").textContent =
    arquivos.length
      ? arquivos.length + " imagem(ns) selecionada(s)."
      : "Nenhuma imagem selecionada.";

  processar.disabled = arquivos.length === 0;
});

// HASH PARA EVITAR DUPLICIDADE
async function calcularHash(file) {
  const buffer = await file.arrayBuffer();
  const resultado = await crypto.subtle.digest(
    "SHA-256",
    buffer
  );

  return Array.from(new Uint8Array(resultado))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

// EXTRAIR VALOR
function extrairValor(texto) {
  const encontrados = [
    ...texto.matchAll(/R\$\s*([\d.]+,\d{2})/gi)
  ];

  // Se houver mais de um valor, não escolhe sozinho.
  if (encontrados.length !== 1) return null;

  return Number(
    encontrados[0][1]
      .replace(/\./g, "")
      .replace(",", ".")
  );
}

// IDENTIFICAR TIPO
function extrairTipo(texto) {
  const t = texto.toLowerCase();

  const recebido =
    /pix recebido|você recebeu|voce recebeu|recebimento pix|valor recebido/.test(t);

  const enviado =
    /pix enviado|você enviou|voce enviou|pagamento pix|valor enviado/.test(t);

  if (recebido && !enviado) return "recebido";
  if (enviado && !recebido) return "enviado";

  return "revisar";
}

// EXTRAIR DATA
function extrairData(texto) {
  const resultado = texto.match(
    /\b([0-3]?\d)[\/.-]([01]?\d)[\/.-](20\d{2})\b/
  );

  if (!resultado) return "";

  return [
    resultado[1].padStart(2, "0"),
    resultado[2].padStart(2, "0"),
    resultado[3]
  ].join("/");
}

// EXTRAIR NOME
function extrairNome(texto) {
  const linhas = texto
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const padroes = [
    /^(?:nome|titular|pagador|recebedor)\s*[:\-]\s*(.+)$/i,
    /^(?:de|para)\s*[:\-]\s*(.+)$/i
  ];

  for (const linha of linhas) {
    for (const padrao of padroes) {
      const resultado = linha.match(padrao);

      if (resultado && resultado[1].length > 2) {
        return resultado[1].trim();
      }
    }
  }

  return "Não identificado";
}

// PROCESSAR COMPROVANTES
processar.addEventListener("click", processarLote);

async function processarLote() {
  if (!usuario || arquivos.length === 0) return;

  processar.disabled = true;

  let novos = 0;
  let repetidos = 0;
  let erros = 0;

  const lote = [...arquivos];

  for (let i = 0; i < lote.length; i++) {
    const file = lote[i];

    statusEl.textContent =
      `Processando ${i + 1} de ${lote.length}: ${file.name}`;

    try {
      const hash = await calcularHash(file);

      const registroRef = doc(
        pastaFirestore(),
        hash
      );

      const existente = await getDoc(registroRef);

      if (existente.exists()) {
        repetidos++;
        continue;
      }

      if (!window.Tesseract) {
        throw new Error("Leitor OCR não carregou.");
      }

      const resultado = await window.Tesseract.recognize(
        file,
        "por"
      );

      const texto = resultado.data.text || "";

      const valor = extrairValor(texto);
      const tipo = extrairTipo(texto);
      const data = extrairData(texto);
      const nome = extrairNome(texto);

      // PASTA EXCLUSIVA DE IMAGENS
      const caminho =
        `PIX-Scanner/COMPROVANTES/${usuario.uid}/${hash}`;

      const imagemRef = ref(storage, caminho);

      await uploadBytes(imagemRef, file, {
        contentType: file.type || "image/jpeg"
      });

      const imagemURL = await getDownloadURL(imagemRef);

      // ARQUIVAR DADOS DO DOCUMENTO
      await setDoc(registroRef, {
        hash,
        nomeArquivo: file.name,
        nomePessoa: nome,
        dataComprovante: data,
        valor,
        tipo,
        textoReconhecido: texto,
        imagemURL,
        caminhoImagem: caminho,
        statusLeitura:
          valor === null || tipo === "revisar"
            ? "conferir"
            : "lido",
        criadoEm: serverTimestamp()
      });

      novos++;

    } catch (erro) {
      console.error("Erro no comprovante:", erro);
      erros++;
    }
  }

  arquivos = [];
  galeria.value = "";

  document.getElementById("selecionados").textContent =
    "Nenhuma imagem selecionada.";

  processar.disabled = true;

  statusEl.textContent =
    `Finalizado: ${novos} novos, ${repetidos} duplicados, ${erros} erros.`;
}

// CARREGAR DOCUMENTOS DA PASTA
function carregarPasta() {
  onSnapshot(
    pastaFirestore(),
    snapshot => {
      documentos = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      mostrarDocumentos();
    },
    erro => {
      console.error(erro);
      statusEl.textContent =
        "Não foi possível carregar a pasta.";
    }
  );
}

// MOSTRAR DOCUMENTOS E CALCULAR TOTAIS
function mostrarDocumentos() {
  lista.innerHTML = "";

  let recebidos = 0;
  let enviados = 0;

  documentos.forEach(d => {
    if (Number.isFinite(d.valor)) {
      if (d.tipo === "recebido") recebidos += d.valor;
      if (d.tipo === "enviado") enviados += d.valor;
    }
  });

  document.getElementById("recebidos").textContent =
    moeda(recebidos);

  document.getElementById("enviados").textContent =
    moeda(enviados);

  document.getElementById("total").textContent =
    moeda(recebidos + enviados);

  document.getElementById("quantidade").textContent =
    documentos.length + " documentos arquivados";

  const pesquisa = document.getElementById("pesquisa")
    .value.trim().toLowerCase();

  const filtrados = documentos.filter(d => {
    const texto = [
      d.nomeArquivo,
      d.nomePessoa,
      d.dataComprovante,
      d.valor,
      d.tipo,
      d.textoReconhecido
    ].join(" ").toLowerCase();

    const correspondePesquisa = texto.includes(pesquisa);

    const correspondeTipo =
      filtroAtual === "todos" ||
      d.tipo === filtroAtual ||
      (filtroAtual === "revisar" && d.statusLeitura === "conferir");

    return correspondePesquisa && correspondeTipo;
  });

  filtrados.sort((a, b) => {
    const dataA = a.criadoEm?.seconds || 0;
    const dataB = b.criadoEm?.seconds || 0;
    return dataB - dataA;
  });

  if (filtrados.length === 0) {
    lista.innerHTML =
      '<p class="vazio">Nenhum comprovante encontrado.</p>';
    return;
  }

  filtrados.forEach(d => {
    const item = document.createElement("div");
    item.className = "documento";

    const imagem = document.createElement("img");
    imagem.src = d.imagemURL;
    imagem.alt = "Imagem do comprovante";

    const info = document.createElement("div");
    info.className = "documento-info";

    const nome = document.createElement("strong");
    nome.textContent = d.nomePessoa || "Não identificado";

    const detalhe = document.createElement("small");
    detalhe.textContent =
      `${d.nomeArquivo || "Comprovante"} • ` +
      `${d.dataComprovante || "Data não identificada"}`;

    const situacao = document.createElement("small");
    situacao.textContent =
      d.statusLeitura === "conferir"
        ? "Precisa conferir os dados"
        : d.tipo === "recebido"
          ? "PIX recebido"
          : d.tipo === "enviado"
            ? "PIX enviado"
            : "Tipo não identificado";

    const abrir = document.createElement("a");
    abrir.href = d.imagemURL;
    abrir.target = "_blank";
    abrir.rel = "noopener noreferrer";
    abrir.textContent = "Abrir comprovante original";

    info.append(nome, detalhe, situacao, abrir);

    const valor = document.createElement("span");
    valor.className = "valor " +
      (d.tipo === "recebido"
        ? "recebido"
        : d.tipo === "enviado"
          ? "enviado"
          : "revisar");

    valor.textContent =
      Number.isFinite(d.valor)
        ? moeda(d.valor)
        : "Conferir";

    item.append(imagem, info, valor);
    lista.appendChild(item);
  });
}

// PESQUISA
document.getElementById("pesquisa")
  .addEventListener("input", mostrarDocumentos);

// FILTROS
document.querySelectorAll(".filtro").forEach(botao => {
  botao.addEventListener("click", () => {
    document.querySelectorAll(".filtro")
      .forEach(b => b.classList.remove("ativo"));

    botao.classList.add("ativo");
    filtroAtual = botao.dataset.tipo;

    mostrarDocumentos();
  });
});

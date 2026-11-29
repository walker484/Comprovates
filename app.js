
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

function moeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

// CONEXÃO
async function iniciar() {
  try {
    const resultado = await signInAnonymously(auth);
    usuario = resultado.user;

    statusEl.textContent = "Firebase conectado.";
    carregarPasta();

  } catch (erro) {
    console.error(erro);
    statusEl.textContent =
      "Erro Firebase. Confira a autenticação.";
  }
}

iniciar();

// GALERIA
galeria.addEventListener("change", evento => {
  arquivos = Array.from(evento.target.files || []);

  statusEl.textContent =
    arquivos.length + " imagens selecionadas.";

  processar.disabled = arquivos.length === 0;
});

// IDENTIFICAR DUPLICADOS
async function calcularHash(file) {
  const buffer = await file.arrayBuffer();
  const resultado = await crypto.subtle.digest("SHA-256", buffer);

  return Array.from(new Uint8Array(resultado))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

// EXTRAIR VALOR
function extrairValor(texto) {
  const encontrados = [
    ...texto.matchAll(/R\$\s*([\d.]+,\d{2})/gi)
  ];

  if (encontrados.length !== 1) return null;

  return Number(
    encontrados[0][1].replace(/\./g, "").replace(",", ".")
  );
}

// IDENTIFICAR RECEBIDO OU ENVIADO
function extrairTipo(texto) {
  const t = texto.toLowerCase();

  if (
    t.includes("pix recebido") ||
    t.includes("você recebeu") ||
    t.includes("recebimento pix")
  ) return "recebido";

  if (
    t.includes("pix enviado") ||
    t.includes("você enviou") ||
    t.includes("pagamento pix")
  ) return "enviado";

  return "revisar";
}

// PROCESSAR LOTE
processar.addEventListener("click", processarLote);

async function processarLote() {
  if (!usuario || arquivos.length === 0) return;

  processar.disabled = true;

  let novos = 0;
  let repetidos = 0;
  let erros = 0;

  for (let i = 0; i < arquivos.length; i++) {
    const file = arquivos[i];

    statusEl.textContent =
      `Lendo documento ${i + 1} de ${arquivos.length}...`;

    try {
      const hash = await calcularHash(file);

      const documentoRef = doc(
        db,
        "usuarios",
        usuario.uid,
        "comprovantes",
        hash
      );

      const existente = await getDoc(documentoRef);

      if (existente.exists()) {
        repetidos++;
        continue;
      }

      const resultado = await Tesseract.recognize(
        file,
        "por"
      );

      const texto = resultado.data.text;
      const valor = extrairValor(texto);
      const tipo = extrairTipo(texto);

      const caminho =
        `PIX-Scanner/${usuario.uid}/${hash}`;

      const imagemRef = ref(storage, caminho);

      await uploadBytes(imagemRef, file);

      const imagemURL = await getDownloadURL(imagemRef);

      await setDoc(documentoRef, {
        hash,
        nomeArquivo: file.name,
        valor,
        tipo,
        textoReconhecido: texto,
        imagemURL,
        statusLeitura:
          valor === null || tipo === "revisar"
            ? "conferir"
            : "lido",
        criadoEm: serverTimestamp()
      });

      novos++;

    } catch (erro) {
      console.error(erro);
      erros++;
    }
  }

  arquivos = [];
  galeria.value = "";

  statusEl.textContent =
    `Concluído: ${novos} novos, ${repetidos} repetidos, ${erros} erros.`;

  processar.disabled = true;
}

// CARREGAR PASTA
function carregarPasta() {
  const pasta = collection(
    db,
    "usuarios",
    usuario.uid,
    "comprovantes"
  );

  onSnapshot(pasta, snapshot => {
    documentos = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    mostrarDocumentos();
  }, erro => {
    console.error(erro);
    statusEl.textContent = "Erro ao abrir pasta.";
  });
}

// EXIBIR E SOMAR DOCUMENTOS
function mostrarDocumentos() {
  lista.innerHTML = "";

  let recebidos = 0;
  let enviados = 0;

  const pesquisa = document.getElementById("pesquisa")
    .value.toLowerCase();

  documentos.forEach(d => {
    if (Number.isFinite(d.valor)) {
      if (d.tipo === "recebido") recebidos += d.valor;
      if (d.tipo === "enviado") enviados += d.valor;
    }

    const item = document.createElement("div");
    item.className = "documento";

    const img = document.createElement("img");
    img.src = d.imagemURL;
    img.alt = "Comprovante";

    const info = document.createElement("div");
    info.className = "documento-info";

    const nome = document.createElement("strong");
    nome.textContent = d.nomeArquivo || "Comprovante";

    const detalhe = document.createElement("small");
    detalhe.textContent =
      d.statusLeitura === "conferir"
        ? "Precisa conferir"
        : d.tipo === "recebido"
          ? "PIX recebido"
          : "PIX enviado";

    info.append(nome, detalhe);

    const valor = document.createElement("span");
    valor.className = "valor " +
      (d.tipo === "recebido" ? "recebido" : "enviado");

    valor.textContent =
      d.valor === null ? "Conferir" : moeda(d.valor);

    item.append(img, info, valor);

    if (
      (nome.textContent + " " + detalhe.textContent + " " +
       (d.valor ?? "")).toLowerCase().includes(pesquisa)
    ) {
      lista.appendChild(item);
    }
  });

  document.getElementById("recebidos").textContent =
    moeda(recebidos);

  document.getElementById("enviados").textContent =
    moeda(enviados);

  document.getElementById("total").textContent =
    moeda(recebidos + enviados);

  document.getElementById("quantidade").textContent =
    documentos.length + " documentos";
}

// PESQUISAR
document.getElementById("pesquisa")
  .addEventListener("input", mostrarDocumentos);


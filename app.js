
import { initializeApp } from
  "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
  getAuth,
  signInAnonymously
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  setDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";

// 1. COLOQUE A CONFIGURAÇÃO DO SEU FIREBASE AQUI
const firebaseConfig = {
  apiKey: "SUA_API_KEY",
  authDomain: "SEU_PROJETO.firebaseapp.com",
  projectId: "SEU_PROJETO",
  storageBucket: "SEU_PROJETO.firebasestorage.app",
  messagingSenderId: "SEU_SENDER_ID",
  appId: "SEU_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

let usuario = null;
let imagem = null;
let hashImagem = null;
let textoOCR = "";

// Elementos da tela
const arquivo = document.getElementById("arquivo");
const status = document.getElementById("status");
const ler = document.getElementById("ler");
const salvar = document.getElementById("salvar");
const preview = document.getElementById("preview");

// 2. CONEXÃO E AUTENTICAÇÃO
async function iniciar() {
  try {
    const resultado = await signInAnonymously(auth);
    usuario = resultado.user;
    status.textContent = "Firebase conectado!";
    carregarDocumentos();
  } catch (erro) {
    console.error(erro);
    status.textContent =
      "Erro de conexão. Confira o Firebase e a autenticação.";
  }
}

iniciar();

// 3. SELECIONAR IMAGEM DA GALERIA
arquivo.addEventListener("change", async (evento) => {
  const file = evento.target.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    status.textContent = "Selecione uma imagem válida.";
    return;
  }

  imagem = file;
  salvar.disabled = true;

  const url = URL.createObjectURL(file);

  preview.innerHTML = "";
  const img = document.createElement("img");
  img.src = url;
  preview.appendChild(img);

  hashImagem = await calcularHash(file);

  status.textContent = "Imagem selecionada. Pronta para leitura.";
});

// 4. IDENTIFICAR IMAGEM DUPLICADA
async function calcularHash(file) {
  const buffer = await file.arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", buffer);

  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

// 5. LEITURA INTELIGENTE OCR
ler.addEventListener("click", async () => {
  if (!imagem) {
    status.textContent = "Escolha uma imagem primeiro.";
    return;
  }

  ler.disabled = true;
  status.textContent = "Lendo comprovante... aguarde.";

  try {
    const resultado = await Tesseract.recognize(
      imagem,
      "por",
      {
        logger: info => {
          if (info.status === "recognizing text") {
            status.textContent =
              "Reconhecendo texto: " +
              Math.round(info.progress * 100) + "%";
          }
        }
      }
    );

    textoOCR = resultado.data.text;

    const valor = encontrarValor(textoOCR);

    if (valor !== null) {
      document.getElementById("valor").value =
        valor.toFixed(2);
    }

    const nome = encontrarNome(textoOCR);

    if (nome) {
      document.getElementById("nome").value = nome;
    }

    const tipo = sugerirTipo(textoOCR);
    document.getElementById("tipo").value = tipo;

    salvar.disabled = false;
    status.textContent =
      "Leitura concluída. Confira os dados antes de salvar.";

  } catch (erro) {
    console.error(erro);
    status.textContent = "Não foi possível ler a imagem.";
  }

  ler.disabled = false;
});

// 6. LOCALIZAR VALOR
function encontrarValor(texto) {
  const encontrados = [
    ...texto.matchAll(/R\$\s*([\d.]+,\d{2})/gi)
  ];

  if (!encontrados.length) return null;

  // O primeiro valor identificado é uma sugestão.
  // Confira no comprovante antes de salvar.
  const numero = encontrados[0][1]
    .replace(/\./g, "")
    .replace(",", ".");

  return Number(numero);
}

// 7. SUGESTÃO DE TIPO
function sugerirTipo(texto) {
  const t = texto.toLowerCase();

  if (
    t.includes("você recebeu") ||
    t.includes("pix recebido") ||
    t.includes("recebimento pix")
  ) {
    return "recebido";
  }

  if (
    t.includes("você enviou") ||
    t.includes("pix enviado") ||
    t.includes("pagamento pix")
  ) {
    return "enviado";
  }

  return "recebido";
}

// 8. SUGESTÃO DE NOME
function encontrarNome(texto) {
  const linhas = texto.split("\n");

  const linha = linhas.find(l =>
    /nome|pagador|recebedor|beneficiário/i.test(l)
  );

  if (!linha) return "";

  return linha
    .replace(/nome|pagador|recebedor|beneficiário/gi, "")
    .replace(/[:\-]/g, "")
    .trim();
}

// 9. SALVAR COMPROVANTE
salvar.addEventListener("click", async () => {
  if (!usuario || !imagem || !hashImagem) {
    status.textContent = "Aguarde a conexão e selecione a imagem.";
    return;
  }

  const valor = Number(
    document.getElementById("valor").value
  );

  const nome = document.getElementById("nome").value.trim();
  const tipo = document.getElementById("tipo").value;
  const data = document.getElementById("data").value;

  if (!Number.isFinite(valor) || valor <= 0) {
    status.textContent = "Confira o valor do comprovante.";
    return;
  }

  salvar.disabled = true;
  status.textContent = "Salvando documento...";

  try {
    const documentoRef = doc(
      db,
      "usuarios",
      usuario.uid,
      "comprovantes",
      hashImagem
    );

    // O ID baseado no hash impede duplicação da mesma imagem.
    const caminho = `comprovantes/${usuario.uid}/${hashImagem}`;

    const arquivoRef = ref(storage, caminho);

    await uploadBytes(arquivoRef, imagem);

    const imagemURL = await getDownloadURL(arquivoRef);

    await setDoc(documentoRef, {
      hash: hashImagem,
      tipo,
      valor,
      nome,
      dataTransacao: data || null,
      textoReconhecido: textoOCR,
      imagemURL,
      nomeArquivo: imagem.name,
      criadoEm: serverTimestamp()
    });

    status.textContent = "Comprovante arquivado com sucesso!";
    salvar.disabled = false;

  } catch (erro) {
    console.error(erro);
    status.textContent =
      "Erro ao salvar. Confira Firestore e Storage.";
    salvar.disabled = false;
  }
});

// 10. HISTÓRICO E SOMATÓRIO DOCUMENTAL
function carregarDocumentos() {
  const caminho = collection(
    db,
    "usuarios",
    usuario.uid,
    "comprovantes"
  );

  const consulta = query(caminho, orderBy("criadoEm", "desc"));

  onSnapshot(consulta, (snapshot) => {
    let recebidos = 0;
    let enviados = 0;

    const lista = document.getElementById("lista");
    lista.innerHTML = "";

    document.getElementById("contador").textContent =
      snapshot.size + " documentos arquivados";

    snapshot.forEach(item => {
      const d = item.data();

      if (d.tipo === "recebido") recebidos += d.valor;
      if (d.tipo === "enviado") enviados += d.valor;

      const elemento = document.createElement("div");
      elemento.className = "documento";

      const titulo = document.createElement("strong");
      titulo.textContent = d.nome || "Nome não identificado";

      const detalhe = document.createElement("small");
      detalhe.textContent =
        (d.tipo === "recebido" ? "Recebido" : "Enviado") +
        " • " + (d.dataTransacao || "Data não identificada");

      const valor = document.createElement("strong");
      valor.className =
        d.tipo === "recebido" ? "recebido" : "enviado";

      valor.textContent = Number(d.valor).toLocaleString(
        "pt-BR",
        { style: "currency", currency: "BRL" }
      );

      const link = document.createElement("a");
      link.href = d.imagemURL;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = "Abrir comprovante";

      elemento.append(titulo, detalhe, valor, link);
      lista.appendChild(elemento);
    });

    document.getElementById("recebidos").textContent =
      moeda(recebidos);

    document.getElementById("enviados").textContent =
      moeda(enviados);
  }, erro => {
    console.error(erro);
    status.textContent = "Erro ao carregar o histórico.";
  });
}

function moeda(valor) {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

// 11. PESQUISAR NO HISTÓRICO
document.getElementById("pesquisa")
  .addEventListener("input", evento => {
    const termo = evento.target.value.toLowerCase();

    document.querySelectorAll(".documento").forEach(item => {
      item.style.display =
        item.textContent.toLowerCase().includes(termo)
          ? "block"
          : "none";
    });
  });

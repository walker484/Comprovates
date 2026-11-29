
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: #f4f6fa;
  color: #202938;
  font-family: Arial, sans-serif;
}

header {
  background: #174ea6;
  color: white;
  padding: 22px;
}

header h1 {
  margin: 0;
  font-size: 24px;
}

header p {
  margin-bottom: 0;
  font-size: 13px;
}

main {
  max-width: 650px;
  margin: auto;
  padding: 16px;
}

.resumo {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 16px;
}

.resumo div,
.painel,
.historico {
  background: white;
  padding: 18px;
  border-radius: 12px;
  box-shadow: 0 2px 8px #0000000a;
}

.resumo small,
.resumo strong {
  display: block;
}

.resumo strong {
  font-size: 19px;
  margin-top: 9px;
}

#recebidos {
  color: #16834a;
}

#enviados {
  color: #d33d3d;
}

h2 {
  font-size: 18px;
  margin-top: 0;
}

input, select {
  width: 100%;
  padding: 13px;
  border: 1px solid #d7dce5;
  border-radius: 8px;
  margin: 7px 0 15px;
  background: white;
  font-size: 15px;
}

input[type="file"] {
  display: none;
}

label {
  font-size: 13px;
  font-weight: bold;
}

.selecionar {
  display: block;
  padding: 22px;
  text-align: center;
  background: #edf3ff;
  color: #174ea6;
  border: 1px dashed #174ea6;
  border-radius: 10px;
  cursor: pointer;
  margin-bottom: 15px;
}

.selecionar span {
  display: block;
  font-size: 28px;
}

button {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 8px;
  background: #174ea6;
  color: white;
  font-size: 15px;
  font-weight: bold;
  margin-top: 8px;
  cursor: pointer;
}

button:disabled {
  opacity: .45;
  cursor: not-allowed;
}

#salvar {
  background: #16834a;
}

#preview img {
  width: 100%;
  max-height: 300px;
  object-fit: contain;
  border-radius: 8px;
}

#status, #contador {
  font-size: 13px;
  color: #667085;
  margin: 12px 0;
}

.historico {
  margin-top: 16px;
}

.documento {
  padding: 13px 0;
  border-bottom: 1px solid #e5e7eb;
}

.documento strong {
  display: block;
}

.documento small {
  color: #667085;
}

.recebido {
  color: #16834a;
}

.enviado {
  color: #d33d3d;
}

footer {
  text-align: center;
  padding: 25px;
  color: #777;
  font-size: 12px;
}

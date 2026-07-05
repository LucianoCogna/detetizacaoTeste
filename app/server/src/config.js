const path = require("path");

const DATA_DIR = path.resolve(
  __dirname,
  "..",
  "..",
  "..",
  "Farmaconde",
  "Farmaconde"
);

const TMP_DIR = path.resolve(__dirname, "..", "tmp");

// Ordem importa: prefixos mais especificos primeiro, para nao casar
// "CERTIFICADO DEDETIZAÇÃO" dentro de "CERTIFICADO DEDETIZAÇÃO ESCORPIÕES".
const TIPOS = [
  {
    id: "certificado_dedetizacao",
    label: "Certificado Dedetização",
    prefix: "CERTIFICADO DEDETIZAÇÃO",
    excludePrefixes: ["CERTIFICADO DEDETIZAÇÃO ESCORPIÕES"],
  },
  {
    id: "certificado_caixa_dagua",
    label: "Certificado Caixa d'Água",
    prefix: "CERTIFICADO_Cx D'agua",
    excludePrefixes: [],
  },
  {
    id: "laudo_dedetizacao",
    label: "Laudo Dedetização",
    prefix: "LAUDO DEDETIZAÇÃO",
    excludePrefixes: [],
  },
];

module.exports = { DATA_DIR, TMP_DIR, TIPOS };

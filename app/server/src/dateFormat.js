const MESES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const NUM_EXTENSO = [
  "",
  "um",
  "dois",
  "três",
  "quatro",
  "cinco",
  "seis",
  "sete",
  "oito",
  "nove",
  "dez",
  "onze",
  "doze",
  "treze",
  "catorze",
  "quinze",
  "dezesseis",
  "dezessete",
  "dezoito",
  "dezenove",
  "vinte",
  "vinte e um",
  "vinte e dois",
  "vinte e três",
  "vinte e quatro",
];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatNumeric(date) {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function formatExtenso(date) {
  return `${pad2(date.getDate())} de ${MESES_PT[date.getMonth()]} de ${date.getFullYear()}`;
}

function addMonths(date, months) {
  const d = new Date(date.getTime());
  d.setMonth(d.getMonth() + months);
  return d;
}

function mesesLabel(n) {
  const palavra = NUM_EXTENSO[n] || String(n);
  return `${pad2(n)} (${palavra}) ${n === 1 ? "mês" : "meses"}`;
}

/** Recebe "YYYY-MM-DD" (formato de <input type=date>) e devolve Date local sem deslocamento de fuso. */
function parseIsoDate(isoStr) {
  const [y, m, d] = isoStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Diferenca em meses cheios entre duas datas (usado quando o usuario escolhe as duas datas diretamente). Minimo 1. */
function diffMonths(inicio, fim) {
  const meses =
    (fim.getFullYear() - inicio.getFullYear()) * 12 + (fim.getMonth() - inicio.getMonth());
  return Math.max(1, meses);
}

module.exports = {
  MESES_PT,
  formatNumeric,
  formatExtenso,
  addMonths,
  mesesLabel,
  parseIsoDate,
  diffMonths,
};

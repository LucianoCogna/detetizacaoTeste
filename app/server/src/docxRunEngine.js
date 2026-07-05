/**
 * Motor generico de busca/substituicao de texto dentro do document.xml
 * de um docx. Necessario porque o Word frequentemente fragmenta uma
 * mesma frase em varios elementos <w:t> (um por "run"), entao um regex
 * simples direto no XML cru nao encontra o texto. Aqui concatenamos o
 * conteudo de todos os <w:t> em uma unica string "achatada", aplicamos
 * o regex nela, e devolvemos as mudancas para os runs originais.
 */

// (?![\w:]) evita casar com tags como <w:txbxContent> ou <w:tbl>, que tambem
// comecam com "<w:t" mas nao sao elementos de texto.
const RUN_REGEX = /<w:t(?![\w:])([^>]*)>([\s\S]*?)<\/w:t>|<w:t(?![\w:])([^>]*)\/>/g;

function unescapeXml(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function escapeXml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function extractRuns(xml) {
  const runs = [];
  let m;
  RUN_REGEX.lastIndex = 0;
  while ((m = RUN_REGEX.exec(xml)) !== null) {
    const isSelfClosing = m[3] !== undefined;
    runs.push({
      xmlStart: m.index,
      xmlEnd: m.index + m[0].length,
      attrs: isSelfClosing ? m[3] : m[1],
      text: isSelfClosing ? "" : unescapeXml(m[2]),
      isSelfClosing,
    });
  }
  return runs;
}

/**
 * Aplica um regex (com flag global) sobre o texto achatado do documento,
 * chamando replacerFn(match) para obter o texto de substituicao de cada
 * ocorrencia encontrada. Retorna o xml reconstruido e a contagem de trocas.
 */
function replaceFlattened(xml, regex, replacerFn) {
  const runs = extractRuns(xml);

  let combined = "";
  const offsets = [];
  for (const r of runs) {
    offsets.push({ start: combined.length, end: combined.length + r.text.length });
    combined += r.text;
  }

  const matches = [...combined.matchAll(regex)];
  if (matches.length === 0) return { xml, replacedCount: 0 };

  const newTexts = runs.map((r) => r.text);

  for (const match of matches) {
    const start = match.index;
    const end = start + match[0].length;
    const replacement = replacerFn(match);

    let firstOverlap = -1;
    for (let i = 0; i < offsets.length; i++) {
      const o = offsets[i];
      if (o.end <= start || o.start >= end) continue;
      if (firstOverlap === -1) firstOverlap = i;

      const before = o.start < start ? runs[i].text.slice(0, start - o.start) : "";
      const after = o.end > end ? runs[i].text.slice(end - o.start) : "";

      newTexts[i] = i === firstOverlap ? before + replacement + after : before + after;
    }
  }

  let result = "";
  let cursor = 0;
  runs.forEach((r, i) => {
    result += xml.slice(cursor, r.xmlStart);
    const t = newTexts[i];
    if (r.isSelfClosing && t === "") {
      result += `<w:t${r.attrs}/>`;
    } else {
      let attrs = r.attrs || "";
      if (!/xml:space=/.test(attrs)) attrs += ' xml:space="preserve"';
      result += `<w:t${attrs}>${escapeXml(t)}</w:t>`;
    }
    cursor = r.xmlEnd;
  });
  result += xml.slice(cursor);

  return { xml: result, replacedCount: matches.length };
}

module.exports = { replaceFlattened, extractRuns };

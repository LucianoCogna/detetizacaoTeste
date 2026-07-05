const { replaceFlattened } = require("./docxRunEngine");
const { formatNumeric, formatExtenso, mesesLabel } = require("./dateFormat");

/**
 * Monta as regras de substituicao de data conhecidas nos modelos de laudo/
 * certificado da Vip Solutions. Cobre os dois estilos encontrados nos
 * arquivos reais:
 *  - LAUDO: "Data da execução: DD/MM/AAAA" e "Validade: DD/MM/AAAA"
 *  - CERTIFICADO: "...prestados neste estabelecimento em DD de Mês de AAAA,
 *    com validade de NN (extenso) meses (DD de Mês de AAAA)."
 * Ambos terminam com a linha de assinatura "Taubaté, DD de Mês de AAAA."
 */
function buildRules({ execDate, validadeDate, validadeMeses }) {
  const execNumeric = formatNumeric(execDate);
  const validadeNumeric = formatNumeric(validadeDate);
  const execExtenso = formatExtenso(execDate);
  const validadeExtenso = formatExtenso(validadeDate);
  const mesesTexto = mesesLabel(validadeMeses);

  // \s* (em vez de \s+) tolera erros de digitacao encontrados nos arquivos
  // reais, como "07de Abril" (sem espaco).
  const DATA_EXTENSO = /\d{1,2}\s*de\s*[^\s,()]+\s*de\s*\d{4}/.source;

  return [
    {
      nome: "laudo_data_execucao",
      regex: /(Data da execu[çc][ãa]o:\s*)\d{2}\/\d{2}\/\d{4}/g,
      replacer: (m) => m[1] + execNumeric,
    },
    {
      nome: "laudo_validade",
      regex: /(Validade:\s*)\d{2}\/\d{2}\/\d{4}/g,
      replacer: (m) => m[1] + validadeNumeric,
    },
    {
      // Cobre variacoes reais: "neste estabelecimento" ou "neste veículo",
      // clausulas extras inseridas ("...estabelecimento, incluindo o
      // refeitório, em..."), e validade no singular ("01 (Um) mês").
      // O grupo 1 (prefixo ate a data de execucao) e preservado tal como
      // esta no original; o restante da frase e normalizado.
      nome: "certificado_execucao_e_validade",
      regex: new RegExp(
        `(prestados nest[ea]\\s+(?:estabelecimento|ve[ií]culo)[^0-9]*?)(${DATA_EXTENSO})` +
          `,?\\s*com validade de\\s*\\d{1,2}\\s*\\([^)]*\\)\\s*m[eê]s(?:es)?\\s*\\(` +
          `(${DATA_EXTENSO})\\)`,
        "g"
      ),
      replacer: (m) => `${m[1]}${execExtenso}, com validade de ${mesesTexto} (${validadeExtenso})`,
    },
    {
      // Fallback para certificados sem clausula de validade (ex: "Reforço
      // da Dedetização", que e um servico pontual sem prazo de validade).
      // O lookahead negativo evita reprocessar o que a regra anterior ja
      // trocou.
      nome: "certificado_execucao_sem_validade",
      regex: new RegExp(
        `(prestados nest[ea]\\s+(?:estabelecimento|ve[ií]culo)[^0-9]*?)(${DATA_EXTENSO})(?!,?\\s*com validade)`,
        "g"
      ),
      replacer: (m) => m[1] + execExtenso,
    },
    {
      nome: "assinatura_taubate",
      regex: new RegExp(`(Taubat[ée],\\s*)(${DATA_EXTENSO})`, "g"),
      replacer: (m) => m[1] + execExtenso,
    },
  ];
}

/**
 * Aplica todas as regras de data sobre o document.xml. Retorna o xml
 * modificado e um resumo de quantas ocorrencias de cada regra foram
 * trocadas (util para detectar templates que fujam do padrao esperado).
 */
function applyNewDates(documentXml, { execDate, validadeDate, validadeMeses }) {
  const rules = buildRules({ execDate, validadeDate, validadeMeses });
  let xml = documentXml;
  const summary = {};

  for (const rule of rules) {
    const { xml: newXml, replacedCount } = replaceFlattened(xml, rule.regex, rule.replacer);
    xml = newXml;
    summary[rule.nome] = replacedCount;
  }

  return { xml, summary };
}

module.exports = { applyNewDates };

const fs = require("fs");
const path = require("path");
const { DATA_DIR, TIPOS } = require("./config");

const COMBINING_MARKS = new RegExp("[\\u0300-\\u036f]", "g");

function foldAccents(str) {
  return str
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function extractRest(filename, tipo) {
  if (!filename.startsWith(tipo.prefix)) return null;
  if (tipo.excludePrefixes.some((p) => filename.startsWith(p))) return null;
  return filename.slice(tipo.prefix.length).trim();
}

function splitNameAndId(rest) {
  const m = rest.match(/^(.*?)\s*(\d+)$/);
  if (m) {
    return { name: m[1].trim(), storeId: m[2] };
  }
  return { name: rest.trim(), storeId: null };
}

/**
 * Varre a pasta de dados e monta o catalogo de lojas.
 * Cada loja e identificada pela combinacao (nome normalizado + id), pois
 * numeros de loja nao sao unicos globalmente entre cidades diferentes
 * nos arquivos originais.
 */
function buildCatalog() {
  const files = fs
    .readdirSync(DATA_DIR)
    .filter((f) => f.toLowerCase().endsWith(".docx") && !f.startsWith("~$"));

  const stores = new Map(); // key -> { displayName, storeId, files: { tipoId: filename } }

  for (const tipo of TIPOS) {
    for (const filename of files) {
      const basename = filename.replace(/\.docx$/i, "");
      const rest = extractRest(basename, tipo);
      if (rest === null) continue;
      const { name, storeId } = splitNameAndId(rest);
      const key = `${foldAccents(name)}|${storeId || ""}`;

      if (!stores.has(key)) {
        stores.set(key, {
          displayName: storeId ? `${name} ${storeId}` : name,
          storeId,
          files: {},
        });
      }
      stores.get(key).files[tipo.id] = filename;
    }
  }

  const list = Array.from(stores.entries()).map(([key, data]) => ({
    key,
    displayName: data.displayName,
    storeId: data.storeId,
    tiposDisponiveis: TIPOS.filter((t) => data.files[t.id]).map((t) => t.id),
    files: data.files,
  }));

  list.sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR"));

  return list;
}

let cached = null;
function getCatalog({ refresh = false } = {}) {
  if (!cached || refresh) cached = buildCatalog();
  return cached;
}

module.exports = { getCatalog, foldAccents };

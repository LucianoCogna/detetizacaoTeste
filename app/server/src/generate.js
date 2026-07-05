const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const JSZip = require("jszip");
const archiver = require("archiver");
const { DATA_DIR, TMP_DIR, TIPOS } = require("./config");
const { getCatalog } = require("./catalog");
const { applyNewDates } = require("./docxDates");
const { parseIsoDate, diffMonths } = require("./dateFormat");
const { convertBatch } = require("./wordToPdf");

function sanitizeFilename(name) {
  return name.replace(/[\\/:*?"<>|]/g, "-");
}

function cleanup(files) {
  for (const f of files) fs.rm(f, { force: true }, () => {});
}

/**
 * Gera os PDFs das lojas x tipos selecionados (produto cartesiano) e envia
 * um .zip pelo outputStream. Combinacoes sem o tipo disponivel para aquela
 * loja, ou que falhem na conversao, sao listadas em um AVISOS.txt dentro
 * do proprio zip em vez de derrubar o pedido inteiro.
 */
async function generateZip({ tipoIds, lojaKeys, execDateIso, validadeDateIso }, outputStream) {
  if (!Array.isArray(tipoIds) || tipoIds.length === 0) {
    throw new Error("Nenhum tipo de laudo selecionado");
  }
  const tiposSelecionados = tipoIds.map((id) => TIPOS.find((t) => t.id === id)).filter(Boolean);
  if (tiposSelecionados.length !== tipoIds.length) {
    throw new Error("Tipo de laudo inválido");
  }
  if (!Array.isArray(lojaKeys) || lojaKeys.length === 0) {
    throw new Error("Nenhuma loja selecionada");
  }

  const catalog = getCatalog();
  const lojasSelecionadas = lojaKeys
    .map((key) => catalog.find((l) => l.key === key))
    .filter(Boolean);

  const execDate = parseIsoDate(execDateIso);
  const validadeDate = parseIsoDate(validadeDateIso);
  const validadeMeses = diffMonths(execDate, validadeDate);

  const avisos = [];
  const jobs = [];
  const tempFiles = [];

  for (const tipo of tiposSelecionados) {
    for (const loja of lojasSelecionadas) {
      const filename = loja.files[tipo.id];
      if (!filename) {
        avisos.push(`"${loja.displayName}" não possui "${tipo.label}" disponível — ignorada.`);
        continue;
      }

      const srcBuf = fs.readFileSync(path.join(DATA_DIR, filename));
      const zip = await JSZip.loadAsync(srcBuf);
      const xml = await zip.file("word/document.xml").async("string");
      const { xml: newXml } = applyNewDates(xml, { execDate, validadeDate, validadeMeses });
      zip.file("word/document.xml", newXml);
      const outBuf = await zip.generateAsync({ type: "nodebuffer" });

      const id = crypto.randomUUID();
      const tempDocx = path.join(TMP_DIR, `${id}.docx`);
      const tempPdf = path.join(TMP_DIR, `${id}.pdf`);
      fs.writeFileSync(tempDocx, outBuf);
      tempFiles.push(tempDocx, tempPdf);

      jobs.push({
        input: tempDocx,
        output: tempPdf,
        displayName: `${tipo.label} - ${loja.displayName}`,
      });
    }
  }

  const results =
    jobs.length > 0
      ? await convertBatch(jobs.map(({ input, output }) => ({ input, output })))
      : [];

  const archive = archiver("zip", { zlib: { level: 9 } });
  archive.on("end", () => cleanup(tempFiles));
  archive.on("error", (err) => {
    cleanup(tempFiles);
    throw err;
  });
  archive.pipe(outputStream);

  results.forEach((r, i) => {
    const job = jobs[i];
    if (r.success && fs.existsSync(r.output)) {
      archive.file(r.output, { name: `${sanitizeFilename(job.displayName)}.pdf` });
    } else {
      avisos.push(`Falha ao converter "${job.displayName}": ${r.error || "erro desconhecido"}`);
    }
  });

  if (avisos.length > 0) {
    archive.append(avisos.join("\n"), { name: "AVISOS.txt" });
  }

  await archive.finalize();
}

module.exports = { generateZip };

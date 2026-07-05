const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");
const { TMP_DIR } = require("./config");

const SCRIPT_PATH = path.join(__dirname, "wordToPdf.ps1");

/**
 * Converte uma lista de docx para PDF usando o Microsoft Word instalado,
 * via automacao COM (um unico processo do Word para o lote inteiro).
 * jobs: [{ input: string, output: string }]
 * Retorna: [{ input, output, success, error }]
 */
function convertBatch(jobs) {
  return new Promise((resolve, reject) => {
    if (jobs.length === 0) return resolve([]);

    const jobFile = path.join(TMP_DIR, `word-job-${crypto.randomUUID()}.json`);
    const resultFile = `${jobFile}.result.json`;
    fs.writeFileSync(jobFile, JSON.stringify(jobs), "utf8");

    const ps = spawn(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        SCRIPT_PATH,
        "-JobFile",
        jobFile,
      ],
      { windowsHide: true }
    );

    let stderr = "";
    ps.stderr.on("data", (d) => (stderr += d.toString()));

    ps.on("close", (code) => {
      const cleanup = () => {
        fs.rmSync(jobFile, { force: true });
        fs.rmSync(resultFile, { force: true });
      };

      if (!fs.existsSync(resultFile)) {
        cleanup();
        return reject(
          new Error(`Conversão via Word falhou (exit ${code}).\n${stderr}`)
        );
      }

      try {
        let raw = fs.readFileSync(resultFile, "utf8");
        if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1); // remove BOM
        const results = JSON.parse(raw);
        cleanup();
        resolve(Array.isArray(results) ? results : [results]);
      } catch (err) {
        cleanup();
        reject(err);
      }
    });

    ps.on("error", (err) => reject(err));
  });
}

module.exports = { convertBatch };

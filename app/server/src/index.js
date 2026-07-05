const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const { TMP_DIR, TIPOS } = require("./config");
const { getCatalog } = require("./catalog");
const { generateZip } = require("./generate");

fs.mkdirSync(TMP_DIR, { recursive: true });

const app = express();
app.use(cors());
app.use(express.json());

const EMPRESAS = [{ id: "farmaconde", nome: "Farmaconde" }];

app.get("/api/empresas", (req, res) => {
  res.json(EMPRESAS);
});

app.get("/api/tipos", (req, res) => {
  res.json(TIPOS.map((t) => ({ id: t.id, label: t.label })));
});

app.get("/api/lojas", (req, res) => {
  const catalog = getCatalog({ refresh: req.query.refresh === "1" });
  res.json(
    catalog.map((l) => ({
      key: l.key,
      displayName: l.displayName,
      storeId: l.storeId,
      tiposDisponiveis: l.tiposDisponiveis,
    }))
  );
});

app.post("/api/gerar", async (req, res) => {
  const { tipoIds, lojaKeys, execDateIso, validadeDateIso } = req.body || {};

  if (
    !Array.isArray(tipoIds) ||
    tipoIds.length === 0 ||
    !execDateIso ||
    !validadeDateIso ||
    !Array.isArray(lojaKeys) ||
    lojaKeys.length === 0
  ) {
    return res
      .status(400)
      .json({ error: "Parâmetros obrigatórios: tipoIds[], execDateIso, validadeDateIso, lojaKeys[]" });
  }

  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", `attachment; filename="laudos_${execDateIso}.zip"`);

  try {
    await generateZip({ tipoIds, lojaKeys, execDateIso, validadeDateIso }, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message });
    } else {
      res.end();
    }
  }
});

const clientDist = path.join(__dirname, "..", "..", "client", "dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});

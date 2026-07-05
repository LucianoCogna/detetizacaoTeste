import { useEffect, useMemo, useState } from "react";

function toIso(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function todayIso() {
  return toIso(new Date());
}

function addMonthsIso(iso, months) {
  const [y, m, d] = iso.split("-").map(Number);
  const novo = new Date(y, m - 1 + months, d);
  return toIso(novo);
}

export default function App() {
  const [empresas, setEmpresas] = useState([]);
  const [tipos, setTipos] = useState([]);
  const [lojas, setLojas] = useState([]);

  const [tiposSelecionados, setTiposSelecionados] = useState(() => new Set());
  const [selecionadas, setSelecionadas] = useState(() => new Set());
  const [busca, setBusca] = useState("");
  const [execDate, setExecDate] = useState(todayIso());
  const [validadeDate, setValidadeDate] = useState(addMonthsIso(todayIso(), 6));
  const [validadeManual, setValidadeManual] = useState(false);

  const [carregando, setCarregando] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/empresas").then((r) => r.json()),
      fetch("/api/tipos").then((r) => r.json()),
      fetch("/api/lojas").then((r) => r.json()),
    ])
      .then(([empresasRes, tiposRes, lojasRes]) => {
        setEmpresas(empresasRes);
        setTipos(tiposRes);
        setLojas(lojasRes);
        if (tiposRes.length > 0) setTiposSelecionados(new Set([tiposRes[0].id]));
      })
      .catch((e) => setErro("Falha ao carregar dados do servidor: " + e.message))
      .finally(() => setCarregando(false));
  }, []);

  const lojasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return lojas
      .filter((l) => l.tiposDisponiveis.some((t) => tiposSelecionados.has(t)))
      .filter((l) => !termo || l.displayName.toLowerCase().includes(termo));
  }, [lojas, tiposSelecionados, busca]);

  const todosTiposSelecionados = tipos.length > 0 && tipos.every((t) => tiposSelecionados.has(t.id));

  const todasFiltradasSelecionadas =
    lojasFiltradas.length > 0 && lojasFiltradas.every((l) => selecionadas.has(l.key));

  function toggleLoja(key) {
    setSelecionadas((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleTodasFiltradas() {
    setSelecionadas((prev) => {
      const next = new Set(prev);
      if (todasFiltradasSelecionadas) {
        lojasFiltradas.forEach((l) => next.delete(l.key));
      } else {
        lojasFiltradas.forEach((l) => next.add(l.key));
      }
      return next;
    });
  }

  function trocarExecDate(novaData) {
    setExecDate(novaData);
    if (!validadeManual) setValidadeDate(addMonthsIso(novaData, 6));
  }

  function trocarValidadeDate(novaData) {
    setValidadeManual(true);
    setValidadeDate(novaData);
  }

  function toggleTipo(id) {
    setTiposSelecionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleTodosTipos() {
    setTiposSelecionados((prev) => {
      if (todosTiposSelecionados) return new Set();
      return new Set(tipos.map((t) => t.id));
    });
  }

  async function gerar() {
    setErro("");
    if (tiposSelecionados.size === 0) {
      setErro("Selecione ao menos um tipo de laudo.");
      return;
    }
    if (selecionadas.size === 0) {
      setErro("Selecione ao menos uma loja.");
      return;
    }
    if (validadeDate < execDate) {
      setErro("A data de validade não pode ser anterior à data de execução.");
      return;
    }
    setGerando(true);
    try {
      const resp = await fetch("/api/gerar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipoIds: Array.from(tiposSelecionados),
          lojaKeys: Array.from(selecionadas),
          execDateIso: execDate,
          validadeDateIso: validadeDate,
        }),
      });
      if (!resp.ok) {
        const body = await resp.json().catch(() => ({}));
        throw new Error(body.error || `Erro HTTP ${resp.status}`);
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `laudos_${execDate}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErro(e.message);
    } finally {
      setGerando(false);
    }
  }

  if (carregando) {
    return <div className="page"><p>Carregando...</p></div>;
  }

  return (
    <div className="page">
      <h1>Laudos de Dedetização</h1>

      <section className="cartao">
        <label className="campo">
          <span>Empresa</span>
          <select value={empresas[0]?.id || ""} disabled>
            {empresas.map((e) => (
              <option key={e.id} value={e.id}>{e.nome}</option>
            ))}
          </select>
        </label>

        <fieldset className="campo">
          <legend>Tipo de laudo ({tiposSelecionados.size} selecionado{tiposSelecionados.size === 1 ? "" : "s"})</legend>
          <label className="opcao-checkbox selecionar-todas">
            <input type="checkbox" checked={todosTiposSelecionados} onChange={toggleTodosTipos} />
            Selecionar todos os tipos
          </label>
          {tipos.map((t) => (
            <label key={t.id} className="opcao-checkbox">
              <input
                type="checkbox"
                checked={tiposSelecionados.has(t.id)}
                onChange={() => toggleTipo(t.id)}
              />
              {t.label}
            </label>
          ))}
        </fieldset>

        <div className="grade-datas">
          <label className="campo">
            <span>Data de execução</span>
            <input
              type="date"
              value={execDate}
              onChange={(e) => trocarExecDate(e.target.value)}
            />
          </label>
          <label className="campo">
            <span>Data de validade</span>
            <input
              type="date"
              value={validadeDate}
              onChange={(e) => trocarValidadeDate(e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="cartao">
        <div className="cabecalho-lojas">
          <h2>Lojas ({selecionadas.size} selecionadas de {lojasFiltradas.length})</h2>
          <input
            type="search"
            placeholder="Buscar loja..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <label className="opcao-checkbox selecionar-todas">
          <input
            type="checkbox"
            checked={todasFiltradasSelecionadas}
            onChange={toggleTodasFiltradas}
          />
          Selecionar todas as lojas filtradas
        </label>

        <div className="lista-lojas">
          {lojasFiltradas.map((l) => (
            <label key={l.key} className="opcao-checkbox">
              <input
                type="checkbox"
                checked={selecionadas.has(l.key)}
                onChange={() => toggleLoja(l.key)}
              />
              {l.displayName}
            </label>
          ))}
          {lojasFiltradas.length === 0 && <p className="vazio">Nenhuma loja encontrada.</p>}
        </div>
      </section>

      {erro && <p className="erro">{erro}</p>}

      <button className="botao-gerar" onClick={gerar} disabled={gerando}>
        {gerando
          ? `Gerando até ${selecionadas.size * tiposSelecionados.size} laudo(s)... isso pode levar alguns minutos`
          : `Gerar e baixar PDFs (${selecionadas.size} loja(s) × ${tiposSelecionados.size} tipo(s))`}
      </button>
    </div>
  );
}

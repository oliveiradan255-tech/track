import { useMemo, useState } from "react";
import { Search, Plus, Trash2, Leaf, Flame, Beef, Wheat, Droplets, Barcode, History, Info, ChevronRight } from "lucide-react";
import type { Food, LogItem, Nutrients } from "./types";

const empty: Nutrients = { calories: null, protein: null, carbs: null, fat: null, fiber: null, sugars: null, sodium: null };
const fmt = (v: number | null, digits = 1) => v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: digits });
const scaled = (v: number | null, grams: number) => v == null ? null : v * grams / 100;

function App() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Food[]>([]);
  const [selected, setSelected] = useState<Food | null>(null);
  const [grams, setGrams] = useState(100);
  const [barcode, setBarcode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"search" | "diary">("search");
  const [log, setLog] = useState<LogItem[]>(() => {
    try { return JSON.parse(localStorage.getItem("nutritrack-log") || "[]") as LogItem[]; } catch { return []; }
  });

  const saveLog = (next: LogItem[]) => {
    setLog(next);
    try { localStorage.setItem("nutritrack-log", JSON.stringify(next)); } catch { setError("Não foi possível salvar no armazenamento local."); }
  };

  async function searchFoods(e?: React.FormEvent) {
    e?.preventDefault();
    if (query.trim().length < 2) { setError("Digite pelo menos 2 letras."); return; }
    setBusy(true); setError(""); setSelected(null);
    try {
      const response = await fetch(`/api/foods/search?q=${encodeURIComponent(query.trim())}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erro na pesquisa.");
      setResults(data.foods || []);
      if (!data.foods?.length) setError("Nenhum alimento encontrado. Tente outro termo.");
    } catch (err) { setError(err instanceof Error ? err.message : "Falha de conexão."); }
    finally { setBusy(false); }
  }

  async function searchBarcode(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[0-9]{8,14}$/.test(barcode)) { setError("Informe um código de barras com 8 a 14 números."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/foods/barcode/${barcode}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Produto não encontrado.");
      setSelected(data.food); setResults([]);
    } catch (err) { setError(err instanceof Error ? err.message : "Falha de conexão."); }
    finally { setBusy(false); }
  }

  function addFood() {
    if (!selected || !Number.isFinite(grams) || grams <= 0 || grams > 5000) return;
    saveLog([...log, { key: crypto.randomUUID(), food: selected, grams, createdAt: new Date().toISOString() }]);
  }

  const totals = useMemo(() => log.reduce((acc, item) => {
    (Object.keys(acc) as (keyof Nutrients)[]).forEach(k => {
      const value = scaled(item.food.nutrients[k], item.grams);
      if (value != null) acc[k] = (acc[k] ?? 0) + value;
    });
    return acc;
  }, { ...empty } as Nutrients), [log]);

  const macros = [
    { label: "Proteínas", key: "protein" as const, icon: Beef, color: "violet" },
    { label: "Carboidratos", key: "carbs" as const, icon: Wheat, color: "amber" },
    { label: "Gorduras", key: "fat" as const, icon: Droplets, color: "rose" }
  ];
  const macroTotal = (totals.protein || 0) + (totals.carbs || 0) + (totals.fat || 0);

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon"><Leaf size={21}/></span><span>nutri<span>track</span></span></div>
      <div className="side-label">MENU PRINCIPAL</div>
      <button className={`nav-item ${tab === "search" ? "active" : ""}`} onClick={() => setTab("search")}><Search size={18}/> Pesquisar alimentos</button>
      <button className={`nav-item ${tab === "diary" ? "active" : ""}`} onClick={() => setTab("diary")}><History size={18}/> Diário alimentar <span className="nav-count">{log.length}</span></button>
      <div className="sidebar-bottom"><div className="leaf-art"><Leaf size={27}/></div><strong>Conheça o que você consome.</strong><p>Informação nutricional clara para escolhas conscientes.</p><small>NutriTrack · versão 1.0</small></div>
    </aside>

    <main className="main">
      <header className="topbar"><div><span className="eyebrow">NUTRIÇÃO EM DADOS</span><h1>{tab === "search" ? "Consulta nutricional" : "Diário alimentar"}</h1></div><div className="today">{new Date().toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "long" })}</div></header>

      {tab === "search" ? <>
        <section className="welcome"><div><span className="welcome-kicker">SUA BASE DE INFORMAÇÕES</span><h2>Descubra o que tem<br/>no seu prato.</h2><p>Pesquise alimentos e consulte calorias e nutrientes por quantidade.</p></div><div className="welcome-graphic"><div className="graphic-circle"><Leaf size={66}/></div><span className="graphic-dot dot-one"/><span className="graphic-dot dot-two"/></div></section>
        <section className="panel search-panel">
          <div className="section-heading"><div><h3>Pesquisar alimento</h3><p>Consulte alimentos in natura e produtos cadastrados.</p></div><span className="source-pill"><span/> USDA + OFF</span></div>
          <form className="search-form" onSubmit={searchFoods}><Search size={20}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Ex.: banana, arroz cozido, peito de frango..." aria-label="Nome do alimento"/><button disabled={busy}>{busy ? "Buscando..." : "Pesquisar"}</button></form>
          <form className="barcode-form" onSubmit={searchBarcode}><Barcode size={17}/><input value={barcode} onChange={e => setBarcode(e.target.value)} inputMode="numeric" placeholder="Ou informe o código de barras"/><button type="submit" disabled={busy}>Consultar produto <ChevronRight size={15}/></button></form>
          {error && <div className="alert"><Info size={17}/>{error}</div>}
        </section>

        {selected && <section className="panel detail-panel">
          <div className="section-heading"><div><span className="result-type">ALIMENTO SELECIONADO</span><h3>{selected.name}</h3><p>{selected.brand || selected.dataType} · Fonte: {selected.source}</p></div><button className="close-button" onClick={() => setSelected(null)}>Fechar</button></div>
          <div className="quantity-row"><label htmlFor="grams">Quantidade consultada</label><div className="quantity-input"><input id="grams" type="number" min="1" max="5000" value={grams} onChange={e => setGrams(Number(e.target.value))}/><span>gramas</span></div><span className="muted">Valores calculados proporcionalmente a partir de 100 g.</span></div>
          <div className="nutrition-grid">
            <div className="nutrition-card calories"><span><Flame size={17}/> ENERGIA</span><strong>{fmt(scaled(selected.nutrients.calories, grams), 0)} <small>kcal</small></strong></div>
            {macros.map(m => <div className={`nutrition-card ${m.color}`} key={m.key}><span><m.icon size={17}/> {m.label.toUpperCase()}</span><strong>{fmt(scaled(selected.nutrients[m.key], grams))} <small>g</small></strong></div>)}
          </div>
          <div className="other-nutrients"><span>Fibras <b>{fmt(scaled(selected.nutrients.fiber, grams))} g</b></span><span>Açúcares <b>{fmt(scaled(selected.nutrients.sugars, grams))} g</b></span><span>Sódio <b>{fmt(scaled(selected.nutrients.sodium, grams), 0)} mg</b></span></div>
          <button className="add-button" onClick={addFood}><Plus size={18}/> Adicionar ao diário</button>
          <p className="data-note">Os dados podem variar conforme variedade, preparo, marca e atualização da base. Campos sem informação aparecem como “—”.</p>
        </section>}

        {results.length > 0 && <section className="panel results-panel"><div className="section-heading"><div><h3>Resultados da pesquisa</h3><p>{results.length} opções encontradas · selecione para ver os detalhes</p></div></div><div className="result-list">{results.map(food => <button className="result-row" key={food.id} onClick={() => { setSelected(food); setGrams(100); }}><div className="food-avatar"><Leaf size={19}/></div><div className="food-info"><strong>{food.name}</strong><small>{food.brand || food.dataType} · {food.source}</small></div><div className="food-cal">{fmt(food.nutrients.calories, 0)} <small>kcal / 100 g</small></div><ChevronRight size={18}/></button>)}</div></section>}
        {!selected && results.length === 0 && <div className="empty-hint"><div><Search size={22}/></div><strong>Comece pesquisando um alimento</strong><span>Os resultados aparecerão aqui com os dados nutricionais disponíveis.</span></div>}
      </> : <>
        <section className="summary-grid">
          <div className="summary-card energy"><span><Flame size={17}/> ENERGIA REGISTRADA</span><strong>{fmt(totals.calories, 0)} <small>kcal</small></strong><p>Soma dos alimentos adicionados</p></div>
          {macros.map(m => <div className={`summary-card ${m.color}`} key={m.key}><span><m.icon size={17}/> {m.label.toUpperCase()}</span><strong>{fmt(totals[m.key])} <small>g</small></strong><p>Total registrado</p></div>)}
        </section>
        <section className="panel diary-panel"><div className="section-heading"><div><h3>Alimentos registrados</h3><p>{log.length} item(ns) no diário deste dispositivo</p></div><button className="text-button" onClick={() => saveLog([])} disabled={!log.length}>Limpar diário</button></div>
          {log.length === 0 ? <div className="empty-hint"><div><History size={22}/></div><strong>Seu diário está vazio</strong><span>Pesquise um alimento e adicione-o ao diário.</span><button className="add-button" onClick={() => setTab("search")}>Pesquisar alimentos</button></div> :
            <div className="result-list">{log.map(item => <div className="result-row diary-row" key={item.key}><div className="food-avatar"><Leaf size={19}/></div><div className="food-info"><strong>{item.food.name}</strong><small>{item.grams} g · {item.food.source}</small></div><div className="food-cal">{fmt(scaled(item.food.nutrients.calories, item.grams), 0)} <small>kcal</small></div><button className="delete-button" aria-label="Remover alimento" onClick={() => saveLog(log.filter(x => x.key !== item.key))}><Trash2 size={17}/></button></div>)}</div>}
        </section>
        <section className="panel distribution"><h3>Distribuição dos macronutrientes</h3><p>Participação estimada em gramas dos alimentos registrados.</p><div className="macro-bar">{macros.map(m => <div key={m.key} className={`bar-segment ${m.color}`} style={{ width: `${macroTotal ? ((totals[m.key] || 0) / macroTotal) * 100 : 0}%` }}/>)}</div><div className="legend">{macros.map(m => <span key={m.key}><i className={m.color}/>{m.label} <b>{fmt(totals[m.key])} g</b></span>)}</div></section>
      </>}
      <footer>NutriTrack · Dados fornecidos por USDA FoodData Central e Open Food Facts. Consulte sempre o rótulo do produto quando disponível.</footer>
    </main>
  </div>;
}
export default App;
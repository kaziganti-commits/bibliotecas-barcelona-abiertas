import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API = '/api/bibliotecas';
const DISTRICTS = ['Todos los distritos','Ciutat Vella','Eixample','Sants-Montjuïc','Les Corts','Sarrià-Sant Gervasi','Gràcia','Horta-Guinardó','Nou Barris','Sant Andreu','Sant Martí'];

function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [turn, setTurn] = useState('auto');
  const [district, setDistrict] = useState('Todos los distritos');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);

  async function load(requestedTurn = turn) {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ t: String(Date.now()) });
      if (requestedTurn !== 'auto') params.set('turn', requestedTurn);
      const response = await fetch(`${API}?${params.toString()}`, { cache: 'no-store' });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || 'No se ha podido consultar la fuente oficial.');
      setData(json);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(turn); }, [turn]);

  const selectedTurn = turn === 'auto' ? (data?.suggestedTurn || 'mañana') : turn;
  const rows = useMemo(() => (data?.libraries || []).filter(item => {
    const districtOk = district === 'Todos los distritos' || item.district === district;
    const textOk = `${item.name} ${item.district}`.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es'));
    const statusOk = showAll || item.status === 'open';
    return districtOk && textOk && statusOk;
  }), [data, district, query, showAll]);
  const openCount = (data?.libraries || []).filter(x => x.status === 'open').length;
  const unknownCount = (data?.libraries || []).filter(x => x.status === 'unknown').length;
  const worksCount = (data?.libraries || []).filter(x => x.status === 'works').length;

  return <main className="page">
    <header className="hero">
      <div className="topline"><span className="brand-mark">B</span><span>INFORMACIÓN CIUDADANA · BARCELONA</span></div>
      <div className="hero-content">
        <div><p className="eyebrow">RED DE BIBLIOTECAS MUNICIPALES</p><h1>¿Qué bibliotecas<br/><em>están abiertas?</em></h1><p className="intro">Consulta la información publicada por Biblioteques de Barcelona durante la huelga del personal.</p></div>
        <div className="hero-note"><span className="pulse"></span><div><strong>Consulta por turnos</strong><small>La información oficial puede cambiar a lo largo del día.</small></div></div>
      </div>
    </header>

    <section className="content">
      <div className="toolbar">
        <div><p className="section-kicker">ESTADO DEL SERVICIO</p><h2>Disponibilidad de hoy</h2></div>
        <button className="refresh" onClick={() => load(turn)} disabled={loading}><span className={loading ? 'spin' : ''}>↻</span> Actualizar</button>
      </div>

      {loading && <div className="notice">Consultando la página oficial del Ayuntamiento…</div>}
      {error && <div className="error"><strong>No se ha podido actualizar la información.</strong><p>{error}</p><button onClick={() => load(turn)}>Volver a intentar</button><a href="https://ajuntament.barcelona.cat/biblioteques/es/noticias/bibliotecas-abiertas-40677" target="_blank" rel="noreferrer">Consultar el listado oficial ↗</a></div>}

      {data && <>
        <div className="stats">
          <article className="stat open-stat"><span>APARECEN ABIERTAS</span><strong>{openCount}</strong><small>en el turno consultado</small></article>
          <article className="stat"><span>SIN CONFIRMAR</span><strong>{unknownCount}</strong><small>no figuran como abiertas</small></article>
          <article className="stat"><span>CIERRE POR OBRAS</span><strong>{worksCount}</strong><small>según aviso publicado</small></article>
        </div>
        <div className="source-meta"><span>Actualización oficial: <b>{data.updatedAt || 'No indicada'}</b></span><span>Consulta realizada: {new Date(data.fetchedAt).toLocaleString('es-ES')}</span></div>

        <div className="filters">
          <div className="turn-switch" role="group" aria-label="Turno"><button className={turn==='auto'?'active':''} onClick={()=>setTurn('auto')}>Actual</button><button className={turn==='mañana'?'active':''} onClick={()=>setTurn('mañana')}>Mañana</button><button className={turn==='tarde'?'active':''} onClick={()=>setTurn('tarde')}>Tarde</button></div>
          <div className="filter-fields"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar biblioteca…" aria-label="Buscar biblioteca"/><select value={district} onChange={e=>setDistrict(e.target.value)} aria-label="Filtrar por distrito">{DISTRICTS.map(d=><option key={d}>{d}</option>)}</select></div>
        </div>
        <div className="list-heading"><div><h3>Bibliotecas</h3><span>{rows.length} resultados</span></div><label className="toggle"><input type="checkbox" checked={showAll} onChange={e=>setShowAll(e.target.checked)}/><span className="toggle-ui"></span> Mostrar todas</label></div>
        <div className="library-list">
          {rows.map((item,i)=><article className="library" key={`${item.name}-${i}`}>
            <div className={`status-dot ${item.status}`}></div><div className="library-info"><strong>{item.name}</strong><small>{item.district}</small>{item.note && <small className="note">{item.note}</small>}</div>
            <span className={`status-label ${item.status}`}>{item.status==='open'?'Abierta':item.status==='works'?'Cerrada por obras':'Sin confirmar'}</span>
          </article>)}
          {rows.length===0 && <div className="empty">No hay resultados con esos filtros.</div>}
        </div>
        <div className="disclaimer"><strong>Importante:</strong> «Sin confirmar» no significa necesariamente «cerrada por huelga». La ausencia en el listado de abiertas no permite conocer por sí sola el motivo del cierre. Comprueba la información antes de desplazarte.</div>
        <div className="source-card"><div><span className="section-kicker">FUENTE OFICIAL</span><strong>Biblioteques de Barcelona · Bibliotecas abiertas</strong><small>El listado se consulta directamente en la web municipal.</small></div><a href={data.sourceUrl} target="_blank" rel="noreferrer">Ver fuente ↗</a></div>
      </>}
      <footer><span>Proyecto independiente y no oficial.</span><span>Los cambios dependen de la actualización municipal.</span></footer>
    </section>
  </main>;
}

createRoot(document.getElementById('root')).render(<App/>);

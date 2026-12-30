import { load } from 'cheerio';

const DIRECTORY_URL = 'https://ajuntament.barcelona.cat/biblioteques/es/bibliotecas';
const STATUS_URL = 'https://ajuntament.barcelona.cat/biblioteques/es/noticias/bibliotecas-abiertas-40677';
const WORKS = [
  { pattern: /el carmel\s*[-–]\s*juan mars[eé]/i, start: '2026-12-21', end: '2027-01-10', note: 'Cerrada por obras de mantenimiento (aviso municipal: 21/12/2026–10/01/2027).' },
  { pattern: /trinitat vella\s*[-–]\s*jos[eé] barbero/i, start: '2026-12-21', end: '2027-01-10', note: 'Cerrada por obras de mantenimiento durante el periodo indicado por el Ayuntamiento.' }
];
const DISTRICTS = ['Ciutat Vella','Eixample','Sants-Montjuïc','Les Corts','Sarrià-Sant Gervasi','Gràcia','Horta-Guinardó','Nou Barris','Sant Andreu','Sant Martí'];
const clean = s => (s || '').replace(/\s+/g,' ').replace(/^Biblioteca\s+/i,'').trim();
const norm = s => clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[–—]/g,'-').replace(/[^a-z0-9]+/g,' ').trim();
const fetchHtml = async url => {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BibliotecaStatusBot/1.0)' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`La web municipal respondió con el código ${r.status}.`);
  return await r.text();
};

function extractLibraries(html) {
  const $ = load(html);
  const found = new Map();
  // El directorio municipal incluye los nombres de las 41 bibliotecas y sus enlaces individuales.
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const label = clean($(el).text());
    if (!/biblioteca/i.test(label) || label.length < 8 || label.length > 130) return;
    if (!/\/bib[a-z0-9-]+|\/bibliotecas\//i.test(href)) return;
    const name = label.replace(/^Biblioteca\s+/i,'').trim();
    if (name) found.set(norm(name), { name, url: new URL(href, DIRECTORY_URL).href, district: '' });
  });
  // Segundo intento: encabezados o títulos de tarjetas del propio directorio.
  $('h2,h3,h4,[class*=title],[class*=titulo]').each((_, el) => {
    const label = clean($(el).text());
    if (/biblioteca/i.test(label) && label.length < 130) {
      const name = label.replace(/^Biblioteca\s+/i,'').trim();
      if (name) found.set(norm(name), { name, url: '', district: '' });
    }
  });
  // Asigna distrito a partir del orden de secciones del directorio, cuando el HTML lo expone.
  let currentDistrict = '';
  $('h2,h3,h4,a[href]').each((_, el) => {
    const t = $(el).text().trim();
    if (DISTRICTS.includes(t)) { currentDistrict = t; return; }
    const label = clean(t);
    if (/biblioteca/i.test(label)) {
      const n = norm(label.replace(/^Biblioteca\s+/i,''));
      if (found.has(n) && currentDistrict) found.get(n).district = currentDistrict;
    }
  });
  return [...found.values()];
}

function parseStatus(html) {
  const $ = load(html);
  const text = $('body').text().replace(/\u00a0/g,' ').replace(/\r/g,'');
  const upper = text.toLocaleUpperCase('es');
  const dateMatch = text.match(/(LUNES|MARTES|MIÉRCOLES|JUEVES|VIERNES|SÁBADO|DOMINGO)[^\n]{0,50}\n/i);
  const updateMatch = text.match(/(?:Informaci[oó]n|Informaci[oó]ó)\s+actualizada\s+a\s+las\s+([0-2]?\d[:.]\d{2})\s*h/i) || text.match(/actualitzada\s+a\s+les\s+([0-2]?\d[:.]\d{2})\s*h/i);
  const day = dateMatch ? dateMatch[0].trim() : '';
  const blocks = [];
  const regex = /(?:ESTA|A\s+quest)\s+(MAÑANA|TARDE|MATÍ|TARDA)[\s\S]{0,80}?hay abiertas las bibliotecas:|(?:ESTA|A\s+quest)\s+(MAÑANA|TARDE|MATÍ|TARDA)[\s\S]{0,80}?obertes les biblioteques:/gi;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const start = match.index + match[0].length;
    const tail = text.slice(start, start + 6500);
    const next = tail.search(/(?:Informaci[oó]|Informaci[oó]ó)n\s+actualizada|Informaci[oó]ó\s+actualitzada|Consulteu els horaris/i);
    const block = next >= 0 ? tail.slice(0,next) : tail;
    const turnText = (match[1] || match[2] || '').toLowerCase();
    const turn = /tarde|tarda/.test(turnText) ? 'tarde' : 'mañana';
    const names = block.split('\n').map(x=>x.trim()).filter(x=>/^B\.?\s+/i.test(x)).map(x=>x.replace(/^B\.?\s+/i,'').replace(/[.;]+$/,'').trim());
    blocks.push({ turn, names });
  }
  // Alternativa tolerante para la maquetación habitual del artículo municipal.
  if (!blocks.length) {
    const lines = text.split('\n').map(x=>x.trim()).filter(Boolean);
    let active = false, turn = 'mañana', names = [];
    for (const line of lines) {
      if (/esta\s+mañana|aquest\s+mat[ií]/i.test(line)) { active=true; turn='mañana'; names=[]; continue; }
      if (/esta\s+tarde|aquest\s+tarda/i.test(line)) { if(names.length) blocks.push({turn,names}); active=true; turn='tarde'; names=[]; continue; }
      if (active && /^B\.?\s+/i.test(line)) names.push(line.replace(/^B\.?\s+/i,'').trim());
      if (active && /informaci[oó].*actualiz|informaci[oó].*actualitz/i.test(line)) { blocks.push({turn,names}); active=false; }
    }
    if (active && names.length) blocks.push({turn,names});
  }
  const currentHour = Number(new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
  const suggestedTurn = currentHour >= 15 ? 'tarde' : 'mañana';
  return { day, updatedAt: updateMatch ? updateMatch[1].replace('.',':') : '', blocks, suggestedTurn, rawText: upper.slice(0,200) };
}

function matchOpen(library, names) {
  const n = norm(library.name);
  return names.some(x => {
    const candidate = norm(x);
    return candidate === n || candidate.includes(n) || n.includes(candidate) || (n.length > 12 && candidate.includes(n.slice(0,18)));
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control','s-maxage=120, stale-while-revalidate=300');
  res.setHeader('Access-Control-Allow-Origin','*');
  if (req.method !== 'GET') return res.status(405).json({error:'Método no permitido.'});
  try {
    const [directoryHtml, statusHtml] = await Promise.all([fetchHtml(DIRECTORY_URL), fetchHtml(STATUS_URL)]);
    const libraries = extractLibraries(directoryHtml);
    if (!libraries.length) throw new Error('No se ha podido leer el directorio de bibliotecas. La web municipal puede haber cambiado su estructura.');
    const status = parseStatus(statusHtml);
    const requestedTurn = ['mañana','tarde'].includes(String(req.query?.turn || '').toLowerCase()) ? String(req.query.turn).toLowerCase() : status.suggestedTurn;
    const selected = status.blocks.filter(b=>b.turn===requestedTurn);
    const openNames = selected.flatMap(b=>b.names);
    const result = libraries.map(lib => {
      const today = new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Madrid'});
      const works = WORKS.find(w=>w.pattern.test(lib.name) && today >= w.start && today <= w.end);
      const isOpen = matchOpen(lib, openNames);
      return { ...lib, status: works ? 'works' : isOpen ? 'open' : 'unknown', note: works?.note || '' };
    }).sort((a,b)=>a.district.localeCompare(b.district,'es') || a.name.localeCompare(b.name,'es'));
    return res.status(200).json({ libraries: result, total: result.length, openCount: result.filter(x=>x.status==='open').length, turn: requestedTurn, suggestedTurn: status.suggestedTurn, updatedAt: status.updatedAt ? `${status.day} · ${status.updatedAt} h` : status.day || 'No indicada por la fuente', fetchedAt: new Date().toISOString(), sourceUrl: STATUS_URL, directoryUrl: DIRECTORY_URL, sourceNote: 'Las bibliotecas que no aparecen en el listado de abiertas se muestran como sin confirmar; no se presupone que el motivo sea la huelga.' });
  } catch (error) {
    return res.status(502).json({error: error.message || 'Error consultando las fuentes oficiales.'});
  }
}

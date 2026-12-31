// /miners: pick a miner, ask it a question, show the answer. Calls the same endpoints Telegraph's node calls.
const data = JSON.parse(document.getElementById('m-data').textContent);
const $ = (id) => document.getElementById(id);
const list = [...document.querySelectorAll('.mlist a')], pick = $('m-pick'), form = $('m-form'), box = $('m-q'), out = $('m-out'), go = $('m-go');
const byId = (id) => data.find((m) => String(m.id) === String(id));
let cur = byId(location.hash.slice(1)) || byId(form.dataset.id) || data[0], turn = 0;

function show(m, keepText) {
  cur = m;
  $('m-id').textContent = `Telegraph miner ${m.id} · ${m.intent}`;
  $('m-name').textContent = m.name; $('m-what').textContent = m.what; $('m-src').textContent = `Reads: ${m.source}.`;
  $('m-ex').replaceChildren(...m.examples.map(([label, q]) => { const a = document.createElement('a'); a.href = `/miners?m=${m.id}&question=${encodeURIComponent(q)}`; a.dataset.q = q; a.textContent = label; return a; }));
  form.action = `/miner/${m.path}`; form.dataset.id = m.id; pick.value = m.id;
  for (const a of list) { if (a.dataset.id === String(m.id)) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
  if (!keepText) { box.value = ''; out.hidden = true; }
  history.replaceState(null, '', `#${m.id}`);
}

// "SLA NOT MET: the service ..." -> the verdict in front, the working after it
function split(a) {
  const m = /^(.{6,150}?[.:])\s+(?=\S)/.exec(a);
  return m && a.length > m[0].length + 20 ? [m[1], a.slice(m[0].length)] : [a, ''];
}

async function ask() {
  const q = box.value.trim(); if (!q) { box.focus(); return; }
  const mine = ++turn, m = cur, t0 = performance.now(), url = `/miner/${m.path}?question=${encodeURIComponent(q)}`;
  go.disabled = true; go.textContent = 'Asking…';
  let status = 'no answer', lead = '', rest = '', json = '';
  try {
    const r = await fetch(url, { headers: { accept: 'application/json' } }), text = await r.text(); let j = null;
    try { j = JSON.parse(text); } catch { /* not JSON: shown as it came */ }
    if (r.ok && j) { [lead, rest] = split(String(j.answer || j.summary || 'The miner sent no answer text; the full JSON is below.')); status = String(j.status || j.verdict || j.code || 'answered').replace(/_/g, ' ').toLowerCase(); json = JSON.stringify(j, null, 2); }
    else { lead = `The miner did not answer this time (HTTP ${r.status}).`; rest = 'Nothing is wrong with your question. Ask again in a moment.'; json = text.slice(0, 2000); }
  } catch { lead = 'The request did not reach the server.'; rest = 'Check the connection and ask again.'; }
  if (mine !== turn) return;
  $('m-status').textContent = status; $('m-time').textContent = `answered in ${((performance.now() - t0) / 1000).toFixed(2)} s`;
  $('m-lead').textContent = lead; $('m-rest').textContent = rest; $('m-rest').hidden = !rest; $('m-json').textContent = json;
  $('m-curl').textContent = `curl -sG ${location.origin}/miner/${m.path} --data-urlencode "question=${q.replace(/(["\\$`])/g, '\\$1')}"`;
  out.hidden = false; out.classList.remove('in'); void out.offsetWidth; out.classList.add('in');
  go.disabled = false; go.textContent = 'Ask the miner';
}

for (const a of list) a.addEventListener('click', (e) => { e.preventDefault(); show(byId(a.dataset.id)); box.focus({ preventScroll: true }); });
pick.addEventListener('change', () => show(byId(pick.value)));
$('m-ex').addEventListener('click', (e) => { const a = e.target.closest('a[data-q]'); if (!a) return; e.preventDefault(); box.value = a.dataset.q; ask(); });
form.addEventListener('submit', (e) => { e.preventDefault(); ask(); });
box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); ask(); } });
window.addEventListener('hashchange', () => { const m = byId(location.hash.slice(1)); if (m && m !== cur) show(m); });

show(cur, true);
if (box.value.trim()) ask();

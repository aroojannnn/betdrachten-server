const state = {
  screen: 'loading', // loading | login | app
  loginMode: 'login', // login | register
  user: null, // {username, balance, isAdmin}
  tab: 'matches',
  matches: [],
  bets: [],
  leaderboard: [],
  selectedPick: {},
  error: '',
  addMatch: { home:'', away:'', date:'', oddsHome:'', oddsDraw:'', oddsAway:'' }
};

function escapeHtml(s){
  return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

async function api(method, url, body){
  const res = await fetch(url, {
    method,
    headers: {'Content-Type':'application/json'},
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(()=>({}));
  if(!res.ok) throw new Error(json.error || 'Er ging iets mis.');
  return json;
}

function render(){
  const root = document.getElementById('root');
  if(state.screen === 'loading'){
    root.innerHTML = `<div class="loading">De pot wordt geteld...</div>`;
    return;
  }
  if(state.screen === 'login'){
    root.innerHTML = `
      <div class="login-screen">
        <div class="ball">⚽</div>
        <h1>Betdrachten</h1>
        <p>Gok voor de lol tegen je vrienden op voetbal. Geen echt geld, alleen eer &amp; virtuele knikkers.</p>
        <div class="login-card">
          <div class="login-tabs">
            <div class="lt ${state.loginMode==='login'?'active':''}" data-mode="login">Inloggen</div>
            <div class="lt ${state.loginMode==='register'?'active':''}" data-mode="register">Account maken</div>
          </div>
          <label class="field-label">Gebruikersnaam</label>
          <input type="text" id="username-input" maxlength="20" autocomplete="username" />
          <label class="field-label">Wachtwoord</label>
          <input type="password" id="password-input" autocomplete="${state.loginMode==='login'?'current-password':'new-password'}" />
          <button class="btn" id="submit-btn">${state.loginMode==='login' ? 'Inloggen' : 'Account maken'}</button>
          ${state.error ? `<div class="error-box">${escapeHtml(state.error)}</div>` : ''}
        </div>
        <div class="hint">${state.loginMode==='register' ? `Wachtwoord: minimaal 6 tekens. Je krijgt 1000 startpunten.<br/>De eerste die zich aanmeldt wordt automatisch beheerder.` : 'Log in met je bestaande account.'}</div>
      </div>
    `;
    document.querySelectorAll('.lt').forEach(el=>{
      el.onclick = ()=>{ state.loginMode = el.dataset.mode; state.error=''; render(); };
    });
    document.getElementById('submit-btn').onclick = handleAuth;
    document.getElementById('password-input').addEventListener('keydown', e=>{ if(e.key==='Enter') handleAuth(); });
    return;
  }

  root.innerHTML = `
    <div class="wrap">
      <div class="board">
        <h1>Betdrachten</h1>
        <div class="sub">Voor de fun &middot; geen echt geld</div>
        <div class="userbar">
          <div class="name">👤 ${escapeHtml(state.user.username)} ${state.user.isAdmin ? '⭐' : ''}</div>
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="balance">${state.user.balance}<small>punten</small></div>
            <button class="logout" id="logout-btn">Uitloggen</button>
          </div>
        </div>
      </div>
      <div class="tabs">
        <div class="tab ${state.tab==='matches'?'active':''}" data-tab="matches">Wedstrijden</div>
        <div class="tab ${state.tab==='mybets'?'active':''}" data-tab="mybets">Mijn inzetten</div>
        <div class="tab ${state.tab==='leaderboard'?'active':''}" data-tab="leaderboard">Klassement</div>
        ${state.user.isAdmin ? `<div class="tab ${state.tab==='admin'?'active':''}" data-tab="admin">Beheer</div>` : ''}
      </div>
      <div class="content" id="content"></div>
    </div>
  `;
  document.getElementById('logout-btn').onclick = handleLogout;
  document.querySelectorAll('.tab').forEach(el=>{
    el.onclick = ()=>{ state.tab = el.dataset.tab; renderContent(); };
  });
  renderContent();
}

async function renderContent(){
  const el = document.getElementById('content');
  if(state.tab === 'matches'){ await refreshMatches(); renderMatches(el); }
  else if(state.tab === 'mybets'){ await refreshBets(); renderMyBets(el); }
  else if(state.tab === 'leaderboard'){ await refreshLeaderboard(); renderLeaderboard(el); }
  else if(state.tab === 'admin'){ await refreshMatches(); renderAdmin(el); }
}

async function refreshMatches(){ state.matches = await api('GET', '/api/matches'); }
async function refreshBets(){ state.bets = await api('GET', '/api/bets/mine'); }
async function refreshLeaderboard(){ state.leaderboard = await api('GET', '/api/leaderboard'); }

function renderMatches(el){
  if(state.matches.length === 0){ el.innerHTML = `<div class="empty">Nog geen wedstrijden.</div>`; return; }
  el.innerHTML = state.matches.map(m=>{
    const openPill = m.status==='open' ? `<span class="status-pill open">Open</span>` : `<span class="status-pill finished">Afgelopen</span>`;
    const sel = state.selectedPick[m.id];
    const picksHtml = m.status==='open' ? `
      <div class="picks">
        <div class="pick ${sel==='home'?'selected':''}" data-match="${m.id}" data-pick="home"><div class="lbl">${escapeHtml(m.home)}</div><div class="odd">${m.oddsHome.toFixed(2)}</div></div>
        <div class="pick ${sel==='draw'?'selected':''}" data-match="${m.id}" data-pick="draw"><div class="lbl">Gelijk</div><div class="odd">${m.oddsDraw.toFixed(2)}</div></div>
        <div class="pick ${sel==='away'?'selected':''}" data-match="${m.id}" data-pick="away"><div class="lbl">${escapeHtml(m.away)}</div><div class="odd">${m.oddsAway.toFixed(2)}</div></div>
      </div>
      ${sel ? `
        <div class="stake-row">
          <input type="number" min="1" placeholder="Inzet" id="stake-${m.id}" />
          <button class="btn" data-place="${m.id}">Inzetten</button>
        </div>
      ` : ''}
    ` : `
      <div class="picks">
        <div class="pick ${m.result==='home'?'won':'lost'}"><div class="lbl">${escapeHtml(m.home)}</div><div class="odd">${m.oddsHome.toFixed(2)}</div></div>
        <div class="pick ${m.result==='draw'?'won':'lost'}"><div class="lbl">Gelijk</div><div class="odd">${m.oddsDraw.toFixed(2)}</div></div>
        <div class="pick ${m.result==='away'?'won':'lost'}"><div class="lbl">${escapeHtml(m.away)}</div><div class="odd">${m.oddsAway.toFixed(2)}</div></div>
      </div>
    `;
    return `<div class="match"><div class="date">${escapeHtml(m.date)} ${openPill}</div><div class="teams"><span>${escapeHtml(m.home)}</span><span class="vs">vs</span><span>${escapeHtml(m.away)}</span></div>${picksHtml}</div>`;
  }).join('');

  el.querySelectorAll('.pick[data-pick]').forEach(p=>{
    p.onclick = ()=>{
      const mid = p.dataset.match;
      state.selectedPick[mid] = state.selectedPick[mid] === p.dataset.pick ? null : p.dataset.pick;
      renderMatches(el);
    };
  });
  el.querySelectorAll('[data-place]').forEach(btn=>{
    btn.onclick = ()=> placeBet(btn.dataset.place);
  });
}

async function placeBet(matchId){
  const pick = state.selectedPick[matchId];
  const stakeInput = document.getElementById(`stake-${matchId}`);
  const stake = parseInt(stakeInput.value, 10);
  if(!pick || !stake || stake <= 0) return;
  try{
    const result = await api('POST', '/api/bets', { matchId, pick, stake });
    state.user.balance = result.balance;
    state.selectedPick[matchId] = null;
    render();
  }catch(e){
    stakeInput.style.borderColor = 'var(--lose)';
    alert(e.message);
  }
}

function renderMyBets(el){
  const mine = [...state.bets].sort((a,b)=>b.ts-a.ts);
  if(mine.length === 0){ el.innerHTML = `<div class="empty">Je hebt nog geen inzetten geplaatst.</div>`; return; }
  el.innerHTML = mine.map(b=>{
    const match = state.matches.find(m=>m.id===b.matchId);
    const pickLabel = b.pick==='home' ? match?.home : b.pick==='draw' ? 'Gelijk' : match?.away;
    let outcomeHtml, outcomeClass;
    if(!b.settled){ outcomeHtml='In afwachting'; outcomeClass='pending'; }
    else if(b.won){ outcomeHtml=`+${b.payout}`; outcomeClass='won'; }
    else { outcomeHtml=`-${b.stake}`; outcomeClass='lost'; }
    return `<div class="bet-row"><div class="left"><div class="match-name">${escapeHtml(match ? match.home+' vs '+match.away : '?')}</div><div class="pick-info">Inzet op ${escapeHtml(pickLabel||'?')} @ ${b.odds.toFixed(2)}</div></div><div class="right"><div class="stake">${b.stake} punten</div><div class="outcome ${outcomeClass}">${outcomeHtml}</div></div></div>`;
  }).join('');
}

function renderLeaderboard(el){
  if(state.leaderboard.length === 0){ el.innerHTML = `<div class="empty">Nog niemand meegedaan.</div>`; return; }
  el.innerHTML = state.leaderboard.map((r,i)=>`
    <div class="lb-row">
      <div class="lb-rank ${i===0?'gold':''}">${i+1}</div>
      <div class="lb-name">${escapeHtml(r.username)} ${r.username===state.user.username?'<span class="lb-you">(jij)</span>':''}</div>
      <div class="lb-balance">${r.balance}</div>
    </div>
  `).join('');
}

function renderAdmin(el){
  const openMatches = state.matches.filter(m=>m.status==='open');
  el.innerHTML = `
    <div class="section-title">Live wedstrijden ophalen</div>
    <div class="add-match-card">
      <p style="margin:0 0 10px;font-size:12px;color:var(--chalk-dim);">Werkt alleen als er een ODDS_API_KEY is ingesteld op de server (zie .env.example).</p>
      <button class="btn ghost" id="refresh-live-btn">Ververs live wedstrijden</button>
      <div id="refresh-status"></div>
    </div>

    <div class="section-title">Nieuwe wedstrijd toevoegen</div>
    <div class="add-match-card">
      <div class="row">
        <div class="field"><label>Thuisploeg</label><input type="text" id="am-home"></div>
        <div class="field"><label>Uitploeg</label><input type="text" id="am-away"></div>
      </div>
      <div class="row"><div class="field"><label>Datum / tijd</label><input type="text" id="am-date" placeholder="Za 30 aug, 16:00"></div></div>
      <div class="row">
        <div class="field"><label>Odds thuis</label><input type="number" step="0.01" id="am-oh"></div>
        <div class="field"><label>Odds gelijk</label><input type="number" step="0.01" id="am-od"></div>
        <div class="field"><label>Odds uit</label><input type="number" step="0.01" id="am-oa"></div>
      </div>
      <button class="btn" id="add-match-btn">Wedstrijd toevoegen</button>
      <div id="add-match-error"></div>
    </div>

    <div class="section-title">Uitslag invoeren</div>
    ${openMatches.length===0 ? `<div class="empty">Geen open wedstrijden.</div>` : openMatches.map(m=>`
      <div class="admin-match">
        <div class="teams">${escapeHtml(m.home)} vs ${escapeHtml(m.away)}</div>
        <div class="result-btns">
          <button class="btn ghost" data-resolve="${m.id}" data-result="home">${escapeHtml(m.home)} wint</button>
          <button class="btn ghost" data-resolve="${m.id}" data-result="draw">Gelijk</button>
          <button class="btn ghost" data-resolve="${m.id}" data-result="away">${escapeHtml(m.away)} wint</button>
        </div>
      </div>
    `).join('')}
  `;
  document.getElementById('add-match-btn').onclick = addMatch;
  document.getElementById('refresh-live-btn').onclick = refreshLive;
  el.querySelectorAll('[data-resolve]').forEach(btn=>{
    btn.onclick = ()=> resolveMatch(btn.dataset.resolve, btn.dataset.result);
  });
}

async function addMatch(){
  const home = document.getElementById('am-home').value.trim();
  const away = document.getElementById('am-away').value.trim();
  const date = document.getElementById('am-date').value.trim();
  const oddsHome = document.getElementById('am-oh').value;
  const oddsDraw = document.getElementById('am-od').value;
  const oddsAway = document.getElementById('am-oa').value;
  try{
    await api('POST', '/api/matches', { home, away, date, oddsHome, oddsDraw, oddsAway });
    await refreshMatches();
    renderAdmin(document.getElementById('content'));
  }catch(e){
    document.getElementById('add-match-error').innerHTML = `<div class="error-box">${escapeHtml(e.message)}</div>`;
  }
}

async function refreshLive(){
  const statusEl = document.getElementById('refresh-status');
  statusEl.innerHTML = `<div class="hint">Bezig met ophalen...</div>`;
  try{
    const result = await api('POST', '/api/matches/refresh-live');
    statusEl.innerHTML = `<div class="hint">${result.added} nieuwe wedstrijd(en) toegevoegd van de ${result.total} gevonden.</div>`;
    await refreshMatches();
    renderAdmin(document.getElementById('content'));
  }catch(e){
    statusEl.innerHTML = `<div class="error-box">${escapeHtml(e.message)}</div>`;
  }
}

async function resolveMatch(matchId, result){
  try{
    await api('POST', `/api/matches/${matchId}/resolve`, { result });
    await refreshMatches();
    renderAdmin(document.getElementById('content'));
  }catch(e){
    alert(e.message);
  }
}

async function handleAuth(){
  const username = document.getElementById('username-input').value.trim();
  const password = document.getElementById('password-input').value;
  if(!username || !password){ state.error = 'Vul beide velden in.'; render(); return; }
  try{
    const url = state.loginMode === 'login' ? '/api/login' : '/api/register';
    const user = await api('POST', url, { username, password });
    state.user = user;
    state.error = '';
    state.screen = 'app';
    render();
  }catch(e){
    state.error = e.message;
    render();
  }
}

async function handleLogout(){
  await api('POST', '/api/logout');
  state.user = null;
  state.screen = 'login';
  render();
}

async function init(){
  render();
  try{
    const user = await api('GET', '/api/me');
    state.user = user;
    state.screen = 'app';
  }catch(e){
    state.screen = 'login';
  }
  render();
}

init();

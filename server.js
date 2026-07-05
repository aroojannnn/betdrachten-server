// Betdrachten server - gok voor de fun met vrienden op voetbal.
// Virtuele punten, geen echt geld. Geen gokvergunning nodig omdat er geen
// echte waarde wordt in- of uitbetaald.

try { require('dotenv').config(); } catch (e) { /* dotenv optioneel, env vars werken ook zonder */ }

const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const db = require('./db');
const odds = require('./odds');

const app = express();
const PORT = process.env.PORT || 3000;

let data = db.load();
function persist() { db.save(data); }

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: process.env.SESSION_SECRET || 'verander-dit-in-iets-geheims',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 * 30 } // 30 dagen
}));

function requireAuth(req, res, next) {
  if (!req.session.username || !data.users[req.session.username]) {
    return res.status(401).json({ error: 'Niet ingelogd.' });
  }
  next();
}

function requireAdmin(req, res, next) {
  const user = data.users[req.session.username];
  if (!user || !user.isAdmin) {
    return res.status(403).json({ error: 'Alleen voor beheerders.' });
  }
  next();
}

// ---------- AUTH ----------

app.post('/api/register', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password || username.length < 2 || password.length < 6) {
    return res.status(400).json({ error: 'Gebruikersnaam min. 2 tekens, wachtwoord min. 6 tekens.' });
  }
  if (data.users[username]) {
    return res.status(400).json({ error: 'Deze gebruikersnaam bestaat al.' });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const isFirstUser = Object.keys(data.users).length === 0;
  data.users[username] = {
    passwordHash,
    balance: db.STARTING_BALANCE,
    isAdmin: isFirstUser // eerste account wordt automatisch beheerder
  };
  persist();
  req.session.username = username;
  res.json({ username, balance: data.users[username].balance, isAdmin: data.users[username].isAdmin });
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body || {};
  const user = data.users[username];
  if (!user) return res.status(400).json({ error: 'Onbekende gebruikersnaam.' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(400).json({ error: 'Onjuist wachtwoord.' });
  req.session.username = username;
  res.json({ username, balance: user.balance, isAdmin: !!user.isAdmin });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/me', (req, res) => {
  const user = data.users[req.session.username];
  if (!user) return res.status(401).json({ error: 'Niet ingelogd.' });
  res.json({ username: req.session.username, balance: user.balance, isAdmin: !!user.isAdmin });
});

// ---------- MATCHES ----------

app.get('/api/matches', requireAuth, (req, res) => {
  res.json(data.matches);
});

app.post('/api/matches', requireAuth, requireAdmin, (req, res) => {
  const { home, away, date, oddsHome, oddsDraw, oddsAway } = req.body || {};
  if (!home || !away || !date || !oddsHome || !oddsDraw || !oddsAway) {
    return res.status(400).json({ error: 'Vul alle velden in.' });
  }
  const match = {
    id: 'm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
    home, away, date,
    oddsHome: parseFloat(oddsHome), oddsDraw: parseFloat(oddsDraw), oddsAway: parseFloat(oddsAway),
    status: 'open', result: null
  };
  data.matches.push(match);
  persist();
  res.json(match);
});

app.post('/api/matches/:id/resolve', requireAuth, requireAdmin, (req, res) => {
  const { result } = req.body || {};
  if (!['home', 'draw', 'away'].includes(result)) {
    return res.status(400).json({ error: 'Ongeldige uitslag.' });
  }
  const match = data.matches.find(m => m.id === req.params.id);
  if (!match) return res.status(404).json({ error: 'Wedstrijd niet gevonden.' });
  if (match.status !== 'open') return res.status(400).json({ error: 'Wedstrijd is al afgehandeld.' });

  match.status = 'finished';
  match.result = result;

  data.bets.forEach(bet => {
    if (bet.matchId === match.id && !bet.settled) {
      bet.settled = true;
      bet.won = bet.pick === result;
      if (bet.won) {
        bet.payout = Math.round(bet.stake * bet.odds);
        if (data.users[bet.username]) {
          data.users[bet.username].balance += bet.payout;
        }
      }
    }
  });

  persist();
  res.json({ match, bets: data.bets.filter(b => b.matchId === match.id) });
});

// Probeer live odds op te halen (alleen actief als ODDS_API_KEY is ingesteld)
app.post('/api/matches/refresh-live', requireAuth, requireAdmin, async (req, res) => {
  if (!odds.isEnabled()) {
    return res.status(400).json({ error: 'Geen ODDS_API_KEY ingesteld. Vul admin-dashboard handmatig, of zet een key in .env (zie .env.example).' });
  }
  const result = await odds.fetchLiveOdds();
  if (result.error) return res.status(502).json({ error: result.error });
  // Voeg alleen wedstrijden toe die nog niet bestaan (op basis van teams + datum)
  let added = 0;
  result.matches.forEach(m => {
    const exists = data.matches.some(x => x.home === m.home && x.away === m.away && x.date === m.date);
    if (!exists) { data.matches.push(m); added++; }
  });
  persist();
  res.json({ added, total: result.matches.length });
});

// ---------- BETS ----------

app.get('/api/bets/mine', requireAuth, (req, res) => {
  res.json(data.bets.filter(b => b.username === req.session.username));
});

app.post('/api/bets', requireAuth, (req, res) => {
  const { matchId, pick, stake } = req.body || {};
  const user = data.users[req.session.username];
  const match = data.matches.find(m => m.id === matchId);

  if (!match || match.status !== 'open') return res.status(400).json({ error: 'Wedstrijd is niet meer open.' });
  if (!['home', 'draw', 'away'].includes(pick)) return res.status(400).json({ error: 'Ongeldige keuze.' });
  const stakeNum = parseInt(stake, 10);
  if (!stakeNum || stakeNum <= 0) return res.status(400).json({ error: 'Ongeldige inzet.' });
  if (stakeNum > user.balance) return res.status(400).json({ error: 'Onvoldoende saldo.' });

  const oddsValue = pick === 'home' ? match.oddsHome : pick === 'draw' ? match.oddsDraw : match.oddsAway;
  const bet = {
    id: 'b_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
    username: req.session.username,
    matchId, pick, stake: stakeNum, odds: oddsValue,
    settled: false, won: null, payout: 0, ts: Date.now()
  };
  user.balance -= stakeNum;
  data.bets.push(bet);
  persist();
  res.json({ bet, balance: user.balance });
});

// ---------- LEADERBOARD ----------

app.get('/api/leaderboard', requireAuth, (req, res) => {
  const rows = Object.entries(data.users)
    .map(([username, u]) => ({ username, balance: u.balance }))
    .sort((a, b) => b.balance - a.balance);
  res.json(rows);
});

app.listen(PORT, () => {
  console.log(`Betdrachten draait op http://localhost:${PORT}`);
});

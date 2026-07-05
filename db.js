const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'data', 'data.json');
const STARTING_BALANCE = 1000;

const SEED_MATCHES = [
  { id: "m1", home: "Arsenal", away: "Coventry City", date: "Vr 21 aug, 21:00", oddsHome: 1.16, oddsDraw: 7.79, oddsAway: 16.67, status: "open", result: null },
  { id: "m2", home: "Hull City", away: "Manchester United", date: "Za 22 aug, 13:30", oddsHome: 7.09, oddsDraw: 4.80, oddsAway: 1.42, status: "open", result: null },
  { id: "m3", home: "Everton", away: "Crystal Palace", date: "Za 22 aug, 16:00", oddsHome: 2.10, oddsDraw: 3.52, oddsAway: 3.43, status: "open", result: null },
  { id: "m4", home: "Ipswich Town", away: "Sunderland", date: "Za 22 aug, 16:00", oddsHome: 2.71, oddsDraw: 3.33, oddsAway: 2.60, status: "open", result: null },
  { id: "m5", home: "Nottingham Forest", away: "Leeds United", date: "Za 22 aug, 16:00", oddsHome: 2.22, oddsDraw: 3.51, oddsAway: 3.16, status: "open", result: null },
  { id: "m6", home: "Brentford", away: "Tottenham Hotspur", date: "Za 22 aug, 18:30", oddsHome: 2.53, oddsDraw: 3.61, oddsAway: 2.62, status: "open", result: null },
  { id: "m7", home: "Brighton", away: "Aston Villa", date: "Zo 23 aug, 15:00", oddsHome: 2.28, oddsDraw: 3.70, oddsAway: 2.91, status: "open", result: null },
  { id: "m8", home: "Manchester City", away: "Bournemouth", date: "Zo 23 aug, 15:00", oddsHome: 1.46, oddsDraw: 5.05, oddsAway: 5.83, status: "open", result: null },
  { id: "m9", home: "Newcastle United", away: "Liverpool", date: "Zo 23 aug, 17:30", oddsHome: 2.89, oddsDraw: 3.91, oddsAway: 2.22, status: "open", result: null },
  { id: "m10", home: "Fulham", away: "Chelsea", date: "Ma 24 aug, 21:00", oddsHome: 3.07, oddsDraw: 3.68, oddsAway: 2.19, status: "open", result: null }
];

function defaultData() {
  return {
    users: {},     // username -> { passwordHash, balance, isAdmin }
    matches: JSON.parse(JSON.stringify(SEED_MATCHES)),
    bets: []       // { id, username, matchId, pick, stake, odds, settled, won, payout, ts }
  };
}

function load() {
  if (!fs.existsSync(DATA_FILE)) {
    const data = defaultData();
    save(data);
    return data;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    console.error('Kon data.json niet lezen, begin met lege dataset:', e.message);
    return defaultData();
  }
}

function save(data) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

module.exports = { load, save, STARTING_BALANCE };

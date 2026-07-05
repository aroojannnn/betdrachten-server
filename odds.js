// Optionele live-odds koppeling.
// Zet ODDS_API_KEY in een .env bestand (zie .env.example) om dit te activeren.
// Zonder key blijft alles gewoon handmatig via het admin-dashboard - geen probleem.

const ODDS_API_KEY = process.env.ODDS_API_KEY || '';
const SPORT = 'soccer_epl'; // Premier League op the-odds-api.com

async function fetchLiveOdds() {
  if (!ODDS_API_KEY) {
    return { enabled: false, matches: [], error: 'Geen ODDS_API_KEY ingesteld.' };
  }
  const url = `https://api.the-odds-api.com/v4/sports/${SPORT}/odds/?apiKey=${ODDS_API_KEY}&regions=eu&markets=h2h&oddsFormat=decimal`;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      return { enabled: true, matches: [], error: `API gaf status ${res.status} terug.` };
    }
    const data = await res.json();
    const matches = data.map(ev => {
      const bookmaker = ev.bookmakers && ev.bookmakers[0];
      const market = bookmaker && bookmaker.markets.find(m => m.key === 'h2h');
      const outcomes = market ? market.outcomes : [];
      const find = name => outcomes.find(o => o.name === name)?.price || null;
      return {
        id: ev.id,
        home: ev.home_team,
        away: ev.away_team,
        date: new Date(ev.commence_time).toLocaleString('nl-NL', { dateStyle: 'medium', timeStyle: 'short' }),
        oddsHome: find(ev.home_team),
        oddsDraw: find('Draw'),
        oddsAway: find(ev.away_team),
        status: 'open',
        result: null
      };
    }).filter(m => m.oddsHome && m.oddsDraw && m.oddsAway);
    return { enabled: true, matches, error: null };
  } catch (e) {
    return { enabled: true, matches: [], error: e.message };
  }
}

module.exports = { fetchLiveOdds, isEnabled: () => !!ODDS_API_KEY };

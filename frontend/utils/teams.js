// utils/teams.js
// NBA team names -> abbreviation and the code ESPN uses in its logo URLs.
// Used to turn the live feed's full team names into the same shape as the bundled data.

const TEAMS = {
  'Atlanta Hawks': ['ATL', 'atl'],
  'Boston Celtics': ['BOS', 'bos'],
  'Brooklyn Nets': ['BKN', 'bkn'],
  'Charlotte Hornets': ['CHA', 'cha'],
  'Chicago Bulls': ['CHI', 'chi'],
  'Cleveland Cavaliers': ['CLE', 'cle'],
  'Dallas Mavericks': ['DAL', 'dal'],
  'Denver Nuggets': ['DEN', 'den'],
  'Detroit Pistons': ['DET', 'det'],
  'Golden State Warriors': ['GSW', 'gs'],
  'Houston Rockets': ['HOU', 'hou'],
  'Indiana Pacers': ['IND', 'ind'],
  'Los Angeles Clippers': ['LAC', 'lac'],
  'LA Clippers': ['LAC', 'lac'],
  'Los Angeles Lakers': ['LAL', 'lal'],
  'Memphis Grizzlies': ['MEM', 'mem'],
  'Miami Heat': ['MIA', 'mia'],
  'Milwaukee Bucks': ['MIL', 'mil'],
  'Minnesota Timberwolves': ['MIN', 'min'],
  'New Orleans Pelicans': ['NOP', 'no'],
  'New York Knicks': ['NYK', 'ny'],
  'Oklahoma City Thunder': ['OKC', 'okc'],
  'Orlando Magic': ['ORL', 'orl'],
  'Philadelphia 76ers': ['PHI', 'phi'],
  'Phoenix Suns': ['PHX', 'phx'],
  'Portland Trail Blazers': ['POR', 'por'],
  'Sacramento Kings': ['SAC', 'sac'],
  'San Antonio Spurs': ['SAS', 'sa'],
  'Toronto Raptors': ['TOR', 'tor'],
  'Utah Jazz': ['UTA', 'utah'],
  'Washington Wizards': ['WAS', 'wsh'],
};

// Returns { abbr, name, logo } for a team name from the feed.
export function teamInfo(name) {
  const hit = TEAMS[name];
  if (hit) {
    return { abbr: hit[0], name, logo: `https://a.espncdn.com/i/teamlogos/nba/500/${hit[1]}.png` };
  }
  // Unknown name: use the first three letters of the last word, no logo (a badge is shown).
  const last = String(name || '?').split(' ').slice(-1)[0];
  return { abbr: last.slice(0, 3).toUpperCase(), name: String(name || 'Unknown'), logo: null };
}

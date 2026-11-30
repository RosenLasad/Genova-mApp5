const { getStore } = require("@netlify/blobs");

// Stesso swap usato in joinMatch: il guest vede sempre se stesso come Player 0 (in basso).
function swapStateForGuest(state){
  const s = JSON.parse(JSON.stringify(state));

  const p0 = s.players[0];
  const p1 = s.players[1];
  s.players[0] = p1;
  s.players[1] = p0;

  if(typeof s.attacker === "number") s.attacker = 1 - s.attacker;

  if(s.pending && typeof s.pending === "object"){
    const tmp = s.pending[0] || null;
    s.pending[0] = s.pending[1] || null;
    s.pending[1] = tmp;
  }

  return s;
}

exports.handler = async (event) => {
  try{
    if(event.httpMethod !== "GET"){
      return { statusCode: 405, body: JSON.stringify({ error: "method_not_allowed" }) };
    }

    const qs = event.queryStringParameters || {};
    const matchId = qs.matchId ? String(qs.matchId) : null;
    const playerToken = qs.playerToken ? String(qs.playerToken) : null;

    if(!matchId) return { statusCode: 400, body: JSON.stringify({ error: "missing_matchId" }) };
    if(!playerToken) return { statusCode: 401, body: JSON.stringify({ error: "missing_playerToken" }) };

if(!process.env.NETLIFY_SITE_ID || !process.env.NETLIFY_TOKEN){
  return json(500, { error:"blobs_not_configured", details:"Missing NETLIFY_SITE_ID or NETLIFY_TOKEN", reqId: rid });
}


const store = getStore({
  name: "spodesta_matches_v1",
  siteID: process.env.NETLIFY_SITE_ID,
  token: process.env.NETLIFY_TOKEN
});
    const raw = await store.get(matchId);
    if(!raw){
      return { statusCode: 404, body: JSON.stringify({ error: "match_not_found" }) };
    }

    const match = JSON.parse(raw);

    const host = match.players && match.players[0];
    const guest = match.players && match.players[1];

    let seat = null;
    if(host && host.token === playerToken) seat = 0;
    if(guest && guest.token === playerToken) seat = 1;

    if(seat === null){
      return { statusCode: 403, body: JSON.stringify({ error: "invalid_token" }) };
    }

    const connected = { host: !!host, guest: !!guest };
    let viewState = match.state;

    if(seat === 1){
      viewState = swapStateForGuest(match.state);
    }

    viewState.gameMode = "ONLINE";
    viewState.matchId = matchId;
    if(typeof viewState.turnVersion !== "number") viewState.turnVersion = 0;

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        matchId,
        seat,
        connected,
        updatedAt: match.updatedAt || match.createdAt || Date.now(),
        state: viewState
      })
    };
  }catch(err){
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "server_error", details: err && err.message ? err.message : String(err) })
    };
  }
};

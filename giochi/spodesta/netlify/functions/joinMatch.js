const { getStore } = require("@netlify/blobs");

function randToken(){
  return "t_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// Per ora, per non cambiare la UI del client, il guest riceve lo stato "ribaltato"
// così vede sempre se stesso come Player 0 (in basso).
function swapStateForGuest(state){
  const s = JSON.parse(JSON.stringify(state));

  // swap players
  const p0 = s.players[0];
  const p1 = s.players[1];
  s.players[0] = p1;
  s.players[1] = p0;

  // swap attacker (0<->1)
  if(typeof s.attacker === "number") s.attacker = 1 - s.attacker;

  // swap pending 0/1
  if(s.pending && typeof s.pending === "object"){
    const tmp = s.pending[0] || null;
    s.pending[0] = s.pending[1] || null;
    s.pending[1] = tmp;
  }

  return s;
}

exports.handler = async (event) => {
  try{
    const matchId = (event.queryStringParameters && event.queryStringParameters.matchId) ? String(event.queryStringParameters.matchId) : null;
    if(!matchId){
      return { statusCode: 400, body: JSON.stringify({ error: "missing_matchId" }) };
    }

    if(event.httpMethod !== "POST" && event.httpMethod !== "GET"){
      return { statusCode: 405, body: JSON.stringify({ error: "method_not_allowed" }) };
    }

if(!process.env.NETLIFY_SITE_ID || !process.env.NETLIFY_TOKEN){
  return json(500, { error:"blobs_not_configured", details:"Missing NETLIFY_SITE_ID or NETLIFY_TOKEN", reqId: rid });
}


    const body = event.httpMethod === "POST" ? JSON.parse(event.body || "{}") : {};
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

    // Se già piena, per ora blocchiamo (niente spettatori).
    if(match.players && match.players[1]){
      return { statusCode: 409, body: JSON.stringify({ error: "match_full" }) };
    }

    const guestToken = randToken();
    match.players[1] = { token: guestToken, clientId: body.clientId || null };
    match.updatedAt = Date.now();

    // Salva match aggiornato
    await store.set(matchId, JSON.stringify(match));

    // Stato "vista guest" (swap) per mantenere UI invariata.
    const guestState = swapStateForGuest(match.state);
    guestState.gameMode = "ONLINE";
    guestState.matchId = matchId;
    if(typeof guestState.turnVersion !== "number") guestState.turnVersion = 0;

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        matchId,
        playerToken: guestToken,
        seat: 1,
        state: guestState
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

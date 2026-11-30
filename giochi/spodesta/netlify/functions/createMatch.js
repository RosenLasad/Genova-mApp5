const { getStore } = require("@netlify/blobs");

function randId(len){
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // evita caratteri ambigui
  let out = "";
  for(let i=0;i<len;i++) out += chars[Math.floor(Math.random()*chars.length)];
  return out;
}

function randToken(){
  return "t_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function getOrigin(event){
  const proto = event.headers["x-forwarded-proto"] || "https";
  const host = event.headers.host;
  return `${proto}://${host}`;
}

exports.handler = async (event) => {
  try{
    if(event.httpMethod !== "POST"){
      return { statusCode: 405, body: JSON.stringify({ error: "method_not_allowed" }) };
    }

    const body = JSON.parse(event.body || "{}");
    const state = body.state;

    if(!state || !state.players || !Array.isArray(state.players) || state.players.length !== 2){
      return { statusCode: 400, body: JSON.stringify({ error: "invalid_state" }) };
    }

    const matchId = randId(8);
    const hostToken = randToken();

    const match = {
      v: 1,
      matchId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      players: {
        0: { token: hostToken, clientId: body.clientId || null },
        1: null
      },
      state
    };

    // Normalizza qualche campo lato server (non fa male).
    match.state.gameMode = "ONLINE";
    match.state.matchId = matchId;
    if(typeof match.state.turnVersion !== "number") match.state.turnVersion = 0;

if(!process.env.NETLIFY_SITE_ID || !process.env.NETLIFY_TOKEN){
  return json(500, { error:"blobs_not_configured", details:"Missing NETLIFY_SITE_ID or NETLIFY_TOKEN", reqId: rid });
}


const store = getStore({
  name: "spodesta_matches_v1",
  siteID: process.env.NETLIFY_SITE_ID,
  token: process.env.NETLIFY_TOKEN
});
    await store.set(matchId, JSON.stringify(match));

    const origin = getOrigin(event);
    const joinUrl = `${origin}/?match=${encodeURIComponent(matchId)}`;

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        matchId,
        joinUrl,
        playerToken: hostToken,
        seat: 0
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

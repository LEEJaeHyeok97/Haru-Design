/* =====================================================================
   AI 응답을 만들어지는 대로 브라우저에 흘려보내기 (밑줄로 시작해 Vercel 경로가 되지 않는다).
   요청 본문에 stream: true 가 있으면 Claude 를 스트리밍으로 부르고, 만들어지는 JSON 글자를
   한 줄에 하나씩(NDJSON) 보낸다:  {"d":"글자 조각"} … 마지막에 {"done":결과} 또는 {"error":"…","status":n}
   첫 조각을 보내기 전에 생긴 오류는 지금처럼 보통 JSON 응답으로 돌려준다.
   stream 이 없으면(예전 app.js) 한 번에 JSON 으로 답한다.
   ===================================================================== */

// Claude 에게서 받은 글자 조각을 보낼 함수. 스트리밍을 원하지 않은 요청이면 null.
export function streamer(req, res) {
  if (req.body?.stream !== true) return null;
  return (delta) => {
    if (!res.headersSent) {
      res.writeHead(200, {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      });
    }
    res.write(JSON.stringify({ d: delta }) + '\n');
  };
}

// 마지막 답. 이미 흘려보내는 중이면 같은 줄 형식으로 끝맺는다.
export function respond(res, status, body) {
  if (res.headersSent) {
    return res.end(JSON.stringify(status >= 400 ? { error: body?.error || '답하지 못했어요.', status } : { done: body }) + '\n');
  }
  return res.status(status).json(body);
}

// onText 가 있으면 스트리밍으로 부르고, 없으면 한 번에 받는다. 끝난 메시지를 돌려준다.
export async function createMessage(client, params, onText) {
  if (!onText) return client.messages.create(params);
  const stream = client.messages.stream(params);
  stream.on('text', (delta) => onText(delta));
  return stream.finalMessage();
}

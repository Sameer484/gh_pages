// Request collector for authorised server-side-fetch testing.
//
// WHY IT EXISTS. A target feature accepts a URL and fetches it. The product
// returns only the upstream STATUS CODE to the caller, which proves a fetch
// happened and proves nothing about WHAT was sent. The outbound method was
// inferred from a 405 on a path that refuses POST; the body, the headers and
// whether a shared secret is transmitted were all unobserved.
//
// This endpoint is the other end of that fetch. It records what actually
// arrives, so an inference becomes a measurement.
//
// It is a SINK. It never redirects, never fetches anything itself, and never
// reflects attacker-controlled input into a browser-executable context.
// Scope: it is only ever named as a destination by our own test traffic.

const BUFFER = [];          // best-effort, per warm instance
const MAX = 50;
const DUMP_TOKEN = 'TTLqHsjMkXT0qZQ351I52Yx4';

function readRaw(req) {
  return new Promise((resolve) => {
    let data = '';
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(data); } };
    try {
      req.on('data', (c) => { if (data.length < 65536) data += c; });
      req.on('end', finish);
      req.on('error', finish);
      setTimeout(finish, 1000);        // never hang the fetcher
    } catch (e) { finish(); }
  });
}

export default async function handler(req, res) {
  // A dump read is not a capture. Check it first so our own reads do not
  // pollute the record we are trying to read.
  const url = new URL(req.url, 'https://placeholder.invalid');
  const dump = url.searchParams.get('dump');
  if (dump) {
    if (dump !== DUMP_TOKEN) {
      // Say nothing about whether the token exists.
      res.status(404).send('not found');
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(JSON.stringify({ count: BUFFER.length, captures: BUFFER }, null, 1));
    return;
  }

  let raw = '';
  if (req.body !== undefined && req.body !== null) {
    raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
  } else {
    raw = await readRaw(req);
  }

  const capture = {
    t: new Date().toISOString(),
    method: req.method,
    url: req.url,
    httpVersion: req.httpVersion,
    ip: req.headers['x-forwarded-for'] || null,
    headers: req.headers,
    bodyLength: raw ? raw.length : 0,
    body: raw ? raw.slice(0, 8192) : '',
  };

  // Two independent records: the runtime log survives a cold start, the
  // buffer is readable over HTTP without the dashboard. Neither alone is
  // reliable, which is why there are two.
  console.log('COLLECT ' + JSON.stringify(capture));
  BUFFER.push(capture);
  while (BUFFER.length > MAX) BUFFER.shift();

  res.setHeader('Content-Type', 'text/plain');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send('ok');
}

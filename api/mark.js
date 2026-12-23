// A fixed, non-2xx responder for authorised delivery testing.
//
// WHY. A product feature delivers to a caller-chosen URL and stores what
// comes back in a per-object error log. Whether that log keeps the upstream
// RESPONSE BODY, or only a status, decides whether the feature has a content
// channel at all. A failing response is what writes that log.
//
// It holds no state, reads nothing, and serves one constant. There is no
// dump endpoint and therefore no token: the previous fixture carried one in
// a public repository, which was a weakness recorded when it was built.
const MARK = 'SAMSEC-UPSTREAM-BODY-MARKER-4f1c9ad2 ' + 'x'.repeat(256);

export default function handler(req, res) {
  console.log('MARK-HIT ' + JSON.stringify({
    t: new Date().toISOString(), method: req.method, url: req.url,
  }));
  res.setHeader('Content-Type', 'text/plain');
  res.setHeader('Cache-Control', 'no-store');
  res.status(500).send(MARK);
}

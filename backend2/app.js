const http = require('http');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    message: 'Response from Backend Server 2',
    port: 3002,
    timestamp: new Date().toISOString(),
    path: req.url
  }));
});

server.listen(3002, '127.0.0.1', () => {
  console.log('Backend Server 2 running on http://127.0.0.1:3002');
});

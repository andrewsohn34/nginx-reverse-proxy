const http = require('http');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    message: 'Response from Backend Server 4',
    port: 3004,
    timestamp: new Date().toISOString(),
    path: req.url
  }));
});

server.listen(3004, '127.0.0.1', () => {
  console.log('Backend Server 4 running on http://127.0.0.1:3004');
});

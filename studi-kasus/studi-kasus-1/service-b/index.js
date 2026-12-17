const http = require('node:http');
const { v4: uuidv4 } = require('uuid');

const PORT = process.env.PORT || 3002;

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ service: 'service-b', id: uuidv4() }));
});

server.listen(PORT, () => {
  console.log(`Service B berjalan di http://localhost:${PORT}`);
});

const http = require('node:http');
const { v4: uuidv4 } = require('uuid');

const PORT = process.env.PORT || 3001;

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ service: 'service-a', id: uuidv4() }));
});

server.listen(PORT, () => {
  console.log(`Service A berjalan di http://localhost:${PORT}`);
});

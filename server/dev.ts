import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import app from './app.ts';

const host = '127.0.0.1';
const port = 8787;
createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method ?? 'GET';
    const headers = new Headers();
    for (let i = 0; i < incoming.rawHeaders.length; i += 2) {
      headers.append(incoming.rawHeaders[i], incoming.rawHeaders[i + 1]);
    }
    const body = method === 'GET' || method === 'HEAD' ? undefined : Readable.toWeb(incoming) as ReadableStream;
    const url = new URL('http://' + host + ':' + port);
    url.pathname = (incoming.url ?? '/').split('?')[0];
    url.search = (incoming.url ?? '/').split('?').slice(1).join('?');
    const init: RequestInit & { duplex: 'half' } = { method, headers, body, duplex: 'half' };
    const response = await app.fetch(new Request(url, init));
    outgoing.statusCode = response.status;
    response.headers.forEach((value, name) => { if (name !== 'set-cookie') outgoing.setHeader(name, value); });
    if (response.headers.has('set-cookie')) outgoing.setHeader('Set-Cookie', response.headers.getSetCookie());
    if (response.body) await pipeline(Readable.fromWeb(response.body as import("node:stream/web").ReadableStream), outgoing);
    else outgoing.end();
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500, { 'Content-Type': 'application/json' });
    outgoing.end(JSON.stringify({ error: { codigo: 'interno', mensaje: 'No se pudo procesar la solicitud' } }));
  }
}).listen(port, host, () => console.log('API local en http://' + host + ':' + port));

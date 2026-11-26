import { Hono } from 'hono';
import './config.ts';

export const app = new Hono().basePath('/api');
app.get('/salud', c => c.json({ estado: 'ok' }));

export default app;

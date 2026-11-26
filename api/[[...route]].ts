import { handle } from 'hono/vercel';
import app from '../server/app.ts';

export default { fetch: handle(app) };

import { handle } from 'hono/vercel';
import app from '../server/app.ts';

const dispatch = handle(app);

export default {
  fetch(request: Request) {
    const url = new URL(request.url);
    const rewrittenPath = url.searchParams.get('__logiclab_path');
    if (url.pathname === '/api/handler' && rewrittenPath) {
      url.pathname = '/api/' + rewrittenPath;
    }
    url.searchParams.delete('__logiclab_path');
    return dispatch(url.href === request.url ? request : new Request(url, request));
  },
};

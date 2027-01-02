import { getRequestListener } from '@hono/node-server';
import { api } from './uygulama';

export default getRequestListener(api.fetch);

import { createVercelHandler } from '../../src/server/vercel-handler.js';

export const config = { api: { bodyParser: false } };

export default createVercelHandler('/api/admin/overview');

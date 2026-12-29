import { Buffer } from 'node:buffer';
import { Readable } from 'node:stream';
import process from 'node:process';
import { handleAdminApi } from './admin-api.js';

export function createVercelHandler(path) {
  return async function handler(req, res) {
    const forwardedProto = req.headers['x-forwarded-proto'];
    const protocol = (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto || 'https')
      .split(',')[0]
      .trim();
    const forwardedHost = req.headers['x-forwarded-host'];
    const host = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost || req.headers.host;
    if (!host) throw new Error('The request host is missing.');

    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
    }

    const method = req.method || 'GET';
    const hasBody = method !== 'GET' && method !== 'HEAD';
    const request = new Request(`${protocol}://${host}${path}`, {
      method,
      headers,
      ...(hasBody ? { body: Readable.toWeb(req), duplex: 'half' } : {}),
    });
    const response = await handleAdminApi(request, process.env);

    res.statusCode = response.status;
    response.headers.forEach((value, name) => res.setHeader(name, value));
    res.end(Buffer.from(await response.arrayBuffer()));
  };
}

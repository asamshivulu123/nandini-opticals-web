import app from '../server/app.js';

/**
 * Vercel Serverless Function entrypoint wrapping the Express application.
 * Restores the original request path passed via the `__vercel_path` rewrite query parameter.
 */
export default function handler(req, res) {
  if (req.url) {
    const parsed = new URL(req.url, 'http://localhost');
    const targetPath = parsed.searchParams.get('__vercel_path');
    if (targetPath) {
      parsed.searchParams.delete('__vercel_path');
      const remainingQuery = parsed.searchParams.toString();
      req.url = remainingQuery ? `${targetPath}?${remainingQuery}` : targetPath;
    }
  }
  return app(req, res);
}

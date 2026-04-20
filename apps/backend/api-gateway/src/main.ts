import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['log', 'warn', 'error'],
  });

  const reportServiceUrl = process.env.REPORT_SERVICE_URL ?? 'http://localhost:4001';

  app.use(
    '/api',
    createProxyMiddleware({
      target: reportServiceUrl,
      changeOrigin: true,
      pathRewrite: (incomingPath) => {
        if (incomingPath.startsWith('/api/')) {
          return incomingPath;
        }
        return `/api${incomingPath}`;
      },
      on: {
        error: (err, _req, res) => {
          console.error('Proxy error:', err.message);
          const serverRes = res as import('http').ServerResponse;
          if (!serverRes.headersSent) {
            serverRes.writeHead(502, { 'Content-Type': 'application/json' });
            serverRes.end(JSON.stringify({ error: 'Bad Gateway', message: err.message }));
          }
        },
      },
    }),
  );

  const publicPath = process.env.STATIC_PATH ?? path.join(process.cwd(), 'public');
  const indexPath = path.join(publicPath, 'index.html');
  const hasBuiltSpa = fs.existsSync(indexPath);
  const viteDevUrl = process.env.GATEWAY_VITE_DEV_URL;

  if (fs.existsSync(publicPath)) {
    app.useStaticAssets(publicPath, { index: false });
  }

  if (hasBuiltSpa) {
    app.use((req: any, res: any, next: any) => {
      if (!req.path.startsWith('/api') && !req.path.startsWith('/health')) {
        res.sendFile(indexPath);
      } else {
        next();
      }
    });
  } else if (viteDevUrl) {
    const viteProxy = createProxyMiddleware({
      target: viteDevUrl,
      changeOrigin: true,
      ws: true,
    });
    app.use((req: any, res: any, next: any) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/health')) {
        return next();
      }
      return viteProxy(req, res, next);
    });
  } else {
    app.use((req: any, res: any, next: any) => {
      if (!req.path.startsWith('/api') && !req.path.startsWith('/health')) {
        res.send(
          '<html><body><h1>Report Platform</h1>' +
            '<p>Нет собранного SPA в <code>api-gateway/public</code>.</p>' +
            '<p>Локально: откройте Vite на <a href="http://localhost:5173">http://localhost:5173</a> ' +
            'или задайте в корневом <code>.env</code> ' +
            '<code>GATEWAY_VITE_DEV_URL=http://localhost:5173</code>, чтобы проксировать UI через gateway.</p>' +
            '<p>Или соберите фронт: <code>pnpm --filter=@report-platform/web build</code> и скопируйте ' +
            '<code>apps/frontend/web/dist</code> в <code>apps/backend/api-gateway/public</code>.</p>' +
            '</body></html>',
        );
      } else {
        next();
      }
    });
  }

  const port = Number(process.env.API_GATEWAY_PORT ?? 3000);
  await app.listen(port);
  console.log(`API Gateway running on port ${port}`);
  console.log(`Proxying /api/* → ${reportServiceUrl}`);
}
bootstrap();

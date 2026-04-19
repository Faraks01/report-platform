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
  if (fs.existsSync(publicPath)) {
    app.useStaticAssets(publicPath, { index: false });
  }

  app.use((req: any, res: any, next: any) => {
    if (!req.path.startsWith('/api') && !req.path.startsWith('/health')) {
      const indexPath = path.join(publicPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.send('<html><body><h1>Report Platform</h1><p>Frontend not built. Run: pnpm build</p></body></html>');
      }
    } else {
      next();
    }
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`API Gateway running on port ${port}`);
  console.log(`Proxying /api/* → ${reportServiceUrl}`);
}
bootstrap();

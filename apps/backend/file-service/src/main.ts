import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: ['log', 'warn', 'error'] });
  app.enableCors({ origin: '*' });
  const port = Number(process.env.FILE_SERVICE_PORT ?? 4002);
  await app.listen(port);
  console.log(`File service running on port ${port}`);
}
bootstrap();

import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger(AppModule.name);
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn', 'log', 'debug'],
  });
  // Behind a proxy, the client IP is in X-Forwarded-For. Trust only our own proxies: it can be faked
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 0));
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );
  await app.listen(process.env.PORT ?? 3000);
  logger.log(`🚀 Server is running on port http://localhost:${process.env.PORT ?? 3000} 🚀`);
}
void bootstrap();

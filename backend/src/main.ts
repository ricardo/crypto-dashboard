import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule, {
    logger: ['log', 'error', 'warn', 'debug', 'verbose'],
  });

  // Enable CORS for frontend communication
  app.enableCors({
    origin: '*', // For development - should be configured properly in production
    credentials: true,
  });

  const port = process.env.BACKEND_PORT || 3000;
  const host = process.env.BACKEND_HOST || '0.0.0.0';

  await app.listen(port, host);

  logger.log(`🚀 Backend server running on http://${host}:${port}`);
  logger.log(`📊 WebSocket endpoint: ws://${host}:${port}/exchange`);
  logger.log(`🔑 Finnhub API Key: ${process.env.FINNHUB_API_KEY ? '✓ Set' : '✗ Not Set'}`);
}

bootstrap();

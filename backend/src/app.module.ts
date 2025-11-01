import { Module } from '@nestjs/common';
import { DatabaseService } from './database/database.service';
import { FinnhubService } from './finnhub/finnhub.service';
import { ExchangeService } from './exchange/exchange.service';
import { ExchangeGateway } from './exchange/exchange.gateway';

@Module({
  imports: [],
  controllers: [],
  providers: [
    DatabaseService,
    FinnhubService,
    ExchangeService,
    ExchangeGateway,
  ],
})
export class AppModule {}

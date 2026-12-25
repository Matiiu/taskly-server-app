import { Global, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';

import { AppEventEmitterService } from '@/common/event-emitter.service';
import { requestContextMiddleware } from '@/common/request-context/request-context';

@Global()
@Module({
  providers: [AppEventEmitterService],
  exports: [AppEventEmitterService],
})
export class CommonModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(requestContextMiddleware).forRoutes('{*path}');
  }
}

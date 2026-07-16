import { Injectable } from '@nestjs/common';
import { PUBLIC_APP_CONFIG } from '@fullstack-saas-lab/config';
import { createSuccessResponse } from '@fullstack-saas-lab/shared';

@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello World!';
  }

  getMetadata() {
    return createSuccessResponse({
      name: PUBLIC_APP_CONFIG.name,
      defaultPageSize: PUBLIC_APP_CONFIG.defaultPageSize,
      supportedLocales: PUBLIC_APP_CONFIG.supportedLocales,
    });
  }
}

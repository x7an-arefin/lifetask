import { Module } from 'honestjs'
import { AuthenticationService, AuthorizationService, PermissionService, SessionService } from '../auth/services.js'
import { HealthService } from '../health/health.service.js'
import { LifecycleOrchestrator } from '../lifecycle/orchestrator.js'
import { PlatformController } from './platform.controller.js'

@Module({
  controllers: [PlatformController],
  services: [SessionService, PermissionService, AuthenticationService, AuthorizationService, HealthService, LifecycleOrchestrator]
})
export class PlatformModule {}

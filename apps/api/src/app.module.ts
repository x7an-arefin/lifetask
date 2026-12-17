import { Module } from 'honestjs'
import { PlatformModule } from './core/platform/platform.module.js'
import { featureModules } from './features/index.js'

@Module({ imports: [PlatformModule, ...featureModules] })
export class AppModule {}

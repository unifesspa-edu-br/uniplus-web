export type { AppConfig } from './app-config.model';
export {
  resolveConfiguracaoWebUrl,
  resolveIngressoWebUrl,
  resolvePortalWebUrl,
} from './app-config.model';
export { AppConfigService } from './app-config.service';
export { provideRuntimeConfig, resolveRuntimeConfigPath } from './runtime-config.provider';

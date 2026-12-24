import type { UiShellBreadcrumbItem } from '@uniplus/shared-ui/shell';

/** O nível "Resultado preliminar" da trilha, que leva às chamadas do processo. */
export function nivelDoResultadoPreliminar(processoId: string): UiShellBreadcrumbItem {
  return {
    label: 'Resultado preliminar',
    routerLink: ['/processo-seletivo', processoId, 'resultados-preliminares'],
  };
}

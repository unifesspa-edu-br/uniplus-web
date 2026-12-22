export interface ItemDaNavegacao {
  readonly label: string;
  readonly icon: string;
  readonly routerLink?: string;
  readonly requiresAuth?: boolean;
}

export const NAVEGACAO_DO_PORTAL: readonly ItemDaNavegacao[] = [
  { label: 'Editais', icon: 'pi-calendar', routerLink: '/processos' },
  { label: 'Modelos de documentos', icon: 'pi-file', routerLink: '/modelos-de-documentos' },
  {
    label: 'Minhas inscrições',
    icon: 'pi-check-square',
    routerLink: '/inscricao',
    requiresAuth: true,
  },
  {
    label: 'Meus agendamentos',
    icon: 'pi-clock',
    routerLink: '/meus-agendamentos',
    requiresAuth: true,
  },
];

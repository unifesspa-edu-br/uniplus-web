import { glifosDosIcones } from '@uniplus/shared-testing';
import { NAVEGACAO_DO_PORTAL } from './navegacao-do-portal';

it('todo item da navegação mostra um ícone disponível na folha das aplicações', () => {
  // Um glifo ausente da folha fica vazio sem apresentar erro.
  expect(
    NAVEGACAO_DO_PORTAL.filter((item) => !glifosDosIcones().has(item.icon)).map(
      (item) => item.label,
    ),
  ).toEqual([]);
});

it('oferece modelos de documentos sem exigir autenticação', () => {
  expect(NAVEGACAO_DO_PORTAL.find((item) => item.label === 'Modelos de documentos')).toEqual({
    label: 'Modelos de documentos',
    icon: 'pi-file',
    routerLink: '/modelos-de-documentos',
  });
});

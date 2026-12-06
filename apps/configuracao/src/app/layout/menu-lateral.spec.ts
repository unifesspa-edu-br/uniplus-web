import { glifosDosIcones } from '@uniplus/shared-testing';
import { MENU_LATERAL } from './menu-lateral';

it('todo item do menu lateral mostra um ícone disponível na folha das aplicações', () => {
  // Um glifo ausente da folha fica vazio sem apresentar erro.
  expect(
    MENU_LATERAL.flatMap((grupo) => grupo.items)
      .filter((item) => !glifosDosIcones().has(item.icon))
      .map((item) => item.label),
  ).toEqual([]);
});

it('oferece o cadastro de modelos de documento no menu', () => {
  expect(MENU_LATERAL.flatMap((grupo) => grupo.items)).toContainEqual(
    expect.objectContaining({ label: 'Modelo de documento', routerLink: '/modelos-documento' }),
  );
});

import axe from 'axe-core';
import { of, Subject } from 'rxjs';
import { expect, it } from 'vitest';
import { configurarLista, listar, montarLista, sucesso } from './rascunhos-importados.testing';

it('não apresenta violações de acessibilidade durante a carga', async () => {
  configurarLista();
  listar.mockReturnValueOnce(of(sucesso)).mockReturnValue(new Subject<typeof sucesso>());
  const tela = montarLista();
  const elemento = tela.nativeElement as HTMLElement;
  (elemento.querySelector('[data-pager="next"]') as HTMLButtonElement).click();
  tela.detectChanges();
  const resultado = await axe.run(elemento, {
    rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
  });
  expect(resultado.violations).toEqual([]);
  tela.destroy();
  elemento.remove();
});

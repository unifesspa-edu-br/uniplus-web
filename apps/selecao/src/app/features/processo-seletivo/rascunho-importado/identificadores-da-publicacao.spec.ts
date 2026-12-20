import { By } from '@angular/platform-browser';
import { expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { carregarTela, montarTela } from './apoio-da-tela-de-publicacao.testing';
import { RascunhoImportadoPage } from './rascunho-importado.page';

it('mantém identificadores únicos e descrições existentes durante a publicação', async () => {
  const tela = await montarTela();
  await carregarTela(tela);
  const pagina = tela.fixture.debugElement.query(By.directive(RascunhoImportadoPage));
  pagina.injector.get(ProcessoSeletivoStore).salvando.set(true);
  tela.fixture.detectChanges();

  const ids = Array.from(tela.elemento.querySelectorAll('[id]'), (elemento) => elemento.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const seletor of ['sel-anexo-edital', 'sel-anexos-do-edital']) {
    const componente = tela.elemento.querySelector(seletor);
    expect(componente).not.toBeNull();
    const controles = componente?.querySelectorAll(
      'button[aria-describedby], input[aria-describedby]',
    );
    expect(controles?.length).toBeGreaterThan(0);
    for (const controle of controles ?? []) {
      for (const id of (controle.getAttribute('aria-describedby') ?? '').trim().split(/\s+/)) {
        expect(
          ids.filter((valor) => valor === id),
          id,
        ).toHaveLength(1);
      }
    }
  }
});

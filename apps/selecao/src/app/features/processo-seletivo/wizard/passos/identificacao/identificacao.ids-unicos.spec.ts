import { Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  configurarPagina,
  idsRepetidos,
  montarPagina,
} from '../../../processo-seletivo.page.testing';

function verificarDescricoes(pagina: HTMLElement, passo: HTMLElement): void {
  const ids = [...pagina.querySelectorAll('[id]')].map((elemento) => elemento.id);
  const citados = [...passo.querySelectorAll('[aria-describedby]')].flatMap((elemento) =>
    (elemento.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean),
  );
  for (const id of citados) expect(ids.filter((existente) => existente === id)).toHaveLength(1);
}

function prepararLocalidade(store: ReturnType<typeof montarPagina>['store']): void {
  store.patchObjectSection('identificacao', {
    localidade: { codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' },
  });
}

function abrirPassoNoCenario(estado: 'criado' | 'sem resposta' | 'salvando'): HTMLElement {
  const montagem = montarPagina();
  vi.spyOn(montagem.fixture.debugElement.injector.get(Router), 'navigate').mockResolvedValue(true);
  prepararLocalidade(montagem.store);
  if (estado === 'criado') montagem.store.processoSeletivoId.set('id');
  if (estado === 'sem resposta') montagem.store.criacaoIndefinida.set(true);
  if (estado === 'salvando') montagem.store.salvando.set(true);
  montagem.fixture.detectChanges();
  return montagem.fixture.nativeElement as HTMLElement;
}

describe('Identificadores da identificação na página', () => {
  beforeEach(configurarPagina);

  it.each(['criado', 'sem resposta', 'salvando'] as const)(
    'mantém ids únicos e descrições existentes em %s',
    (estado) => {
      const pagina = abrirPassoNoCenario(estado);
      const passo = pagina.querySelector('sel-step-identificacao') as HTMLElement;
      expect(idsRepetidos(pagina)).toEqual([]);
      verificarDescricoes(pagina, passo);
    },
  );
});

import { Router } from '@angular/router';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
import { configurarPagina, montarPagina } from '../../../processo-seletivo.page.testing';

const motivos = {
  livre: null,
  salvando: IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
  criado: 'identificacao-aviso-ja-criado',
  'sem resposta': IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta,
};
type Estado = keyof typeof motivos;

function prepararEstado(estado: Estado): HTMLElement {
  const { fixture, store } = montarPagina();
  vi.spyOn(fixture.debugElement.injector.get(Router), 'navigate').mockResolvedValue(true);
  store.patchObjectSection('identificacao', {
    localidade: { codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' },
  });
  store.criacaoIndefinida.set(true);
  fixture.detectChanges();
  const pagina = fixture.nativeElement as HTMLElement;
  const nome = pagina.querySelector('#f-nome') as HTMLInputElement;
  expect(nome.getAttribute('aria-describedby')).toContain(motivos['sem resposta']);
  store.criacaoIndefinida.set(estado === 'sem resposta');
  store.salvando.set(estado === 'salvando');
  if (estado === 'criado') store.processoSeletivoId.set('id');
  fixture.detectChanges();
  expect(nome.getAttribute('aria-describedby')).toBe(motivos[estado]);
  const botao = [...pagina.querySelectorAll('button')].find((item) =>
    item.textContent?.includes('Trocar município'),
  );
  expect(botao).toBeDefined();
  const motivoBotao = estado === 'criado' ? null : motivos[estado];
  expect(botao?.getAttribute('aria-disabled')).toBe(motivoBotao ? 'true' : null);
  expect(botao?.getAttribute('aria-describedby')).toBe(motivoBotao);
  expect(botao?.disabled).toBe(false);
  expect(botao?.tabIndex).toBeGreaterThanOrEqual(0);
  return pagina;
}

async function verificarAcessibilidade(pagina: HTMLElement): Promise<void> {
  const passo = pagina.querySelector('sel-step-identificacao') as HTMLElement;
  document.body.append(pagina);
  try {
    const resultado = await axe.run(passo, { rules: { region: { enabled: false } } });
    expect(resultado.violations).toEqual([]);
  } finally {
    pagina.remove();
  }
}

describe('Identificação: acessibilidade', () => {
  beforeEach(configurarPagina);
  it.each(['livre', 'salvando', 'criado', 'sem resposta'] as const)(
    'descreve o estado %s e não apresenta violações',
    async (estado) => {
      await verificarAcessibilidade(prepararEstado(estado));
    },
  );
});

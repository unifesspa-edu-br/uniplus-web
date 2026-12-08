import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { montarPagina } from './rascunho-importado.testing';

const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  identificacao: { nome: 'Seleção de exemplo' },
};

function problemaDeLeitura(status: number) {
  return {
    type: 'https://exemplo.test/codigo',
    title: 'Leitura recusada',
    detail: 'Detalhe completo',
    code: 'codigo',
    status,
    traceId: '',
  };
}

it('apresenta título e situação do rascunho', async () => {
  const estado = signal({ tipo: 'aberto', documento, etag: '"1"' });
  const tela = montarPagina(estado);
  await tela.whenStable();
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  expect(elemento.querySelector('h1')?.textContent).toContain('Seleção de exemplo');
  expect(document.activeElement).toBe(elemento.querySelector('h1'));
  expect(elemento.textContent).toContain('Rascunho');
  expect([...elemento.querySelectorAll('h2')].map((titulo) => titulo.textContent?.trim())).toEqual([
    'Conferência',
    'Configuração',
  ]);
});

describe('falhas de leitura', () => {
  it.each([404, 403, 500, 0])('apresenta a recusa %s', (status) => {
    const problema = problemaDeLeitura(status);
    const estado = signal({ tipo: 'falha', status, problema });
    const tela = montarPagina(estado);
    const elemento = tela.nativeElement as HTMLElement;
    expect(document.activeElement).toBe(elemento.querySelector('h1'));
    expect(elemento.textContent).toContain('Detalhe completo');
    expect(elemento.textContent).toContain('codigo');
    expect(elemento.querySelector('a[href="https://exemplo.test/codigo"]')).not.toBeNull();
    if (status === 404) expect(elemento.textContent).toContain('Rascunho não encontrado');
    if (status !== 403 && status !== 404)
      expect(elemento.querySelector('button')?.textContent).toContain('Tentar novamente');
    else expect(elemento.querySelector('button')).toBeNull();
  });
});

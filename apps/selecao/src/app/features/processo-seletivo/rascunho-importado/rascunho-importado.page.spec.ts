import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { montarPagina } from './rascunho-importado.testing';

const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  identificacao: { nome: 'Seleção de exemplo' },
};

function problemaDeLeitura(status: number) {
  return {
    type: 'https://exemplo.test/uniplus.selecao.codigo',
    title: 'Leitura recusada',
    detail: 'Detalhe completo',
    code: 'uniplus.selecao.codigo',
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
    'Cadastro do processo',
  ]);
});

describe('falhas de leitura', () => {
  it.each([
    ['uniplus.client.unexpected_response', MENSAGEM_SEM_RESPOSTA],
    ['uniplus.selecao.codigo', 'Leitura recusada'],
  ])('escolhe o texto na leitura: %s', (code, esperado) => {
    const problema = { ...problemaDeLeitura(503), code };
    const tela = montarPagina(signal({ tipo: 'falha', status: 503, problema }));
    expect(tela.nativeElement.textContent).toContain(esperado);
  });

  it.each([
    ['uniplus.selecao.codigo', true],
    ['externo.erro', false],
  ])('mostra o caminho para processos conforme a origem do 404: %s', (code, esperado) => {
    const problema = { ...problemaDeLeitura(404), code };
    const tela = montarPagina(signal({ tipo: 'falha', status: 404, problema }));
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent?.includes('Processo importado não encontrado')).toBe(esperado);
    expect(!!elemento.querySelector('a[href="/processo-seletivo"]')).toBe(esperado);
    expect(elemento.textContent).toContain(esperado ? problema.title : MENSAGEM_SEM_RESPOSTA);
  });

  it.each([404, 403, 500, 0])('anuncia uma só vez a recusa %s', (status) => {
    const problema = problemaDeLeitura(status);
    const estado = signal({ tipo: 'falha', status, problema });
    const tela = montarPagina(estado);
    const elemento = tela.nativeElement as HTMLElement;
    expect(document.activeElement).toBe(elemento.querySelector('h1'));
    const anunciados = elemento.querySelectorAll('[role="alert"]');
    expect(anunciados).toHaveLength(1);
    expect(anunciados[0].textContent).toContain(problema.title);
    expect(anunciados[0].textContent).toContain('Detalhe completo');
    expect(elemento.textContent).toContain('codigo');
    expect(
      elemento.querySelector('a[href="https://exemplo.test/uniplus.selecao.codigo"]'),
    ).not.toBeNull();
    if (status === 404) expect(elemento.textContent).toContain('Processo importado não encontrado');
    if (status !== 403 && status !== 404)
      expect(elemento.querySelector('button')?.textContent).toContain('Tentar novamente');
    else expect(elemento.querySelector('button')).toBeNull();
  });

  it('leva o foco ao título quando a nova tentativa dá certo', async () => {
    const problema = problemaDeLeitura(500);
    const estado = signal<unknown>({ tipo: 'falha', status: 500, problema });
    const tela = montarPagina(estado);
    const elemento = tela.nativeElement as HTMLElement;
    const leitura = tela.debugElement.injector.get(RascunhoAbertoService);
    vi.mocked(leitura.carregar).mockImplementation(() => estado.set({ tipo: 'carregando' }));

    vi.mocked(leitura.carregar).mockClear();
    const tentarNovamente = elemento.querySelector('button') as HTMLButtonElement;
    tentarNovamente.focus();

    tentarNovamente.click();
    tela.detectChanges();
    expect(leitura.carregar).toHaveBeenCalledOnce();
    estado.set({ tipo: 'aberto', documento, etag: '"1"' });
    tela.detectChanges();
    await tela.whenStable();

    expect(elemento.querySelector('[role="alert"]')).toBeNull();
    expect(document.activeElement).toBe(elemento.querySelector('h1'));
  });
});

it.each([
  ['uniplus.client.unexpected_response', MENSAGEM_SEM_RESPOSTA],
  ['uniplus.selecao.codigo', 'Leitura recusada'],
])('escolhe o texto da ação: %s', (code, esperado) => {
  const tela = montarPagina(signal({ tipo: 'aberto', documento, etag: '1' }));
  const operacoes = tela.debugElement.injector.get(OperacoesDePublicacaoDoRascunho);
  operacoes.falhaEstrutural.set({ ...problemaDeLeitura(503), code });
  tela.detectChanges();
  expect(tela.nativeElement.textContent).toContain(esperado);
});

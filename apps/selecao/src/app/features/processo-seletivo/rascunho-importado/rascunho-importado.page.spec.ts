import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { type WritableSignal, signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { montarPagina, montarPaginaTrocandoDeProcesso } from './rascunho-importado.testing';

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

/** O `carregar` simulado grava o registro, como o serviço real, e marca a leitura em curso. */
function simularCarregar(leitura: RascunhoAbertoService, estado: WritableSignal<unknown>): void {
  vi.mocked(leitura.carregar).mockImplementation((id: string) => {
    leitura.idDoRascunho.set(id);
    estado.set({ tipo: 'carregando' });
  });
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
    simularCarregar(leitura, estado);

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

  it('mantém o aviso e o foco no botão quando a nova tentativa falha de novo', async () => {
    const problema = problemaDeLeitura(500);
    const estado = signal<unknown>({ tipo: 'falha', status: 500, problema });
    const tela = montarPagina(estado);
    const elemento = tela.nativeElement as HTMLElement;
    const leitura = tela.debugElement.injector.get(RascunhoAbertoService);
    simularCarregar(leitura, estado);
    vi.mocked(leitura.carregar).mockClear();

    const tentarNovamente = elemento.querySelector('button') as HTMLButtonElement;
    tentarNovamente.focus();
    tentarNovamente.click();
    tela.detectChanges();

    // Durante a espera: o aviso continua na tela, o botão fica indisponível e a espera é anunciada.
    expect(elemento.querySelector('ui-alerta-nova-tentativa')).not.toBeNull();
    expect(tentarNovamente.getAttribute('aria-disabled')).toBe('true');
    expect(elemento.querySelector('ui-alerta-nova-tentativa')?.textContent).toContain(
      'Tentando novamente',
    );
    expect(document.activeElement).toBe(tentarNovamente);
    // Os detalhes da falha ficam na tela durante a espera, no mesmo elemento que virá depois.
    const detalhesDuranteEspera = elemento.querySelector('sel-falha-da-api');
    expect(detalhesDuranteEspera).not.toBeNull();

    // A leitura falha de novo com o mesmo problema: o aviso continua, o foco continua no botão e
    // os detalhes seguem no mesmo elemento, sem recriação.
    estado.set({ tipo: 'falha', status: 500, problema: problemaDeLeitura(500) });
    tela.detectChanges();
    await tela.whenStable();

    expect(elemento.querySelector('ui-alerta-nova-tentativa')).not.toBeNull();
    expect(document.activeElement).toBe(tentarNovamente);
    expect(elemento.querySelector('sel-falha-da-api')).toBe(detalhesDuranteEspera);
  });

  it('troca o aviso quando a nova tentativa falha de outro jeito', async () => {
    const estado = signal<unknown>({
      tipo: 'falha',
      status: 500,
      problema: problemaDeLeitura(500),
    });
    const tela = montarPagina(estado);
    const elemento = tela.nativeElement as HTMLElement;
    const leitura = tela.debugElement.injector.get(RascunhoAbertoService);
    simularCarregar(leitura, estado);
    vi.mocked(leitura.carregar).mockClear();

    const tentarNovamente = elemento.querySelector('button') as HTMLButtonElement;
    tentarNovamente.focus();
    tentarNovamente.click();
    tela.detectChanges();

    // A segunda leitura recusa com 404: o aviso de nova tentativa sai, o 404 entra, sem botão.
    estado.set({ tipo: 'falha', status: 404, problema: problemaDeLeitura(404) });
    tela.detectChanges();
    await tela.whenStable();

    expect(elemento.querySelector('ui-alerta-nova-tentativa')).toBeNull();
    expect(elemento.querySelector('button')).toBeNull();
    expect(elemento.textContent).toContain('Processo importado não encontrado');
    // O foco não vai para o corpo: vai para o título, como na tentativa que dá certo.
    expect(document.activeElement).toBe(elemento.querySelector('h1'));
  });

  it('não deixa o aviso do processo anterior na tela ao trocar durante a nova tentativa', async () => {
    const estado = signal<unknown>({
      tipo: 'falha',
      status: 500,
      problema: problemaDeLeitura(500),
    });
    const { tela, trocarPara } = montarPaginaTrocandoDeProcesso(estado);
    const elemento = tela.nativeElement as HTMLElement;
    const leitura = tela.debugElement.injector.get(RascunhoAbertoService);
    simularCarregar(leitura, estado);
    vi.mocked(leitura.carregar).mockClear();

    const tentarNovamente = elemento.querySelector('button') as HTMLButtonElement;
    tentarNovamente.focus();
    tentarNovamente.click();
    tela.detectChanges();
    expect(elemento.querySelector('ui-alerta-nova-tentativa')).not.toBeNull();

    // Troca de processo durante a tentativa: o aviso anterior sai e o novo processo carrega.
    trocarPara('outro');
    tela.detectChanges();
    await tela.whenStable();

    expect(elemento.querySelector('ui-alerta-nova-tentativa')).toBeNull();
    expect(elemento.textContent).toContain('Carregando processo importado');
  });

  it('leva o foco ao título quando o processo trocado falha durante a nova tentativa', async () => {
    const problema = problemaDeLeitura(500);
    const estado = signal<unknown>({ tipo: 'falha', status: 500, problema });
    const { tela, trocarPara } = montarPaginaTrocandoDeProcesso(estado);
    const elemento = tela.nativeElement as HTMLElement;
    const leitura = tela.debugElement.injector.get(RascunhoAbertoService);
    simularCarregar(leitura, estado);
    vi.mocked(leitura.carregar).mockClear();

    const tentarNovamente = elemento.querySelector('button') as HTMLButtonElement;
    tentarNovamente.focus();
    tentarNovamente.click();
    tela.detectChanges();

    // Troca de processo durante a tentativa; o novo processo também falha com 500.
    trocarPara('outro');
    tela.detectChanges();
    await tela.whenStable();
    estado.set({ tipo: 'falha', status: 500, problema });
    tela.detectChanges();
    await tela.whenStable();

    // A primeira falha do processo trocado não é uma tentativa repetida: o texto da nova tentativa
    // sai da tela, e o leitor de tela não anuncia a frase.
    expect(elemento.textContent).not.toContain('também falhou');
    expect(elemento.querySelector('ui-situacao-da-nova-tentativa')?.textContent?.trim()).toBe('');
    // Sem tentativa própria do novo processo, o foco vai ao título, não para o corpo.
    expect(document.activeElement).toBe(elemento.querySelector('h1'));

    // O botão do processo trocado funciona: a tentativa pedida nele corre.
    const tentarDeNovo = elemento.querySelector('button') as HTMLButtonElement;
    tentarDeNovo.focus();
    tentarDeNovo.click();
    tela.detectChanges();
    expect(leitura.carregar).toHaveBeenLastCalledWith('outro');
    expect(elemento.querySelector('ui-situacao-da-nova-tentativa')?.textContent).toContain(
      'Tentando novamente',
    );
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

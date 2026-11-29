import { TestBed } from '@angular/core/testing';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';
import { passarOTempo } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CERTAMES_URL,
  CenarioDaVitrine,
  contadoresComProximaPagina,
  contadoresHeaders,
  sisu,
  tecnicoEnfermagem,
} from './processos.testing';

const ERRO_INTERNO = 'uniplus.infra.erro_interno';
const CURSOR_EXPIRADO = 'uniplus.cursor.expirado';
const PROBLEMA_422 = {
  status: 422,
  statusText: 'Unprocessable',
  headers: { 'content-type': 'application/problem+json' },
};

describe('ProcessosComponent — nova tentativa e página que falha', () => {
  let cenario: CenarioDaVitrine;

  beforeEach(() => {
    cenario = new CenarioDaVitrine();
  });

  afterEach(() => cenario.encerrar());

  async function falharNaSegundaPagina(status: number, codigo: string): Promise<void> {
    await cenario.responderLista([sisu], contadoresComProximaPagina);
    cenario.vitrine().proximaPagina();
    await cenario.propagar();
    await cenario.responderComProblema(status, codigo);
    cenario.fixture.detectChanges();
  }

  async function falharAoFiltrarPorSituacao(): Promise<void> {
    await cenario.responderLista([sisu], contadoresHeaders);
    cenario.vitrine().situacaoSelecionada.set(sisu.situacao.codigo);
    await cenario.propagar();
    await cenario.responderComProblema(500, ERRO_INTERNO);
    cenario.fixture.detectChanges();
  }

  it('estado de erro (500) mostra mensagem e ação de tentar novamente', async () => {
    await cenario.responderComProblema(500, ERRO_INTERNO, 'Erro interno ao consultar certames');
    cenario.fixture.detectChanges();

    const alerta = cenario.host().querySelector('.alert--danger');
    expect(alerta?.textContent).toContain('Erro interno ao consultar certames');
    // Busca e chips continuam de pé: quando é a consulta que a API recusa,
    // desfazê-lo é a saída.
    expect(cenario.host().querySelector('ui-filter-bar')).toBeTruthy();
    expect(
      cenario
        .vitrine()
        .statusChips()
        .map(({ label, count }) => ({ label, count })),
    ).toEqual([
      { label: 'Em breve', count: undefined },
      { label: 'Inscrições abertas', count: undefined },
      { label: 'Últimos dias', count: undefined },
      { label: 'Encerrado', count: undefined },
    ]);

    const tentar = cenario.botao('Tentar novamente');
    expect(tentar).toBeTruthy();
    tentar?.click();
    await cenario.propagar();

    await cenario.responderLista([sisu], contadoresHeaders);
    expect(cenario.vitrine().erro()).toBeNull();
  });

  it('a consulta recusada com duas causas mostra as duas, sem o título', async () => {
    const errors = [
      { code: 'filtro', message: 'A situação escolhida não existe.' },
      { code: 'busca', message: 'A busca passa do tamanho permitido.' },
    ];
    const corpo = { type: 'about:blank', title: 'Consulta inválida', status: 422, code: 'x' };
    cenario.controller
      .expectOne((requisicao) => requisicao.url === CERTAMES_URL)
      .flush({ ...corpo, traceId: 't', errors }, PROBLEMA_422);
    await cenario.propagar();

    expect(cenario.vitrine().erro()).toBe(
      'A situação escolhida não existe. A busca passa do tamanho permitido.',
    );
  });

  it('a consulta recusada sem causas mostra o título, mesmo com detalhe no 422', async () => {
    const corpo = { type: 'about:blank', title: 'Consulta inválida', status: 422, code: 'x' };
    cenario.controller
      .expectOne((requisicao) => requisicao.url === CERTAMES_URL)
      .flush({ ...corpo, traceId: 't', detail: 'Detalhe técnico da consulta.' }, PROBLEMA_422);
    await cenario.propagar();

    expect(cenario.vitrine().erro()).toBe('Consulta inválida');
  });

  it('a falha do servidor (500) com causas mostra o título, sem as causas', async () => {
    const errors = [{ code: 'interno', message: 'Causa que não vai à tela.' }];
    const corpo = { type: 'about:blank', title: 'Falha ao consultar', status: 500, code: 'x' };
    cenario.controller
      .expectOne((requisicao) => requisicao.url === CERTAMES_URL)
      .flush(
        { ...corpo, traceId: 't', errors },
        { ...PROBLEMA_422, status: 500, statusText: 'Internal Server Error' },
      );
    await cenario.propagar();

    expect(cenario.vitrine().erro()).toBe('Falha ao consultar');
  });

  it('a falha de rede (status 0) mostra o título da falha de conexão', async () => {
    cenario.controller
      .expectOne((requisicao) => requisicao.url === CERTAMES_URL)
      .error(new ProgressEvent('error'));
    await cenario.propagar();

    expect(cenario.vitrine().erro()).toBe(
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    );
  });

  it('"Tentar novamente" com a consulta em curso mantém o foco e não parte outra requisição', async () => {
    await falharAoFiltrarPorSituacao();
    const tentar = cenario.botao('Tentar novamente');
    tentar?.focus();

    tentar?.click();
    await cenario.propagar();
    tentar?.click();
    await cenario.propagar();

    expect(document.activeElement).toBe(tentar);
    expect(tentar?.getAttribute('aria-disabled')).toBe('true');
    expect(tentar?.getAttribute('aria-busy')).toBe('true');
    await cenario.responderLista([sisu], contadoresHeaders);
  });

  it('"Tentar novamente" que dá certo leva o foco ao título, sem tê-lo movido ao clicar', async () => {
    await falharAoFiltrarPorSituacao();
    const titulo = cenario.host().querySelector('h1');
    const tentar = cenario.botao('Tentar novamente');
    tentar?.focus();

    tentar?.click();
    await cenario.propagar();
    cenario.fixture.detectChanges();
    expect(document.activeElement).toBe(tentar);
    expect(cenario.host().querySelector('ui-situacao-da-nova-tentativa')?.textContent).toBe(
      'Tentando novamente…',
    );

    await cenario.responderLista([sisu], contadoresHeaders);
    await passarOTempo(0);
    cenario.fixture.detectChanges();

    expect(document.activeElement).toBe(titulo);
  });

  it('"Tentar novamente" repete a página em que o erro aconteceu, sem voltar à primeira', async () => {
    await falharNaSegundaPagina(500, ERRO_INTERNO);

    cenario.botao('Tentar novamente')?.click();
    await cenario.propagar();

    const repetida = cenario.controller.expectOne((requisicao) => requisicao.url === CERTAMES_URL);
    expect(repetida.request.params.get('cursor')).toBe('p2');
    expect(repetida.request.params.get('direction')).toBe('next');
    repetida.flush([tecnicoEnfermagem], { headers: contadoresHeaders });
    await cenario.propagar();
    expect(cenario.vitrine().erro()).toBeNull();
  });

  it('cursor expirado (410) numa página navegada recarrega do início em silêncio', async () => {
    await cenario.responderLista([sisu], contadoresComProximaPagina);
    cenario.vitrine().proximaPagina();
    await cenario.propagar();
    await cenario.responderComProblema(410, CURSOR_EXPIRADO);

    const recarga = cenario.controller.expectOne((requisicao) => requisicao.url === CERTAMES_URL);
    expect(recarga.request.params.has('cursor')).toBe(false);
    recarga.flush([sisu], { headers: contadoresHeaders });
    await cenario.propagar();
    expect(cenario.vitrine().erro()).toBeNull();
  });

  it('"Tentar novamente" que recebe cursor expirado (410) segue "tentando" até a recarga do início e só então devolve o foco', async () => {
    await falharNaSegundaPagina(500, ERRO_INTERNO);
    const tentar = cenario.botao('Tentar novamente');
    tentar?.focus();
    const anunciar = vi.spyOn(TestBed.inject(AnuncioDaConclusao), 'anunciar');

    tentar?.click();
    await cenario.propagar();
    await cenario.responderComProblema(410, CURSOR_EXPIRADO);
    await passarOTempo(0);
    cenario.fixture.detectChanges();

    const recarga = cenario.controller.expectOne((requisicao) => requisicao.url === CERTAMES_URL);
    expect(cenario.host().querySelector('ui-situacao-da-nova-tentativa')?.textContent).toBe(
      'Tentando novamente…',
    );
    expect(document.activeElement).toBe(tentar);
    expect(anunciar).not.toHaveBeenCalled();

    recarga.flush([sisu], { headers: contadoresHeaders });
    await passarOTempo(0);
    cenario.fixture.detectChanges();

    expect(document.activeElement).toBe(cenario.host().querySelector('h1'));
    expect(anunciar).not.toHaveBeenCalled();
  });
});

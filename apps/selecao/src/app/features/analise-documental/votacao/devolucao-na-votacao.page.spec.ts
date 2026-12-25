import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { AVISO_DE_SAIDA_DA_VOTACAO } from './cadastro-da-votacao.page';
import { APURADA, CADASTRO_EM_VOTACAO, TelaDaVotacao, VOTACAO_ABERTA } from './votacao.testing';

const PODE_DEVOLVER = {
  ...CADASTRO_EM_VOTACAO,
  podeDevolver: true,
  impedimentosDaDevolucao: [],
};

describe('CadastroDaVotacaoPage: devolução', () => {
  let tela: TelaDaVotacao;

  beforeEach(() => {
    tela = new TelaDaVotacao();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  async function escreverJustificativa(): Promise<void> {
    await tela.clicar('Devolver para nova análise');
    await tela.escrever(tela.um('sel-devolver-cadastro-dialog textarea'), 'Conferir a renda.');
  }

  it('sem a API dizer que pode, a devolução não aparece', async () => {
    await tela.abrirCom(VOTACAO_ABERTA);

    expect(tela.todos('sel-devolver-cadastro button')).toHaveLength(0);
  });

  it('devolvido o cadastro, relê o cadastro e a votação, que volta a ter votos por dar', async () => {
    await tela.abrirCom(VOTACAO_ABERTA, PODE_DEVOLVER);
    await escreverJustificativa();

    await tela.clicar('Confirmar devolução');
    tela.http
      .expectOne(`${URL_DO_CADASTRO}/devolucoes`)
      .flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();

    await tela.responder(CADASTRO_EM_VOTACAO);
    await tela.responderVotacao({ ...VOTACAO_ABERTA, numeroDaVotacao: 2, votosRegistrados: 0 });
    expect(tela.texto()).toContain('Cadastro devolvido para nova análise.');
    expect(tela.texto()).not.toMatch(/empate|terminou sem decisão/i);
  });

  it('com a votação encerrada e sem parecer, devolve e passa à votação nova, sem o resultado', async () => {
    await tela.abrirCom(APURADA, PODE_DEVOLVER);
    await escreverJustificativa();

    await tela.clicar('Confirmar devolução');
    tela.http
      .expectOne(`${URL_DO_CADASTRO}/devolucoes`)
      .flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(CADASTRO_EM_VOTACAO);
    await tela.responderVotacao({ ...VOTACAO_ABERTA, numeroDaVotacao: 3, votosRegistrados: 0 });

    expect(tela.titulos('h2')).not.toContain('Resultado da votação');
    expect(tela.texto()).not.toMatch(/empate|terminou sem decisão/i);
  });

  it('com a justificativa escrita e não enviada, sair pergunta antes', async () => {
    const perguntar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await tela.abrirCom(VOTACAO_ABERTA, PODE_DEVOLVER);
    await escreverJustificativa();

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(perguntar).toHaveBeenCalledExactlyOnceWith(AVISO_DE_SAIDA_DA_VOTACAO);
  });
});

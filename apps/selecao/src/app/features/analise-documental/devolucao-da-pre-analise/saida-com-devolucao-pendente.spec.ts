import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ESCOLHAS_PERDIDAS } from '../../comum-das-bancas/confirmacao-de-saida';
import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { APURADA, CADASTRO_EM_VOTACAO, TelaDaVotacao } from '../votacao/votacao.testing';
import { DEVOLUCAO_DA_PRE_ANALISE_TALVEZ_REGISTRADA } from './devolucao-da-pre-analise';
import {
  BANCA_1,
  PreAnalisesNaTela,
  ROTA_DAS_PRE_ANALISES,
  preAnalise,
  rotaDaDevolucao,
} from './pre-analises.testing';

const SAIR = ' Sair mesmo assim?';

function interceptarAPergunta() {
  const perguntar = vi.fn<(mensagem: string) => boolean>(() => false);
  vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar').mockImplementation(perguntar);
  return perguntar;
}

describe('sair do cadastro com a devolução da pré-análise', () => {
  let tela: PreAnalisesNaTela;
  let perguntar: ReturnType<typeof interceptarAPergunta>;

  beforeEach(() => {
    tela = new PreAnalisesNaTela();
    perguntar = interceptarAPergunta();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  const sair = () => tela.fixture.componentInstance.confirmarSaida();

  async function escrever(): Promise<void> {
    await tela.ver([preAnalise()]);
    await tela.acionarNa(BANCA_1);
    await tela.escrever(tela.campo(), 'Conferir a renda.');
  }

  it('com a justificativa escrita, pergunta antes; depois de cancelar, não', async () => {
    await escrever();

    expect(sair()).toBe(false);
    expect(perguntar).toHaveBeenLastCalledWith(ESCOLHAS_PERDIDAS + SAIR);

    await tela.clicarNoDialogo('Cancelar');
    expect(sair()).toBe(true);
  });

  it('enviada e sem resposta, diz que pode já ter sido registrada, mesmo fechada', async () => {
    await escrever();
    await tela.clicarNoDialogo('Confirmar devolução');
    const pedido = tela.pedidoDeDevolucao();

    expect(sair()).toBe(false);
    expect(perguntar).toHaveBeenLastCalledWith(DEVOLUCAO_DA_PRE_ANALISE_TALVEZ_REGISTRADA + SAIR);

    pedido.error(new ProgressEvent('error'));
    await tela.assentar();
    await tela.clicarNoDialogo('Cancelar');
    expect(sair()).toBe(false);
    expect(perguntar).toHaveBeenLastCalledWith(DEVOLUCAO_DA_PRE_ANALISE_TALVEZ_REGISTRADA + SAIR);
  });

  it('devolvida, sai sem perguntar', async () => {
    await escrever();
    await tela.clicarNoDialogo('Confirmar devolução');
    await tela.aceitar();
    await tela.responderLista([]);

    expect(sair()).toBe(true);
    expect(perguntar).not.toHaveBeenCalled();
  });
});

describe('sair do cadastro para votação com a devolução da pré-análise', () => {
  let tela: TelaDaVotacao;
  let perguntar: ReturnType<typeof interceptarAPergunta>;

  beforeEach(() => {
    tela = new TelaDaVotacao();
    perguntar = interceptarAPergunta();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  async function escreverNaVotacao(): Promise<HTMLElement> {
    const cadastro = { ...CADASTRO_EM_VOTACAO, podeDevolver: false, impedimentosDaDevolucao: [] };
    await tela.abrirCom(APURADA, cadastro);
    await tela.clicar('Ver pré-análises');
    tela.http.expectOne(ROTA_DAS_PRE_ANALISES).flush([preAnalise()]);
    await tela.assentar();
    await tela.clicar(`Devolver pré-análise: ${BANCA_1}`);
    const dialogo = tela.um('sel-devolver-pre-analise-dialog');
    await tela.escrever(dialogo.querySelector('textarea') as HTMLTextAreaElement, 'Rever.');
    return dialogo;
  }

  it('pergunta pela justificativa escrita e, depois do envio, pelo que pode ter sido registrado', async () => {
    const dialogo = await escreverNaVotacao();

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(perguntar).toHaveBeenLastCalledWith(ESCOLHAS_PERDIDAS + SAIR);

    const botoes = Array.from(dialogo.querySelectorAll('button'));
    botoes.find((botao) => botao.textContent?.trim() === 'Confirmar devolução')?.click();
    await tela.assentar();
    tela.http.expectOne(rotaDaDevolucao()).error(new ProgressEvent('error'));
    await tela.assentar();

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(perguntar).toHaveBeenLastCalledWith(DEVOLUCAO_DA_PRE_ANALISE_TALVEZ_REGISTRADA + SAIR);
  });
});

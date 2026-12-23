import { By } from '@angular/platform-browser';
import {
  ExigenciaDoCalculoCodigo,
  type ImpedimentosDaPublicacaoDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PublicarDocumentoComponent } from '../publicar-documento.component';
import {
  DO_PROCESSO,
  IMPEDIMENTOS,
  ITEM,
  SEM_DOCUMENTO,
  TelaDoResultado,
} from './resultado-da-classificacao.page.testing';

const PUBLICAR = 'Publicar o resultado';
const PROCESSOS_PUBLICAR = 'selecao:processos:publicar';
const PREVISTOS = `${DO_PROCESSO}/produtos-previstos`;

const SEM_CALCULO: ImpedimentosDaPublicacaoDto = {
  ...SEM_DOCUMENTO,
  exigencia: {
    codigo: ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA,
    rotulo: 'Sem cálculo no sistema',
  },
  causas: [{ codigo: 'r', mensagem: 'A regra deste processo não tem cálculo.' }],
  calculoId: null,
  impedimentosDaPrimeiraPublicacao: [],
};

describe('ResultadoDaClassificacaoPage — publicação', () => {
  let tela: TelaDoResultado;

  beforeEach(() => {
    vi.useFakeTimers();
    tela = new TelaDoResultado();
    tela.permissoes = [PROCESSOS_PUBLICAR];
  });

  afterEach(() => {
    tela.controller.verify();
    vi.useRealTimers();
  });

  const formulario = (): PublicarDocumentoComponent =>
    tela.fixture.debugElement.query(By.directive(PublicarDocumentoComponent))
      .componentInstance as PublicarDocumentoComponent;

  it('abre o formulário do resultado sem cálculo, com o motivo e a confirmação', async () => {
    await tela.abrir(SEM_CALCULO);

    await tela.clicar(PUBLICAR);

    expect(formulario().aberto()).toBe(true);
    const caixa = tela.host().querySelector('[aria-labelledby="pub-sem-calculo-titulo"]');
    expect(caixa?.textContent).toContain('A regra deste processo não tem cálculo.');
  });

  it('relê a conferência e o item depois de uma recusa, sem fechar o formulário', async () => {
    await tela.abrir(SEM_CALCULO);
    await tela.clicar(PUBLICAR);
    const assinante = tela.host().querySelector('#pub-assinante') as HTMLInputElement;
    assinante.value = 'Pró-reitoria de Ensino';
    assinante.dispatchEvent(new Event('input'));

    formulario().recusada.emit();
    await tela.estabilizar();
    await tela.responder(IMPEDIMENTOS, SEM_CALCULO);
    await tela.responder(PREVISTOS, { fases: [], etapasSemFase: [] });

    expect(formulario().aberto()).toBe(true);
    expect(assinante.isConnected).toBe(true);
    expect(assinante.value).toBe('Pró-reitoria de Ensino');
  });

  it('fecha o formulário quando a tela passa a outro item', async () => {
    await tela.abrir(SEM_CALCULO);
    await tela.clicar(PUBLICAR);

    tela.fixture.componentRef.setInput('produtoId', 'produto-2');
    await tela.estabilizar();
    await tela.responder(PREVISTOS, { fases: [], etapasSemFase: [] });
    await tela.responder(`${PREVISTOS}/produto-2/impedimentos-da-publicacao`, SEM_CALCULO);

    expect(formulario().aberto()).toBe(false);
  });

  it('confere de novo depois de publicar, mesmo com a conferência anterior em curso', async () => {
    await tela.abrir(SEM_CALCULO);
    await tela.clicar(PUBLICAR);
    formulario().recusada.emit();
    await tela.estabilizar();

    formulario().publicado.emit();
    await tela.estabilizar();

    const conferencias = tela.controller.match(IMPEDIMENTOS);
    expect(conferencias).toHaveLength(2);
    for (const pedido of conferencias) pedido.flush(SEM_CALCULO);
    for (const pedido of tela.controller.match(PREVISTOS)) {
      pedido.flush({ fases: [], etapasSemFase: [] });
    }
    await tela.estabilizar();
  });

  it('não deixa publicar o que o item ainda impede, e diz por quê', async () => {
    const impedimento = { mensagem: 'Publique antes o resultado preliminar.' };
    await tela.abrir(SEM_CALCULO, { ...ITEM, podePublicar: false, impedimento });

    await tela.clicar(PUBLICAR);

    expect(formulario().aberto()).toBe(false);
    expect(tela.botao(PUBLICAR)?.getAttribute('aria-disabled')).toBe('true');
    expect(tela.texto()).toContain('Publique antes o resultado preliminar.');
  });

  it('não oferece publicar a quem só confere', async () => {
    tela.permissoes = [];

    await tela.abrir(SEM_CALCULO);

    expect(tela.botao(PUBLICAR)).toBeUndefined();
    expect(tela.texto()).toContain('A sua conta confere o resultado, mas não o publica.');
  });

  it('ainda não publica o resultado calculado pelo sistema', async () => {
    await tela.abrir(SEM_DOCUMENTO);

    expect(tela.botao(PUBLICAR)).toBeUndefined();
    expect(tela.texto()).toContain('A publicação pelo sistema ainda não está disponível');
  });
});

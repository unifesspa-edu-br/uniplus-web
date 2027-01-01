import {
  type CadastroAbertoDto,
  type RascunhoDaConferenciaDto,
  SituacaoDoCadastroCodigo,
} from '@uniplus/shared-data/selecao';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BOTAO_DA_RENDA,
  LISTA_MARCADA,
  TelaDaPreAnalise,
  URL_DAS_CONCLUSOES,
  URL_DO_RASCUNHO,
  cadastroEmPreAnalise,
  confirmarSaida,
  preAnalise,
} from './pre-analise.testing';

const RENDA = 'Comprovante de renda';
const JA_CONCLUIDA = {
  code: 'uniplus.selecao.pre_analise.ja_concluida',
  detail: 'A pré-análise já foi concluída.',
};

const gravado = (
  versaoDasMarcacoes: string,
  rascunho: Partial<RascunhoDaConferenciaDto> = {},
  parcial: Partial<CadastroAbertoDto> = {},
) =>
  cadastroEmPreAnalise({
    itensDeConferencia: LISTA_MARCADA,
    rascunhoDaConferencia: {
      versaoDasMarcacoes,
      gravadoEm: '2027-02-01T12:00:00Z',
      pedidos: [],
      ...rascunho,
    },
    ...parcial,
  });
const concluido = () =>
  cadastroEmPreAnalise({
    situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
    itensDeConferencia: LISTA_MARCADA,
    preAnalise: preAnalise({ concluidaEm: '2027-02-01T12:00:00Z', podeConcluir: false }),
  });

describe('o que a pessoa escreveu e não foi gravado', () => {
  let tela: TelaDaPreAnalise;

  beforeEach(() => {
    ligarRelogioControlado();
    tela = new TelaDaPreAnalise();
  });

  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.useRealTimers();
    }
  });

  const porCopiar = () => tela.um('sel-textos-nao-gravados').textContent ?? '';
  const textoDoParecer = () => tela.um<HTMLTextAreaElement>('sel-parecer-preliminar textarea');
  const semConclusao = () => tela.http.expectNone(URL_DAS_CONCLUSOES);

  async function escreverParecer(texto: string): Promise<void> {
    await tela.clicar('Escrever parecer preliminar');
    await tela.escrever(textoDoParecer(), texto);
  }

  it('a leitura antes da conclusão mostra o que outra aba gravou e não deixa concluir', async () => {
    await tela.abrir(gravado('v1'));
    await tela.marcar(0);
    tela.todos<HTMLInputElement>('fieldset input')[1].click();
    await tela.assentar();

    await tela.prepararConclusao(gravado('v2'));

    expect(tela.todos('dialog[open]')).toHaveLength(0);
    expect(tela.um('sel-conclusao-da-pre-analise').textContent).toContain(
      'Lista de conferência: Documento legível',
    );
    await tela.aguardarAsMarcacoes();
    tela.http.expectNone(URL_DO_RASCUNHO);
    semConclusao();
  });

  it('o pedido do item que saiu do cadastro fica para copiar e não vai na conclusão', async () => {
    await tela.abrir(gravado('v1'));
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Página cortada.');
    tela.unicoPedido(URL_DO_RASCUNHO).error(new ProgressEvent('error'), {
      status: 0,
      statusText: '',
    });
    await tela.assentar();
    await tela.clicar('Fechar');
    const semARenda = gravado('v1', {}, { itens: [] });
    await tela.responder(semARenda);

    expect(porCopiar()).toContain(`Pedido de reenvio: ${RENDA}`);
    expect(porCopiar()).toContain('Página cortada.');
    confirmarSaida.mockClear();
    tela.fixture.componentInstance.confirmarSaida();
    expect(confirmarSaida).toHaveBeenCalledOnce();
    await tela.aguardarAsMarcacoes();
    tela.http.expectNone(URL_DO_RASCUNHO);

    await tela.prepararConclusao(semARenda);
    await tela.clicar('Concluir');
    const conclusao = tela.unicoPedido(URL_DAS_CONCLUSOES);
    expect(conclusao.request.body.pedidos).toEqual([]);
    await tela.aceitar(conclusao, { pedidosNaoEntregues: [] });
    await tela.responder(concluido());
    expect(porCopiar()).toContain('Página cortada.');
  });

  it('concluída em outra aba durante a gravação, para e deixa copiar também o digitado', async () => {
    await tela.abrir(gravado('v1'));
    await escreverParecer('Confira a renda.');
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Página cortada.');

    await tela.recusar(tela.unicoPedido(URL_DO_RASCUNHO), 409, JA_CONCLUIDA);
    await tela.responder(concluido());
    await tela.aguardarAsMarcacoes();

    tela.http.expectNone(URL_DO_RASCUNHO);
    expect(porCopiar()).toContain('Página cortada.');
    expect(porCopiar()).toContain('Confira a renda.');
    expect(tela.texto()).not.toContain('O que faltava foi gravado.');
  });

  it('se a leitura já mostra a conclusão de outra aba, deixa copiar o parecer digitado', async () => {
    await tela.abrir(gravado('v1'));
    await escreverParecer('Confira a renda.');

    await tela.prepararConclusao(concluido());

    expect(porCopiar()).toContain('Confira a renda.');
    semConclusao();
  });

  it('recusada a conclusão porque outra aba concluiu, deixa copiar o que não foi gravado', async () => {
    await tela.abrir(gravado('v1'));
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Página cortada.');
    const gravacao = tela.unicoPedido(URL_DO_RASCUNHO);
    await tela.clicar('Fechar');
    await tela.clicar('Concluir pré-análise');
    gravacao.error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await tela.assentar();
    await tela.responder(gravado('v1'));
    await tela.clicar('Concluir');

    await tela.recusar(tela.unicoPedido(URL_DAS_CONCLUSOES), 409, JA_CONCLUIDA);
    await tela.responder(concluido());

    expect(porCopiar()).toContain('Página cortada.');
  });

  it('em análise, com tudo ainda por gravar, a área de copiar não aparece', async () => {
    await tela.abrir(gravado('v1'));
    await escreverParecer('Confira a renda.');

    expect(porCopiar().trim()).toBe('');
  });

  it('com o parecer aberto, mostra o que outra aba gravou nele depois', async () => {
    await tela.abrir(gravado('v1'));
    await escreverParecer('Texto daqui.');

    await tela.prepararConclusao(
      gravado('v2', { parecerPreliminar: { motivoId: 'm1', texto: 'Texto da outra aba.' } }),
    );

    const parecer = tela.um('sel-parecer-preliminar').textContent;
    expect(parecer).toContain('mudou depois que você começou a escrever');
    expect(parecer).toContain('Texto da outra aba.');
    expect(textoDoParecer().value).toBe('Texto daqui.');
    semConclusao();
  });

  it('com a janela do pedido aberta, mostra o que outra aba gravou nele depois', async () => {
    await tela.abrir(gravado('v1'));
    await tela.marcar(0);
    tela.todos<HTMLInputElement>('fieldset input')[1].click();
    await tela.aguardarAsMarcacoes();
    const gravacao = tela.unicoPedido(URL_DO_RASCUNHO);
    await tela.clicar(BOTAO_DA_RENDA);
    await tela.escrever(tela.campoDaExplicacao(), 'Texto daqui.');

    await tela.recusar(gravacao, 412, {});
    await tela.responder(
      gravado('v2', {
        pedidos: [
          {
            exigenciaId: 'x1',
            formularioCodigo: 'HABILITACAO',
            motivoId: 'm2',
            explicacao: 'Texto da outra aba.',
            prazoEncerrado: false,
          },
        ],
      }),
    );

    const janela = tela.um('sel-pedir-reenvio-dialog').textContent;
    expect(janela).toContain('mudou depois que você começou a escrever');
    expect(janela).toContain('Texto da outra aba.');
  });
});

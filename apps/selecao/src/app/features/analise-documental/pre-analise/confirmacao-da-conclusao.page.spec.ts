import {
  type CadastroAbertoDto,
  type PedidoNoRascunhoLidoDto,
  SituacaoDoCadastroCodigo,
} from '@uniplus/shared-data/selecao';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BOTAO_DA_RENDA,
  HABILITACAO,
  LISTA_MARCADA,
  TelaDaPreAnalise,
  URL_DAS_CONCLUSOES,
  URL_DO_RASCUNHO,
  cadastroEmPreAnalise,
  preAnalise,
} from './pre-analise.testing';

const RENDA = 'Comprovante de renda';
const PEDIDO: PedidoNoRascunhoLidoDto = {
  exigenciaId: 'x1',
  formularioCodigo: 'HABILITACAO',
  motivoId: 'm1',
  explicacao: 'Página cortada.',
  prazoEncerrado: false,
};
const PARECER = { motivoId: 'm2', texto: 'Confira a renda.' };
const PRAZO_VENCIDO = preAnalise({ formularios: [{ ...HABILITACAO, prazoEncerrado: true }] });

const preparado = (parcial: Partial<CadastroAbertoDto> = {}, comParecer = true) =>
  cadastroEmPreAnalise({
    itensDeConferencia: LISTA_MARCADA,
    rascunhoDaConferencia: {
      versaoDasMarcacoes: 'v7',
      gravadoEm: '2027-02-01T12:00:00Z',
      pedidos: [PEDIDO],
      ...(comParecer ? { parecerPreliminar: PARECER } : {}),
    },
    ...parcial,
  });
const concluido = () =>
  cadastroEmPreAnalise({
    situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
    itensDeConferencia: LISTA_MARCADA,
    preAnalise: preAnalise({ concluidaEm: '2027-02-01T12:00:00Z', podeConcluir: false }),
  });

describe('confirmação da conclusão da pré-análise', () => {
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

  const confirmacao = () => tela.um('sel-confirmar-conclusao-dialog dialog') as HTMLDialogElement;
  const conclusao = () => tela.um('sel-conclusao-da-pre-analise');
  const envio = () => tela.unicoPedido(URL_DAS_CONCLUSOES);
  const semConclusao = () => tela.http.expectNone(URL_DAS_CONCLUSOES);

  it('mostra o que vai à pessoa candidata e envia tudo com a versão lida', async () => {
    await tela.abrir(preparado());

    await tela.prepararConclusao(preparado(), '"3"');

    expect(confirmacao().open).toBe(true);
    expect(confirmacao().textContent).toContain('1 pedido de reenvio.');
    expect(confirmacao().textContent).toContain('Com parecer preliminar.');
    expect(confirmacao().textContent).toContain(
      'só recebe os pedidos e o parecer preliminar agora',
    );
    await tela.clicar('Concluir');
    const pedido = envio();
    expect(pedido.request.headers.get('If-Match')).toBe('"3"');
    expect(pedido.request.body).toEqual({
      versaoDasMarcacoes: 'v7',
      marcacoes: LISTA_MARCADA.map(({ chave, resposta }) => ({ chave, resposta })),
      pedidos: [{ exigenciaId: 'x1', motivoId: 'm1', explicacao: 'Página cortada.' }],
      parecerPreliminar: PARECER,
    });
    await tela.aceitar(pedido, { pedidosNaoEntregues: [] });
    await tela.responder(concluido());
    expect(tela.texto()).not.toContain('não foram entregues');
  });

  it('com o prazo vencido, avisa antes e nomeia depois os pedidos não entregues', async () => {
    const vencido = preparado({ preAnalise: PRAZO_VENCIDO }, false);
    await tela.abrir(preparado({}, false));

    await tela.prepararConclusao(vencido);

    const lista = confirmacao().querySelector('[aria-label="Pedidos que não serão entregues"]');
    expect(lista?.textContent).toContain(RENDA);
    expect(confirmacao().textContent).toContain('cancele e escreva um parecer preliminar');
    await tela.clicar('Concluir');
    await tela.aceitar(envio(), {
      pedidosNaoEntregues: [
        { exigenciaId: 'x1', formularioCodigo: 'HABILITACAO', causa: 'PRAZO_ENCERRADO' },
      ],
    });
    await tela.responder(concluido());

    expect(conclusao().textContent).toContain('Pedidos de reenvio que não foram entregues');
    expect(conclusao().textContent).toContain(RENDA);
  });

  it('cancelada a confirmação, volta a editar e grava o que muda', async () => {
    await tela.abrir(preparado());
    await tela.prepararConclusao(preparado());
    expect(tela.todos<HTMLFieldSetElement>('fieldset').every((grupo) => grupo.disabled)).toBe(true);

    await tela.clicar('Cancelar');

    expect(confirmacao().open).toBe(false);
    expect(tela.todos<HTMLFieldSetElement>('fieldset').some((grupo) => grupo.disabled)).toBe(false);
    await tela.clicar('Retirar parecer preliminar');
    await tela.clicar('Retirar parecer');
    await tela.gravarRascunho('v8');
    semConclusao();
  });

  it('com parecer escrito e não gravado, não conclui e diz o que resolver', async () => {
    await tela.abrir(preparado({}, false));
    await tela.clicar('Escrever parecer preliminar');
    await tela.escrever(tela.um<HTMLTextAreaElement>('sel-parecer-preliminar textarea'), 'Texto.');

    await tela.prepararConclusao(preparado({}, false));

    expect(confirmacao().open).toBe(false);
    expect(conclusao().textContent).toContain('no parecer preliminar não foi gravado');
    expect(tela.um<HTMLTextAreaElement>('sel-parecer-preliminar textarea').value).toBe('Texto.');
    semConclusao();
  });

  it('com pedido recusado, não conclui e nomeia o pedido', async () => {
    const semPedido = cadastroEmPreAnalise({ itensDeConferencia: LISTA_MARCADA });
    await tela.abrir(semPedido);
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');
    await tela.recusar(tela.unicoPedido(URL_DO_RASCUNHO), 422, {
      errors: [{ field: 'pedidos[0]', code: 'x', message: 'Texto inválido.' }],
    });
    await tela.responder(semPedido);

    await tela.prepararConclusao(semPedido);

    expect(confirmacao().open).toBe(false);
    expect(conclusao().textContent).toContain(`Pedido de reenvio: ${RENDA}`);
    semConclusao();
  });

  it('a gravação sem resposta não impede: o pedido vai na conclusão', async () => {
    const semPedido = cadastroEmPreAnalise({ itensDeConferencia: LISTA_MARCADA });
    await tela.abrir(semPedido);
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');
    const gravacao = tela.unicoPedido(URL_DO_RASCUNHO);
    await tela.clicar('Fechar');
    await tela.clicar('Concluir pré-análise');
    gravacao.error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await tela.assentar();
    await tela.responder(semPedido);

    await tela.clicar('Concluir');

    const pedido = envio();
    expect(pedido.request.body.pedidos).toEqual([
      { exigenciaId: 'x1', motivoId: 'm1', explicacao: 'Ilegível.' },
    ]);
    await tela.aceitar(pedido, { pedidosNaoEntregues: [] });
    await tela.responder(concluido());
  });

  it('a recusa de um pedido aparece no item e deixa editar de novo', async () => {
    await tela.abrir(preparado());
    await tela.prepararConclusao(preparado());
    await tela.clicar('Concluir');

    await tela.recusar(envio(), 422, {
      errors: [
        { field: 'pedidos[0].motivoId', code: 'x', message: 'O motivo saiu do edital.' },
        { field: 'parecerPreliminar.texto', code: 'y', message: 'Texto do parecer inválido.' },
      ],
    });

    expect(tela.pedidoDo(RENDA).textContent).toContain('O motivo saiu do edital.');
    expect(tela.um('sel-parecer-preliminar').textContent).toContain('Texto do parecer inválido.');
    expect(tela.botao(`Alterar pedido de reenvio: ${RENDA}`)).toBeTruthy();
  });

  it('mostra a recusa do motivo da conclusão no campo enquanto o parecer é o enviado', async () => {
    await tela.abrir(preparado());
    await tela.prepararConclusao(preparado());
    await tela.clicar('Concluir');
    await tela.recusar(envio(), 422, {
      errors: [{ field: 'parecerPreliminar.motivoId', code: 'x', message: 'Motivo inválido.' }],
    });
    expect(tela.um('sel-parecer-preliminar').textContent).toContain('Motivo inválido.');

    await tela.clicar('Alterar parecer preliminar');
    const campo = tela.um<HTMLSelectElement>('sel-parecer-preliminar select');
    expect(tela.motivoDo(campo)).toContain('Motivo inválido.');
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(tela.um('sel-parecer-preliminar').textContent?.match(/Motivo inválido\./g)).toHaveLength(
      1,
    );
    await tela.escolher(campo, 'm1');
    expect(tela.motivoDo(campo)).not.toContain('Motivo inválido.');
  });

  it('se a leitura antes da confirmação falha, não confirma', async () => {
    await tela.abrir(preparado());
    await tela.clicar('Concluir pré-análise');

    await tela.recusar(tela.pedidoDoCadastro(), 503, {});

    expect(tela.todos('dialog[open]')).toHaveLength(0);
    semConclusao();
  });

  it('se a leitura mostra o cadastro já concluído, não envia outra conclusão', async () => {
    await tela.abrir(preparado());

    await tela.prepararConclusao(concluido());

    expect(confirmacao().open).toBe(false);
    semConclusao();
  });
});

import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SituacaoDoDocumentoDoResultadoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';

import {
  CAMPOS,
  CAMPOS_DIVULGAVEIS,
  CONFERENCIA,
  ENDERECO_DA_CHAMADA,
  PESSOAS,
  type TelaDoResultado,
} from '../resultado-preliminar.testing';
import {
  DOCUMENTO,
  DOCUMENTOS,
  abrirConferencia,
  andamento,
  areaDaConferencia,
  comLista,
  lista,
  tituloDaLista,
} from './lista-da-chamada.testing';

const { EM_GERACAO, PRONTO, FALHOU, DESCARTADO } = SituacaoDoDocumentoDoResultadoCodigo;
const SEM_CONFIRMACAO = 'Não recebemos a confirmação. Confira a situação antes de tentar de novo.';

const problema = (status: number, extra: object = {}) => ({
  type: 'about:blank',
  title: 'Recusa',
  status,
  code: 'uniplus.selecao.resultado_da_chamada.avaliacao_pendente',
  traceId: 't',
  ...extra,
});

const indisponivel = (tela: TelaDoResultado, nome: string) =>
  tela.botao(nome)?.getAttribute('aria-disabled');

const DESATUALIZADA = {
  codigo: 'uniplus.selecao.documento_do_resultado.documento_desatualizado',
  mensagem: 'A lista mudou.',
};

/** Pede o fechamento e devolve o pedido, ainda sem resposta. */
async function pedirFechamento(tela: TelaDoResultado, botao = 'Fechar a lista') {
  await tela.clicar(botao);
  return tela.api.expectOne(DOCUMENTOS);
}

/**
 * Perde a resposta do pedido, entrega a releitura da conferência e devolve a chave do pedido
 * perdido e a do fechamento pedido em seguida.
 */
async function fecharDeNovoSemTerTidoResposta(
  tela: TelaDoResultado,
  botao: string,
  releitura: ReturnType<typeof comLista>,
) {
  const perdido = await pedirFechamento(tela, botao);
  perdido.error(new ProgressEvent('error'));
  await tela.atualizar();
  await tela.responder(CONFERENCIA, releitura);
  const seguinte = await pedirFechamento(tela, 'Fechar a lista de novo');
  const chave = (pedido: typeof perdido) => pedido.request.headers.get('Idempotency-Key');
  return { perdida: chave(perdido), seguinte: chave(seguinte) };
}

describe('Fechamento da lista da chamada', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify({ ignoreCancelled: true }));

  it('oferece fechar quando não há lista, sem decidir se pode', async () => {
    const impedimentos = [{ codigo: 'avaliacao', mensagem: 'Faltam 2 avaliações.' }];
    const tela = await abrirConferencia(comLista(null, { impedimentos }));

    expect(andamento(tela)).toBe('A lista ainda não foi fechada.');
    expect(indisponivel(tela, 'Fechar a lista')).toBeNull();
    expect(tela.texto()).not.toContain('Publicar resultado');
  });

  it('pede uma vez, com chave, e o segundo clique não repete o pedido', async () => {
    const tela = await abrirConferencia();

    const pedido = await pedirFechamento(tela);
    await tela.clicar('Fechar a lista');

    tela.api.expectNone(DOCUMENTOS);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(andamento(tela)).toBe('O fechamento da lista está em andamento.');
    expect(indisponivel(tela, 'Fechar a lista')).toBe('true');
    expect(indisponivel(tela, 'Conferir de novo')).toBe('true');
    expect(document.activeElement).toBe(tituloDaLista());
  });

  it('relê a conferência depois da resposta, sem consultar de novo as pessoas', async () => {
    const tela = await abrirConferencia();

    const pedido = await pedirFechamento(tela);
    pedido.flush(lista(PRONTO));
    await tela.atualizar();
    await tela.responder(CONFERENCIA, comLista(lista(PRONTO)));
    await tela.responder(DOCUMENTO, lista(PRONTO));

    expect(tela.pedidos(PESSOAS)).toHaveLength(0);
    expect(andamento(tela)).toBe('Situação da lista: Pronto.');
    expect(tela.botao('Fechar a lista')).toBeUndefined();
    expect(tela.botao('Baixar lista-da-chamada.pdf')).toBeDefined();
    expect(document.activeElement).toBe(tituloDaLista());
  });

  it('mostra juntas as recusas, com o texto da API, até a pessoa conferir de novo', async () => {
    const tela = await abrirConferencia();
    const pedido = await pedirFechamento(tela);
    const errors = [
      { code: 'a', message: 'Há 2 pessoas sem banca.' },
      { code: 'b', message: 'Faltam 3 avaliações.' },
    ];

    pedido.flush(problema(422, { errors }), {
      status: 422,
      statusText: 'recusa',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await tela.atualizar();
    await tela.responder(CONFERENCIA, comLista(null));

    const alerta = tela.raiz().querySelector('sel-documentos-gerados [role="alert"]');
    expect(alerta?.textContent).toContain('Não foi possível fechar a lista');
    expect([...(alerta?.querySelectorAll('li') ?? [])].map((li) => li.textContent?.trim())).toEqual(
      ['Há 2 pessoas sem banca. (código a)', 'Faltam 3 avaliações. (código b)'],
    );

    // O código da recusa é uma palavra longa: sem quebrar dentro dela, a tela estreita transborda.
    expect(alerta?.querySelector('ul')?.classList.contains('wrap-anywhere')).toBe(true);

    await tela.clicar('Conferir de novo');
    await tela.responder(CONFERENCIA, comLista(null));
    await tela.responder(PESSOAS, []);
    expect(tela.texto()).not.toContain('Faltam 3 avaliações.');
  });

  it('sem resposta, relê antes de oferecer de novo e repete com a mesma chave', async () => {
    const tela = await abrirConferencia();

    const pedido = await pedirFechamento(tela);
    const chave = pedido.request.headers.get('Idempotency-Key');
    pedido.error(new ProgressEvent('error'));
    await tela.atualizar();

    expect(tela.texto()).toContain(SEM_CONFIRMACAO);
    expect(indisponivel(tela, 'Fechar a lista')).toBe('true');
    await tela.clicar('Fechar a lista');
    tela.api.expectNone(DOCUMENTOS);

    await tela.responder(CONFERENCIA, comLista(null));
    expect(tela.texto()).toContain(SEM_CONFIRMACAO);
    const segundo = await pedirFechamento(tela);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(chave);
  });

  it('quando a releitura mostra a lista, tira o aviso de falta de resposta', async () => {
    const tela = await abrirConferencia();

    (await pedirFechamento(tela)).error(new ProgressEvent('error'));
    await tela.atualizar();
    await tela.responder(CONFERENCIA, comLista(lista(EM_GERACAO)));

    expect(tela.texto()).not.toContain(SEM_CONFIRMACAO);
    expect(andamento(tela)).toBe('O fechamento da lista está em andamento.');
  });

  it('se a releitura falha, mantém os dados e não oferece fechar até ler de novo', async () => {
    const tela = await abrirConferencia();

    (await pedirFechamento(tela)).error(new ProgressEvent('error'));
    await tela.atualizar();
    await tela.responder(CONFERENCIA, problema(500), { status: 500 });

    expect(tela.texto()).toContain('Os dados abaixo são da última leitura.');
    expect(tela.texto()).toContain(SEM_CONFIRMACAO);
    expect(tela.botao('Fechar a lista')?.getAttribute('aria-describedby')).toBe(
      'conferencia-por-reler',
    );
    await tela.clicar('Fechar a lista');
    tela.api.expectNone(DOCUMENTOS);

    await tela.clicar('Tentar novamente');
    await tela.responder(CONFERENCIA, comLista(null));
    expect(indisponivel(tela, 'Fechar a lista')).toBeNull();
    expect(tela.texto()).not.toContain('Os dados abaixo são da última leitura.');
  });

  const nova = { id: 'lista-2' };
  for (const [caso, releitura] of [
    ['falhou', comLista(lista(FALHOU, nova))],
    ['foi descartada', comLista(lista(DESCARTADO, nova))],
    ['ficou desatualizada', comLista(lista(PRONTO, nova), { impedimentos: [DESATUALIZADA] })],
  ] as const) {
    it(`sem resposta, a lista nova que ${caso} é fechada de novo com outra chave`, async () => {
      const tela = await abrirConferencia();

      const chaves = await fecharDeNovoSemTerTidoResposta(tela, 'Fechar a lista', releitura);

      expect(chaves.seguinte).toBeTruthy();
      expect(chaves.seguinte).not.toBe(chaves.perdida);
    });
  }

  it('sem resposta, outra lista no lugar da antiga leva o fechamento a outra chave', async () => {
    const tela = await abrirConferencia(comLista(lista(FALHOU)));

    const releitura = comLista(lista(FALHOU, nova));
    const chaves = await fecharDeNovoSemTerTidoResposta(tela, 'Fechar a lista de novo', releitura);

    expect(chaves.seguinte).not.toBe(chaves.perdida);
  });

  it('sem resposta e só com a lista antiga na releitura, repete com a mesma chave', async () => {
    const antiga = comLista(lista(FALHOU));
    const tela = await abrirConferencia(antiga);

    const chaves = await fecharDeNovoSemTerTidoResposta(tela, 'Fechar a lista de novo', antiga);

    expect(chaves.seguinte).toBe(chaves.perdida);
  });

  for (const [status, aviso] of [
    [403, 'Você não tem acesso a esta consulta'],
    [404, 'Resultado não encontrado ou sem permissão nesta fase'],
  ] as const) {
    it(`com ${status} no pedido, retira tudo e leva o foco à área`, async () => {
      const tela = await abrirConferencia();

      (await pedirFechamento(tela)).flush(problema(status), {
        status,
        statusText: 'recusa',
        headers: { 'Content-Type': 'application/problem+json' },
      });
      await tela.atualizar();

      expect(tela.texto()).toContain(aviso);
      expect(tela.raiz().querySelector('table')).toBeNull();
      expect(tela.raiz().querySelector('sel-lista-da-chamada')).toBeNull();
      expect(document.activeElement).toBe(areaDaConferencia(tela));
      tela.api.expectNone(CONFERENCIA);
    });
  }

  it('não usa a resposta do pedido feito em outra chamada', async () => {
    const tela = await abrirConferencia();
    const anterior = await pedirFechamento(tela);
    const outra = CONFERENCIA.replace('chamada-1', 'chamada-2');

    await TestBed.inject(Router).navigateByUrl(
      ENDERECO_DA_CHAMADA.replace('chamada-1', 'chamada-2'),
    );
    await tela.atualizar();
    expect(tela.raiz().querySelector('sel-lista-da-chamada')).toBeNull();
    await tela.responder(outra, comLista(null, { chamadaId: 'chamada-2' }));
    await tela.responder(CAMPOS, CAMPOS_DIVULGAVEIS);
    await tela.responder(`${outra}/pessoas`, []);
    anterior.flush(lista(PRONTO));
    await tela.atualizar();

    expect(andamento(tela)).toBe('A lista ainda não foi fechada.');
    expect(indisponivel(tela, 'Fechar a lista')).toBeNull();
    tela.api.expectNone(outra);
  });

  it('não usa a resposta do pedido feito por outra conta', async () => {
    const tela = await abrirConferencia();
    const anterior = await pedirFechamento(tela);

    await tela.entrarComOutraConta();
    await tela.responder(CONFERENCIA, comLista(null));
    await tela.responder(CAMPOS, CAMPOS_DIVULGAVEIS);
    await tela.responder(PESSOAS, []);
    anterior.flush(lista(PRONTO));
    await tela.atualizar();

    expect(andamento(tela)).toBe('A lista ainda não foi fechada.');
    tela.api.expectNone(CONFERENCIA);
  });
});

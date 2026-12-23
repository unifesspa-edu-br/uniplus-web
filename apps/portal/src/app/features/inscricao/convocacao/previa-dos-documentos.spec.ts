import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AvaliacaoDaConvocacaoRequest } from '@uniplus/shared-data/selecao';

import { recusaDaApi } from './convocacao.testing';
import {
  LAUDO,
  PaginaComDocumentos,
  RENDA,
  abertoComDocumentos,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';
import { PreviaDosDocumentos } from './previa-dos-documentos';

describe('a lista de documentos conforme as respostas', () => {
  let pagina: PaginaComDocumentos;

  beforeEach(async () => {
    pagina = await PaginaComDocumentos.abrir();
  });
  afterEach(() => pagina.encerrar());

  const documentosDaPrevia = (): readonly string[] =>
    (previa().naTela()?.documentos?.fases ?? []).flatMap((fase) =>
      fase.documentos.map((documento) => documento.nome),
    );
  const previa = (): PreviaDosDocumentos =>
    pagina.fixture.debugElement.injector.get(PreviaDosDocumentos);
  const comRenda = documentosDaFase(documentoPedido(LAUDO), documentoPedido(RENDA));

  it('parte da que veio com o formulário, sem consultar', async () => {
    await pagina.assentar(10_000);
    expect(documentosDaPrevia()).toEqual([LAUDO]);
  });

  it('muda quando uma resposta muda, sem gravar nada', async () => {
    pagina.digitar('ESCOLA', 'Escola N');
    await pagina.assentar(200);
    pagina.digitar('ESCOLA', 'Escola Nova');
    const pedido = await pagina.pedidoDaPrevia();
    const corpo = pedido.request.body as AvaliacaoDaConvocacaoRequest;
    expect(corpo.respostas).toMatchObject({ ESCOLA: 'Escola Nova' });
    expect(Object.keys(corpo).sort()).toEqual(['grupos', 'respostas']);
    await pagina.atender(pedido, comRenda);

    expect(documentosDaPrevia()).toEqual([LAUDO, RENDA]);
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    expect(pagina.cenario.pedidos.some((p) => p.method === 'PUT')).toBe(false);
  });

  it('descarta a resposta de uma consulta anterior à última mudança', async () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    const antiga = await pagina.pedidoDaPrevia();
    pagina.digitar('ESCOLA', 'Escola Novíssima');
    await pagina.assentar(100);
    await pagina.atender(antiga, comRenda);
    expect(documentosDaPrevia()).toEqual([LAUDO]);

    await pagina.atender(await pagina.pedidoDaPrevia(), documentosDaFase());
    expect(documentosDaPrevia()).toEqual([]);
  });

  it('salvar o que está na tela traz a lista pronta, sem nova consulta', async () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    await pagina.atender(
      pagina.salvar(),
      abertoComDocumentos(2, { respostas: { ESCOLA: 'Escola Nova' }, documentos: comRenda }),
    );

    expect(documentosDaPrevia()).toEqual([LAUDO, RENDA]);
    const consultaJaAgendada = await pagina.pedidoDaPrevia();
    await pagina.atender(consultaJaAgendada, documentosDaFase());
    expect(documentosDaPrevia()).toEqual([LAUDO, RENDA]);
  });

  it('pedida de novo por quem precisa, leva o que está preenchido e troca só a lista', async () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    await pagina.atender(await pagina.pedidoDaPrevia(), documentosDaFase(documentoPedido(LAUDO)));
    const antes = pagina.fixture.debugElement.injector.get(PreviaDosDocumentos);

    antes.pedirDeNovo();
    const pedido = await pagina.pedidoDaPrevia();
    expect(pedido.request.body).toMatchObject({ respostas: { ESCOLA: 'Escola Nova' } });
    await pagina.atender(pedido, comRenda);

    expect(documentosDaPrevia()).toEqual([LAUDO, RENDA]);
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    expect(pagina.botao('Salvar rascunho')?.getAttribute('aria-disabled')).toBeNull();
  });

  it('a falha mantém a lista, explica e pode ser repetida', async () => {
    await pagina.irAosDocumentos();
    previa().pedirDeNovo();
    await pagina.atender(await pagina.pedidoDaPrevia(), ...recusaDaApi(503, 'Sistema ocupado.'));
    expect(semEspacos(pagina.tela)).toContain('Sistema ocupado.');
    expect(pagina.documentos()).toEqual([LAUDO]);

    pagina.clicar('Tentar de novo');
    await pagina.atender(await pagina.pedidoDaPrevia(), comRenda);
    expect(pagina.documentos()).toEqual([LAUDO, RENDA]);
    expect(semEspacos(pagina.tela)).not.toContain('Sistema ocupado.');
  });
});

import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SituacaoDoDocumentoDoResultadoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
const EM_ANDAMENTO = 'O fechamento da lista está em andamento.';
const LISTA_VELHA =
  'Houve mudança nas avaliações depois do fechamento. Feche a lista de novo e colha novas assinaturas.';
const DESATUALIZADA = {
  codigo: 'uniplus.selecao.documento_do_resultado.documento_desatualizado',
  mensagem: 'A lista mudou.',
};

const recusa = (status: number) => ({
  type: 'about:blank',
  title: 'Recusa',
  status,
  code: 'uniplus.selecao.resultado_da_chamada.nao_encontrado',
  traceId: 't',
});

/** Deixa passar a primeira espera da releitura do documento em geração. */
async function esperarAReleitura(tela: TelaDoResultado): Promise<void> {
  await vi.advanceTimersByTimeAsync(5000);
  await tela.atualizar();
}

describe('Lista da chamada: acompanhar a geração', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
  });

  afterEach(() => {
    // Restaurado antes da conferência: se ela falhar, o teste seguinte começa limpo.
    vi.useRealTimers();
    TestBed.inject(HttpTestingController).verify({ ignoreCancelled: true });
  });

  it('acompanha o que já estava em geração até ficar pronto, sem botão de fechar', async () => {
    const tela = await abrirConferencia(comLista(lista(EM_GERACAO)));
    expect(andamento(tela)).toBe(EM_ANDAMENTO);
    expect(tela.botao('Fechar a lista')).toBeUndefined();

    await esperarAReleitura(tela);
    await tela.responder(DOCUMENTO, lista(PRONTO));

    expect(andamento(tela)).toBe('Situação da lista: Pronto.');
    await esperarAReleitura(tela);
    tela.api.expectNone(DOCUMENTO);
  });

  it('acompanha a geração que o próprio pedido abriu', async () => {
    const tela = await abrirConferencia();
    await tela.clicar('Fechar a lista');
    await tela.responder(DOCUMENTOS, lista(EM_GERACAO), { status: 202 });
    await tela.responder(CONFERENCIA, comLista(lista(EM_GERACAO)));

    await esperarAReleitura(tela);
    await tela.responder(DOCUMENTO, lista(PRONTO));

    expect(andamento(tela)).toBe('Situação da lista: Pronto.');
  });

  for (const [status, aviso] of [
    [403, 'Você não tem acesso a esta consulta'],
    [404, 'Resultado não encontrado ou sem permissão nesta fase'],
  ] as const) {
    it(`com ${status} durante a geração, retira tudo e leva o foco à área`, async () => {
      const tela = await abrirConferencia(comLista(lista(EM_GERACAO)));
      tituloDaLista()?.focus();

      await esperarAReleitura(tela);
      await tela.responder(DOCUMENTO, recusa(status), { status });

      expect(tela.texto()).toContain(aviso);
      expect(tela.raiz().querySelector('table')).toBeNull();
      expect(tela.raiz().querySelector('sel-lista-da-chamada')).toBeNull();
      expect(document.activeElement).toBe(areaDaConferencia(tela));
      await esperarAReleitura(tela);
      tela.api.expectNone(DOCUMENTO);
    });
  }

  it('quando a consulta falha, mantém a lista na tela e oferece tentar de novo', async () => {
    const tela = await abrirConferencia(comLista(lista(EM_GERACAO)));

    await esperarAReleitura(tela);
    await tela.responder(DOCUMENTO, recusa(500), { status: 500 });

    expect(tela.texto()).toContain('Não foi possível consultar a lista');
    expect(andamento(tela)).toBe(EM_ANDAMENTO);
    tela.botao('Tentar novamente')?.focus();
    await tela.clicar('Tentar novamente');
    await tela.responder(DOCUMENTO, lista(PRONTO));
    expect(andamento(tela)).toBe('Situação da lista: Pronto.');
    expect(document.activeElement).toBe(tituloDaLista());
  });

  it('diz por que a geração falhou e permite pedir de novo', async () => {
    const falha = {
      codigo: 'TEMPO_ESGOTADO' as const,
      rotulo: 'A geração passou do prazo máximo',
    };
    const documento = lista(FALHOU, { falha: falha as ReturnType<typeof lista>['falha'] });
    const tela = await abrirConferencia(comLista(documento));

    expect(tela.texto()).toContain('A geração passou do prazo máximo');
    await tela.clicar('Fechar a lista de novo');
    await tela.responder(DOCUMENTOS, lista(EM_GERACAO, { id: 'lista-2' }), { status: 202 });
    await tela.responder(CONFERENCIA, comLista(lista(EM_GERACAO, { id: 'lista-2' })));
    expect(andamento(tela)).toBe(EM_ANDAMENTO);
  });

  it('oferece gerar de novo quando os dados mudaram durante a geração', async () => {
    const tela = await abrirConferencia(comLista(lista(DESCARTADO)));

    expect(tela.texto()).toContain('Os dados mudaram durante a geração');
    expect(tela.botao('Fechar a lista de novo')).toBeDefined();
  });

  it('explica a lista que ficou velha quando a API diz, e fecha de novo', async () => {
    const velha = comLista(lista(PRONTO), { impedimentos: [DESATUALIZADA] });
    const tela = await abrirConferencia(velha);

    expect(tela.texto()).toContain(LISTA_VELHA);
    await tela.clicar('Fechar a lista de novo');
    await tela.responder(DOCUMENTOS, lista(PRONTO, { id: 'lista-2' }));
    expect(tela.texto()).not.toContain(LISTA_VELHA);
    await tela.responder(CONFERENCIA, comLista(lista(PRONTO, { id: 'lista-2' })));
    await tela.responder(`${DOCUMENTOS}/lista-2`, lista(PRONTO, { id: 'lista-2' }));
    expect(tela.texto()).not.toContain(LISTA_VELHA);
  });

  it('não diz que a lista pronta ficou velha sem a API dizer', async () => {
    const impedimentos = [{ codigo: 'avaliacao', mensagem: 'Faltam 2 avaliações.' }];
    const tela = await abrirConferencia(comLista(lista(PRONTO), { impedimentos }));

    expect(tela.texto()).not.toContain(LISTA_VELHA);
    expect(tela.botao('Fechar a lista de novo')).toBeUndefined();
  });

  it('mantém os dados da chamada na tela enquanto a relê', async () => {
    const tela = await abrirConferencia(comLista(lista(PRONTO)));
    const titulo = tituloDaLista();

    await tela.clicar('Conferir de novo');

    expect(tituloDaLista()).toBe(titulo);
    expect(andamento(tela)).toBe('Situação da lista: Pronto.');
    expect(tela.raiz().querySelectorAll('table').length).toBeGreaterThan(0);
    await tela.responder(CONFERENCIA, comLista(lista(PRONTO)));
    await tela.responder(DOCUMENTO, lista(PRONTO));
    await tela.responder(PESSOAS, []);
  });

  it('ignora a releitura antiga que chega depois de uma conferência mais nova', async () => {
    const tela = await abrirConferencia(comLista(lista(EM_GERACAO)));
    await esperarAReleitura(tela);
    const antiga = tela.api.expectOne(DOCUMENTO);

    await tela.clicar('Conferir de novo');
    await tela.responder(CONFERENCIA, comLista(lista(PRONTO)));
    await tela.responder(PESSOAS, []);
    antiga.flush(lista(EM_GERACAO));
    await tela.atualizar();

    expect(andamento(tela)).toBe('Situação da lista: Pronto.');
  });

  it('não volta a lista pronta para em geração quando a conferência pedida antes chega depois', async () => {
    const tela = await abrirConferencia(comLista(lista(EM_GERACAO)));
    await esperarAReleitura(tela);
    await tela.clicar('Conferir de novo');

    await tela.responder(DOCUMENTO, lista(PRONTO));
    await tela.responder(CONFERENCIA, comLista(lista(EM_GERACAO)));
    await tela.responder(PESSOAS, []);

    expect(andamento(tela)).toBe('Situação da lista: Pronto.');
    await esperarAReleitura(tela);
    tela.api.expectNone(DOCUMENTO);
  });

  it('ao trocar de chamada, não mostra a lista da anterior nem com a resposta atrasada', async () => {
    const tela = await abrirConferencia(comLista(lista(EM_GERACAO)));
    await esperarAReleitura(tela);
    const antiga = tela.api.expectOne(DOCUMENTO);
    const outra = CONFERENCIA.replace('chamada-1', 'chamada-2');

    await TestBed.inject(Router).navigateByUrl(
      ENDERECO_DA_CHAMADA.replace('chamada-1', 'chamada-2'),
    );
    await tela.atualizar();
    expect(tela.raiz().querySelector('sel-lista-da-chamada')).toBeNull();

    await tela.responder(outra, comLista(null, { chamadaId: 'chamada-2' }));
    await tela.responder(CAMPOS, CAMPOS_DIVULGAVEIS);
    await tela.responder(`${outra}/pessoas`, []);
    antiga.flush(lista(PRONTO));
    await tela.atualizar();

    expect(andamento(tela)).toBe('A lista ainda não foi fechada.');
    await esperarAReleitura(tela);
    tela.api.expectNone(DOCUMENTO);
  });
});

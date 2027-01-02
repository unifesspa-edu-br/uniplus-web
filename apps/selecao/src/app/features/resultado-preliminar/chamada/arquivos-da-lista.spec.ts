import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SituacaoDoDocumentoDoResultadoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TelaDoResultado } from '../resultado-preliminar.testing';
import {
  ARQUIVO_DA_LISTA,
  DOCUMENTO,
  abrirConferencia,
  comLista,
  lista,
} from './lista-da-chamada.testing';

const { PRONTO } = SituacaoDoDocumentoDoResultadoCodigo;
const SEM_PERMISSAO = 'A sua conta não pode abrir os arquivos desta lista.';
const BAIXAR = `Baixar ${ARQUIVO_DA_LISTA.nome}`;
const ACESSO = `${DOCUMENTO}/arquivos/${ARQUIVO_DA_LISTA.id}/acesso`;

const ACESSO_DADO = {
  url: 'https://arquivos.exemplo/lista.pdf',
  expiraEm: '2027-02-06T12:20:00Z',
};

const arquivos = (tela: TelaDoResultado) => tela.raiz().querySelector('sel-arquivos-para-assinar');

/** O que o navegador mostra e guarda fora da tela. */
const foraDaTela = () => ({
  rota: TestBed.inject(Router).url,
  endereco: location.href,
  titulo: document.title,
  local: Object.entries(localStorage),
  sessao: Object.entries(sessionStorage),
});

describe('Lista da chamada: abrir os arquivos', () => {
  afterEach(() => {
    // Restaurado antes da conferência: se ela falhar, o teste seguinte começa limpo.
    vi.restoreAllMocks();
    TestBed.inject(HttpTestingController).verify({ ignoreCancelled: true });
  });

  it('oferece baixar, assinar e enviar os arquivos da lista pronta', async () => {
    const tela = await abrirConferencia(comLista(lista(PRONTO)));

    expect(tela.texto()).toContain('Arquivos para assinar');
    expect(tela.botao(BAIXAR)).toBeDefined();
    expect(tela.texto()).toContain('Como assinar');
    expect(tela.texto()).not.toContain('clique em Publicar');
    expect(tela.raiz().querySelector('input[type="file"]')).not.toBeNull();
  });

  it('baixa pelo endereço que a API dá na hora, e só então', async () => {
    const baixados: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      baixados.push(this.href);
    });
    const tela = await abrirConferencia(comLista(lista(PRONTO)));
    tela.api.expectNone(ACESSO);

    await tela.clicar(BAIXAR);
    await tela.responder(ACESSO, ACESSO_DADO);

    expect(baixados).toEqual([ACESSO_DADO.url]);
  });

  it('mostra o motivo quando a API recusa o arquivo', async () => {
    const tela = await abrirConferencia(comLista(lista(PRONTO)));

    await tela.clicar(BAIXAR);
    const recusa = {
      type: 'about:blank',
      title: 'O arquivo não está mais disponível',
      status: 422,
      code: 'uniplus.selecao.documento_do_resultado.arquivo_apagado',
      traceId: 't',
    };
    await tela.responder(ACESSO, recusa, { status: 422 });

    expect(tela.texto()).toContain('O arquivo não está mais disponível');
  });

  for (const [quem, resposta] of [
    ['a conferência', comLista(lista(PRONTO), { contaPodeAbrirArquivos: false })],
    ['a lista', comLista(lista(PRONTO, { contaPodeAbrirArquivos: false }))],
  ] as const) {
    it(`quando ${quem} diz que a conta não abre, explica, não oferece baixar e deixa enviar`, async () => {
      const tela = await abrirConferencia(resposta);
      await tela.responder(DOCUMENTO, lista(PRONTO, { contaPodeAbrirArquivos: false }));

      expect(tela.texto()).toContain(SEM_PERMISSAO);
      expect(tela.texto()).toContain('Último envio: Ainda não enviado');
      expect(tela.botao(BAIXAR)).toBeUndefined();
      expect(tela.raiz().querySelector('input[type="file"]')).not.toBeNull();
    });
  }

  it('não oferece os arquivos da lista que ficou velha', async () => {
    const impedimentos = [
      {
        codigo: 'uniplus.selecao.documento_do_resultado.documento_desatualizado',
        mensagem: 'A lista mudou.',
      },
    ];
    const tela = await abrirConferencia(comLista(lista(PRONTO), { impedimentos }));

    expect(arquivos(tela)).toBeNull();
    expect(tela.texto()).not.toContain(SEM_PERMISSAO);
  });

  it('abrir o arquivo não muda o endereço nem o título e não grava no navegador', async () => {
    const abrir = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const gravar = vi.spyOn(Storage.prototype, 'setItem');
    const tela = await abrirConferencia(comLista(lista(PRONTO)));
    const antes = foraDaTela();

    await tela.clicar(BAIXAR);
    await tela.responder(ACESSO, ACESSO_DADO);

    expect(abrir).toHaveBeenCalledOnce();
    expect(foraDaTela()).toEqual(antes);
    expect(gravar).not.toHaveBeenCalled();
  });
});

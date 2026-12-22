import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { LeituraDosPreliminaresAbertos } from './leitura-dos-preliminares-abertos';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { identificadorDoCiclo } from './ciclos-novos-da-retificacao';
import { ciclo, consulta, produto, pedidoDeRetificacao } from './preliminares.testing';
import { ato } from '../publicacoes/publicacoes-do-processo.page.testing';
import {
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  iniciarPagina,
  montarPagina,
  processoNaSituacao,
  responderAndamento,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

const headers = new HttpHeaders();
async function abrir(obter: ReturnType<typeof vi.fn>) {
  montarPagina([
    {
      provide: DocumentosEAtosDoProcessoApi,
      useValue: {
        obterProdutosPrevistos: obter,
        listarDocumentosAPublicar: () => of(apiOk([], 200, headers)),
        listarAtosDoProcesso: () => of(apiOk([ato('ato')], 200, headers)),
      },
    },
  ]);
  const pagina = iniciarPagina();
  document.body.appendChild(pagina.nativeElement);
  const http = TestBed.inject(HttpTestingController);
  http
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  responderAndamento(http, PROCESSO_ID, 3);
  http
    .expectOne(rotaDaConfiguracao(PROCESSO_ID))
    .flush(documentoDaVersao('Processo'), comEtag('"v3"'));
  await atualizar(pagina);
  return {
    pagina,
    http,
    tela: pagina.nativeElement as HTMLElement,
    publicacao: pagina.debugElement.injector.get(PublicacaoDaRetificacao),
  };
}
async function atualizar(pagina: ReturnType<typeof iniciarPagina>) {
  await tick();
  pagina.detectChanges();
  await tick();
  pagina.detectChanges();
}
function limpar(
  pagina: ReturnType<typeof iniciarPagina>,
  tela: HTMLElement,
  http: HttpTestingController,
) {
  http.verify();
  pagina.destroy();
  tela.remove();
}
const problemaDoCiclo = {
  title: 'Confira',
  code: 'recusa',
  status: 422,
  errors: [
    {
      field: 'ciclosNovos[0]',
      message: 'Ciclo recusado',
      code: 'uniplus.selecao.retificacao.ciclo_novo_de_item_sem_preliminar_aberto',
    },
  ],
};
const statusDaRecusa = {
  status: 422,
  statusText: 'Unprocessable Entity',
  headers: { 'Content-Type': 'application/problem+json' },
};
function recusarCiclo(http: HttpTestingController): void {
  http
    .expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`)
    .flush(problemaDoCiclo, statusDaRecusa);
}
const pedidoComCiclo = { ...pedidoDeRetificacao(), ciclosNovos: [ciclo] };
const respostaAberta = apiOk(consulta([produto({ cicloNovoNaRetificacao: ciclo })]), 200, headers);
function textoDaRecusa(): string | null | undefined {
  const caixa = document.getElementById(identificadorDoCiclo(ciclo));
  expect(caixa).not.toBeNull();
  return document.getElementById(caixa?.getAttribute('aria-describedby') ?? '')?.textContent;
}

describe('Leitura dos resultados na página', () => {
  it('mantém a recusa junto do item sem reler a lista', async () => {
    const obter = vi.fn().mockReturnValue(of(respostaAberta));
    const { pagina, http, tela, publicacao } = await abrir(obter);
    expect(obter).toHaveBeenCalledTimes(1);
    void publicacao.envio.enviar(PROCESSO_ID, pedidoComCiclo, '"v3"');
    recusarCiclo(http);
    await atualizar(pagina);
    expect(obter).toHaveBeenCalledTimes(1);
    expect(textoDaRecusa()).toContain('Ciclo recusado');
    limpar(pagina, tela, http);
  });
  it('relê na recusa e foca a lista que aparece depois', async () => {
    const obter = vi
      .fn()
      .mockReturnValueOnce(of(apiOk(consulta(), 200, headers)))
      .mockReturnValue(
        of(apiOk(consulta([produto({ cicloNovoNaRetificacao: ciclo })]), 200, headers)),
      );
    const { pagina, http, tela, publicacao } = await abrir(obter);
    const pedido = pedidoDeRetificacao();
    void publicacao.envio.enviar(PROCESSO_ID, pedido, '"v3"');
    http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`).flush(
      {
        title: 'Confira',
        code: 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado',
        status: 422,
      },
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await atualizar(pagina);
    expect(obter).toHaveBeenCalledTimes(2);
    expect(document.activeElement?.id).toBe('retificacao-ciclos-novos');
    const outroBotao = tela.querySelector<HTMLButtonElement>('button');
    outroBotao?.focus();
    pagina.debugElement.injector.get(LeituraDosPreliminaresAbertos).tentarDeNovo();
    await atualizar(pagina);
    expect(document.activeElement).toBe(outroBotao);
    publicacao.arquivos.edital.arquivos.set([
      {
        id: 'edital',
        nome: 'Edital',
        nomeArquivo: 'edital.pdf',
        progress: 100,
        fase: 'confirmado',
        documentoAPublicarId: 'documento',
      },
    ]);
    publicacao.ato.formulario.controls.ato.controls.ano.setValue('2027');
    publicacao.ato.formulario.controls.ato.controls.dataDoAto.setValue({
      texto: '2027-01-15',
      incompleta: false,
    });
    publicacao.ciclos.marcar(publicacao.ciclos.disponiveis()[0], true);
    expect(publicacao.pedido()?.ciclosNovos).toEqual([ciclo]);
    expect((await axe.run(tela)).violations).toEqual([]);
    limpar(pagina, tela, http);
  });
  it('mostra falha acessível e permite nova tentativa', async () => {
    const problema = {
      type: 'about:blank',
      title: 'Falha na consulta',
      status: 403,
      code: 'sem_permissao',
      traceId: '',
    };
    const obter = vi
      .fn()
      .mockReturnValueOnce(of(apiFailure(problema, 403, headers)))
      .mockReturnValueOnce(of(apiOk(consulta(), 200, headers)));
    const { pagina, http, tela } = await abrir(obter);
    expect(tela.textContent).toContain('Falha na consulta');
    expect((await axe.run(tela)).violations).toEqual([]);
    [...tela.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Tentar novamente'))
      ?.click();
    await atualizar(pagina);
    expect(obter).toHaveBeenCalledTimes(2);
    expect(tela.textContent).not.toContain('Falha na consulta');
    limpar(pagina, tela, http);
  });
  it('numa falha do servidor mostra o título e não o detalhe técnico', async () => {
    const problema = {
      type: 'about:blank',
      title: 'Falha na consulta',
      status: 500,
      code: 'uniplus.internal',
      traceId: '',
      detail: 'NullReferenceException em LeitorDePublicacoes.',
    };
    const obter = vi.fn().mockReturnValue(of(apiFailure(problema, 500, headers)));
    const { pagina, http, tela } = await abrir(obter);

    expect(tela.textContent).toContain('Falha na consulta');
    expect(tela.textContent).not.toContain('NullReferenceException');
    limpar(pagina, tela, http);
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { type InscricaoRequest } from '@uniplus/shared-data/selecao';
import { InscricaoDoCandidatoHttp } from './inscricao-do-candidato.http';
import {
  botao,
  CenarioDaInscricao,
  inscricao,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

describe('Resposta HTTP de conflito da inscrição', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => {
    cenario.encerrar();
  });

  it.each([
    {
      status: 412,
      codigo: 'precondicao_falhou',
      titulo: 'O If-Match não corresponde ao estado atual da inscrição',
      detalhe:
        'O If-Match informado não corresponde ao estado atual da inscrição — releia e refaça a operação.',
    },
    {
      status: 409,
      codigo: 'conflito_de_concorrencia',
      titulo: 'Esta inscrição foi alterada por outra operação',
      detalhe: 'Esta inscrição foi alterada concorrentemente. Tente novamente.',
      retryable: true,
    },
  ])('mostra o conflito para a resposta HTTP $status da API', async (resposta) => {
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    const httpReal = TestBed.runInInjectionContext(() => new InscricaoDoCandidatoHttp());
    Object.defineProperty(cenario.servico, resposta.status === 412 ? 'salvar' : 'submeter', {
      value: (processo: string, dados: InscricaoRequest, eTag: string) =>
        resposta.status === 412
          ? httpReal.salvar(processo, dados, eTag)
          : httpReal.submeter(processo, dados, eTag),
    });
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, eTag: '"novo"' });

    if (resposta.status !== 412) await cenario.irAoUltimoPasso(tela);
    botao(tela, resposta.status === 412 ? 'Salvar rascunho' : 'Enviar inscrição').click();
    const pedido = TestBed.inject(HttpTestingController).expectOne((r) =>
      resposta.status === 412
        ? r.method === 'PUT' && r.url.endsWith('/inscricao')
        : r.method === 'POST' && r.url.endsWith('/inscricao/envio'),
    );
    expect(pedido.request.headers.get('If-Match')).toBe('"inscricao-1:1"');
    const code = `uniplus.selecao.inscricao.${resposta.codigo}`;
    pedido.flush(
      {
        type: `https://unifesspa-edu-br.github.io/uniplus-developers/erros/${code}`,
        title: resposta.titulo,
        status: resposta.status,
        detail: resposta.detalhe,
        instance: 'urn:uuid:01900000-0000-7000-8000-000000000000',
        code,
        ...(resposta.retryable ? { retryable: true } : {}),
        traceId: '01900000000070008000000000000000',
      },
      {
        status: resposta.status,
        statusText: 'Erro',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await cenario.atenderOFormulario();

    const mensagem =
      'Recarregamos a inscrição. Outra janela alterou suas respostas. Confira e tente novamente.';
    const alerta = tela.querySelector('ui-alert[heading="A inscrição foi atualizada"]');
    expect(alerta?.textContent).toContain(mensagem);
    expect(alerta?.querySelector('[role="alert"], [aria-live]')).toBeNull();
    expect(tela.querySelector('ui-regiao-de-aviso')?.textContent).toBe(mensagem);
    expect(tela.textContent).not.toContain('Não conseguimos confirmar a gravação');
  });
});

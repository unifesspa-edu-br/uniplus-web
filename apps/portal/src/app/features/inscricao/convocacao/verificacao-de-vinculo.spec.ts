import { runInInjectionContext, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  type FormularioDaConvocacaoDto,
  SituacaoDoVinculoAtivoCodigo as Situacao,
} from '@uniplus/shared-data/selecao';
import { FormularioDoCandidatoComponent } from '@uniplus/shared-inscricao/formulario';

import { consultaDeVinculo, recusaDaApi } from './convocacao.testing';
import {
  LAUDO,
  PaginaComDocumentos,
  RENDA,
  abertoComDocumentos,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';
import { type FormularioDaPrevia, PreviaDosDocumentos } from './previa-dos-documentos';

const { PENDENTE, COM_VINCULO, SEM_VINCULO, NAO_SE_APLICA } = Situacao;
const COM_RENDA = documentosDaFase(documentoPedido(LAUDO), documentoPedido(RENDA));

const aberto = (
  codigo: Situacao,
  ajustes: Partial<FormularioDaConvocacaoDto> = {},
): FormularioDaConvocacaoDto =>
  abertoComDocumentos(1, { consultaDeVinculo: consultaDeVinculo(codigo), ...ajustes });

describe('a lista de documentos depois da verificação do vínculo', () => {
  let pagina: PaginaComDocumentos;

  beforeEach(async () => {
    pagina = await PaginaComDocumentos.abrir(aberto(PENDENTE));
  });
  afterEach(() => pagina.encerrar());

  const responderVerificacao = (codigo: Situacao): Promise<void> =>
    pagina.atender(pagina.cenario.pedidoDeVerificar(), consultaDeVinculo(codigo));
  const avaliacoes = (): number =>
    pagina.cenario.pedidos.filter((p) => p.url.endsWith('/avaliacoes')).length;

  it('pede a lista quando o formulário aparece depois do resultado do vínculo', async () => {
    const injector = pagina.fixture.debugElement.injector;
    const previa = injector.get(PreviaDosDocumentos);
    const formulario = signal<FormularioDaPrevia | undefined>(undefined);
    const componente = pagina.fixture.debugElement.query(
      By.directive(FormularioDoCandidatoComponent),
    ).componentInstance as FormularioDoCandidatoComponent;
    runInInjectionContext(injector, () => previa.acompanhar(formulario));
    await pagina.assentar();

    await responderVerificacao(COM_VINCULO);
    await pagina.assentar(10_000);
    expect(avaliacoes()).toBe(0);
    formulario.set(componente);
    await pagina.atender(await pagina.pedidoDaPrevia(), COM_RENDA);
    await pagina.assentar(10_000);

    expect(avaliacoes()).toBe(1);
    await pagina.irAosDocumentos();
    expect(pagina.documentos()).toEqual([LAUDO, RENDA]);
  });

  it('é pedida de novo com o que está preenchido, sem mudar as respostas nem a versão', async () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    await pagina.atender(await pagina.pedidoDaPrevia(), documentosDaFase(documentoPedido(LAUDO)));
    await responderVerificacao(COM_VINCULO);
    const pedido = await pagina.pedidoDaPrevia();
    expect(pedido.request.body).toMatchObject({ respostas: { ESCOLA: 'Escola Nova' } });
    await pagina.atender(pedido, COM_RENDA);

    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    await pagina.irAosDocumentos();
    expect(pagina.documentos()).toEqual([LAUDO, RENDA]);
    const salvamento = pagina.salvar();
    expect(salvamento.request.headers.get('If-Match')).toBe('"revisao-1"');
    await pagina.atender(salvamento, aberto(COM_VINCULO, { documentos: COM_RENDA }));
  });

  it.each([SEM_VINCULO, NAO_SE_APLICA])('também é pedida com o resultado %s', async (codigo) => {
    await responderVerificacao(codigo);
    await pagina.atender(await pagina.pedidoDaPrevia(), documentosDaFase());

    await pagina.assentar(10_000);
    expect(avaliacoes()).toBe(1);
  });

  it('fica na tela enquanto a nova não chega, e também se ela falhar', async () => {
    await pagina.irAosDocumentos();
    await responderVerificacao(COM_VINCULO);
    const pedido = await pagina.pedidoDaPrevia();
    expect(pagina.documentos()).toEqual([LAUDO]);
    await pagina.atender(pedido, ...recusaDaApi(503, 'Sistema ocupado.'));

    expect(semEspacos(pagina.tela)).toContain('Sistema ocupado.');
    expect(pagina.documentos()).toEqual([LAUDO]);
  });

  it('não é pedida quando a verificação continua pendente, e segue na tela', async () => {
    await pagina.irAosDocumentos();
    await responderVerificacao(PENDENTE);
    // A entrada nos documentos durante a primeira verificação vale outra.
    await responderVerificacao(PENDENTE);

    await pagina.assentar(10_000);
    expect(avaliacoes()).toBe(0);
    expect(pagina.documentos()).toEqual([LAUDO]);
  });

  it('é pedida outra vez quando o salvamento devolve a que foi montada sem o resultado', async () => {
    const salvamento = pagina.salvar();
    await responderVerificacao(COM_VINCULO);
    await pagina.atender(salvamento, aberto(PENDENTE, { eTag: '"revisao-2"' }));
    await pagina.atender(await pagina.pedidoDaPrevia(), COM_RENDA);

    await pagina.irAosDocumentos();
    expect(pagina.documentos()).toEqual([LAUDO, RENDA]);
  });

  it('não é pedida quando chega com o resultado, junto do formulário salvo', async () => {
    const salvamento = pagina.salvar();
    await pagina.atender(salvamento, aberto(COM_VINCULO, { documentos: COM_RENDA }));
    await responderVerificacao(PENDENTE);

    await pagina.assentar(10_000);
    expect(avaliacoes()).toBe(0);
  });
});

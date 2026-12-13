import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  PapelDaPublicacaoPrevistaCodigo,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { expect, it, vi } from 'vitest';
import {
  exigenciaNova,
  regraDeDocumento,
} from '../../wizard/shared/exigencias/exigencias-documentais';
import { dtoComCronograma } from '../../wizard/shared/hidratacao.testing';
import { faseDoServidor } from '../../wizard/shared/cronograma-do-servidor.testing';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import {
  responderAnalise,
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
} from '../retificacao.testing';
import { VersoesAnteriores } from './versoes-anteriores.service';

const fase = { chave: 'fase', tipoFaseCodigo: 'INSCRICAO', noMesmoMomentoDaAnterior: false };
const retirada = {
  chave: 'retirada',
  faseChave: 'fase',
  tipoDocumentoCodigo: 'DOC',
  obrigatorio: true,
};
const mantida = { ...retirada, chave: 'mantida' };
const incluida = { ...retirada, chave: 'incluida' };

async function atualizar(tela: ReturnType<typeof iniciarPagina>) {
  await tick();
  tela.detectChanges();
  await tick();
  tela.detectChanges();
}
function preencher(publicacao: PublicacaoDaRetificacao) {
  const ato = publicacao.ato.formulario.controls;
  ato.motivo.setValue('Correção dos documentos');
  ato.ato.controls.tipoAtoCodigo.setValue('PORTARIA');
  ato.ato.controls.orgao.setValue('Reitoria');
  ato.ato.controls.serie.setValue('1');
  ato.ato.controls.ano.setValue('2027');
  ato.ato.controls.dataDoAto.setValue({ texto: '2027-01-15', incompleta: false });
  ato.ato.controls.assinante.setValue('Reitoria');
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
}

function desfazerRetirada(elemento: HTMLElement) {
  elemento.querySelector<HTMLButtonElement>('[data-exigencia="retirada"]')?.click();
}

it.each([
  [
    'uniplus.selecao.regra_de_comprovacao.documento_obrigatorio',
    'A regra de documento não informa o documento exigido.',
  ],
  ['uniplus.selecao.retificacao.fase_concluida_alterada', 'Mensagem da API para fase concluída.'],
  [
    'uniplus.selecao.retificacao.alteracao_ainda_nao_aceita',
    'Mensagem da API para alteração não aceita.',
  ],
  [
    'uniplus.selecao.prazo_de_emissao.escolha_nao_declarada',
    'Mensagem da API para prazo não escolhido.',
  ],
])('preserva edição e mostra a recusa %s na linha e no resumo', async (codigo, mensagem) => {
  montarPagina();
  TestBed.overrideProvider(CatalogoDeDocumentos, {
    useValue: {
      tiposDocumento: signal([{ codigo: 'DOC', nome: 'Documento fictício' }]),
      carregar: vi.fn(),
    },
  });
  TestBed.overrideProvider(VersoesAnteriores, {
    useValue: {
      estado: signal({ estado: 'lendo' }),
      retiradasAntes: signal({ restauraveis: [], chavesDeVersoesAnteriores: [] }),
      ler: vi.fn(),
    },
  });
  const http = TestBed.inject(HttpTestingController);
  const tela = iniciarPagina();
  http
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  const documento = {
    ...documentoDaVersao('Processo fictício', 1),
    cronograma: { fases: [fase] },
    documentosExigidos: { exigencias: [retirada, mantida], regrasDeComprovacao: [] },
  };
  responderAndamento(http, PROCESSO_ID, 1, ['fase']);
  http.expectOne(rotaDaConfiguracao(PROCESSO_ID)).flush(documento, comEtag('"v1"'));
  await atualizar(tela);
  const publicacao = tela.debugElement.injector.get(PublicacaoDaRetificacao);
  publicacao.edicao.alterarExigencias((atuais) => ({
    ...atuais,
    retiradas: ['retirada'],
    novas: { ...atuais.novas, exigencias: [incluida] },
  }));
  preencher(publicacao);
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  [...elemento.querySelectorAll('button')]
    .find((item) => item.textContent?.includes('Enviar retificação'))
    ?.click();
  tela.detectChanges();
  await responderAnalise(http);
  tela.detectChanges();
  expect(elemento.querySelector('dialog')?.textContent).toContain('Documento fictício');
  elemento.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  const pedido = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  expect(pedido.request.body.configuracao.documentosExigidos.exigencias).toEqual([
    mantida,
    incluida,
  ]);
  pedido.flush(
    {
      title: 'Confira os dados',
      detail: 'Detalhe livre',
      code: 'uniplus.selecao.retificacao.alteracao_ainda_nao_aceita',
      status: 422,
      errors: [
        {
          field: '/documentosExigidos/exigencias/1/obrigatorio',
          code: codigo,
          message: mensagem,
        },
      ],
    },
    {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: { 'Content-Type': 'application/problem+json' },
    },
  );
  await atualizar(tela);
  expect(document.activeElement?.id).toBe('resumo-da-falha');
  expect(elemento.querySelector('#resumo-da-falha')?.textContent).toContain('Confira os dados');
  expect(elemento.querySelector('#resumo-da-falha')?.textContent).toContain('Detalhe livre');
  expect(elemento.querySelector('#resumo-da-falha')?.textContent).toContain(mensagem);
  expect(publicacao.edicao.alteracoesDasExigencias().retiradas).toEqual(['retirada']);
  verificarRecusaDoDocumento(elemento, mensagem);
  desfazerRetirada(elemento);
  tela.detectChanges();
  expect(publicacao.edicao.alteracoesDasExigencias().retiradas).toEqual([]);
  http.verify();
});

function verificarRecusaDoDocumento(elemento: HTMLElement, mensagem: string) {
  const resumo = elemento.querySelector('#resumo-da-falha');
  [...(resumo?.querySelectorAll('button') ?? [])]
    .find((botao) => botao.textContent?.includes('Documento exigido'))
    ?.click();
  expect(document.activeElement?.id).toBe('retificacao-exigencia-incluida');
  expect(elemento.querySelector('#retificacao-exigencia-incluida')?.textContent).toContain(
    mensagem,
  );
}

it('reconverte a inclusão após trocar a base com a seção fechada antes de enviar', async () => {
  const estado = signal<
    { estado: 'naoLido' } | { estado: 'lendo' } | { estado: 'lido'; documentos: [] }
  >({
    estado: 'lido',
    documentos: [],
  });
  montarPagina();
  TestBed.overrideProvider(CatalogoDeDocumentos, {
    useValue: {
      tiposDocumento: signal([{ id: 'tipo-ficticio', codigo: 'DOC', nome: 'Documento fictício' }]),
      carregando: signal(false),
      erro: signal(null),
      carregar: vi.fn(),
    },
  });
  const ler = vi.fn(() => estado.set({ estado: 'lendo' }));
  TestBed.overrideProvider(VersoesAnteriores, {
    useValue: {
      estado,
      ler,
      retiradasAntes: signal({ restauraveis: [], chavesDeVersoesAnteriores: [] }),
    },
  });
  const http = TestBed.inject(HttpTestingController);
  const tela = iniciarPagina();
  const processo = dtoComCronograma({
    ...processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO),
    cronogramaFases: [faseDoServidor({ codigo: 'INSCRICAO' })],
    etapas: [],
    formularios: [],
  });
  http.expectOne(rotaDoProcesso(PROCESSO_ID)).flush(processo);
  const documento = { ...documentoDaVersao('Processo fictício', 1), cronograma: { fases: [fase] } };
  responderAndamento(http, PROCESSO_ID, 1);
  http.expectOne(rotaDaConfiguracao(PROCESSO_ID)).flush(documento, comEtag('"v1"'));
  await atualizar(tela);
  const publicacao = tela.debugElement.injector.get(PublicacaoDaRetificacao);
  publicacao.edicao.alterarExigencias((atuais) => ({
    ...atuais,
    novas: {
      ...atuais.novas,
      rascunho: {
        regrasDeComprovacao: [regraDeDocumento(exigenciaNova('tipo-ficticio', 'INSCRICAO'))],
        emTodasAsFases: [],
      },
    },
  }));
  preencher(publicacao);
  await atualizar(tela);
  expect(publicacao.conversao.faltas()).toEqual([]);
  const base = publicacao.edicao.base();
  if (!base) throw new Error('Base não carregada');
  estado.set({ estado: 'naoLido' });
  publicacao.edicao.trocarBase({
    ...base,
    versao: 2,
    etag: '"v2"',
    documento: {
      ...documento,
      versao: 2,
      documentosExigidos: { exigencias: [{ ...mantida, chave: 'exigencia_doc' }] },
    },
  });
  expect(publicacao.conversao.faltas()[0].mensagem).toContain('ainda estão sendo preparados');
  const elemento = tela.nativeElement as HTMLElement;
  const publicar = [...elemento.querySelectorAll('button')].find((item) =>
    item.textContent?.includes('Enviar retificação'),
  );
  publicar?.click();
  tela.detectChanges();
  expect(ler).toHaveBeenCalledOnce();
  expect(elemento.querySelector('dialog')?.open).toBe(false);
  expect(elemento.querySelector('#exigencias-da-retificacao')).toBeNull();
  http.expectNone(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  estado.set({ estado: 'lido', documentos: [] });
  await atualizar(tela);
  expect(publicacao.conversao.faltas()).toEqual([]);
  publicar?.click();
  await responderAnalise(http);
  tela.detectChanges();
  elemento.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  const pedido = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  expect(pedido.request.body.configuracao.documentosExigidos.exigencias).toEqual([
    expect.objectContaining({ chave: 'exigencia_doc' }),
    expect.objectContaining({ chave: 'exigencia_doc_2', tipoDocumentoCodigo: 'DOC' }),
  ]);
  pedido.flush({});
  http.verify();
});

it('envia documentos e ciclo juntos e oferece foco para ambas as recusas', async () => {
  montarPagina();
  TestBed.overrideProvider(CatalogoDeDocumentos, {
    useValue: {
      tiposDocumento: signal([{ codigo: 'DOC', nome: 'Documento fictício' }]),
      carregar: vi.fn(),
    },
  });
  TestBed.overrideProvider(VersoesAnteriores, {
    useValue: {
      estado: signal({ estado: 'lendo' }),
      retiradasAntes: signal({ restauraveis: [], chavesDeVersoesAnteriores: [] }),
      ler: vi.fn(),
    },
  });
  const http = TestBed.inject(HttpTestingController);
  const tela = iniciarPagina();
  const elemento = tela.nativeElement as HTMLElement;
  document.body.appendChild(elemento);
  http
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  responderAndamento(http, PROCESSO_ID, 1);
  http.expectOne(rotaDaConfiguracao(PROCESSO_ID)).flush(
    {
      ...documentoDaVersao('Processo fictício', 1),
      cronograma: { fases: [fase] },
      documentosExigidos: { exigencias: [retirada], regrasDeComprovacao: [] },
    },
    comEtag('"v1"'),
  );
  await atualizar(tela);
  const publicacao = tela.debugElement.injector.get(PublicacaoDaRetificacao);
  publicacao.edicao.alterarExigencias((atuais) => ({
    ...atuais,
    retiradas: ['retirada'],
    novas: { ...atuais.novas, exigencias: [incluida] },
  }));
  const ciclo = {
    faseChave: 'fase',
    atoCodigo: 'RESULTADO',
    papel: PapelDaPublicacaoPrevistaCodigo.PRELIMINAR,
    rotulo: 'Resultado fictício',
  };
  publicacao.ciclos.receber([ciclo]);
  publicacao.ciclos.marcar(ciclo, true);
  preencher(publicacao);
  tela.detectChanges();
  [...elemento.querySelectorAll('button')]
    .find((botao) => botao.textContent?.includes('Enviar retificação'))
    ?.click();
  tela.detectChanges();
  await responderAnalise(http);
  tela.detectChanges();
  expect(elemento.querySelector('dialog')?.textContent).toContain('Documento fictício');
  expect(elemento.querySelector('dialog')?.textContent).toContain('Resultado fictício');
  elemento.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  const pedido = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  expect(pedido.request.body.configuracao.documentosExigidos.exigencias).toEqual([incluida]);
  expect(pedido.request.body.ciclosNovos).toEqual([
    {
      faseChave: 'fase',
      atoCodigo: 'RESULTADO',
      papel: 'PRELIMINAR',
    },
  ]);
  pedido.flush(
    {
      title: 'Confira',
      code: 'uniplus.selecao.retificacao.alteracao_ainda_nao_aceita',
      status: 422,
      errors: [
        {
          field: '/documentosExigidos/exigencias/0/obrigatorio',
          code: 'erro',
          message: 'Confira o documento.',
        },
        { field: 'ciclosNovos[0]', code: 'erro', message: 'Confira o ciclo.' },
      ],
    },
    {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: { 'Content-Type': 'application/problem+json' },
    },
  );
  await atualizar(tela);
  verificarFocoDasRecusas(elemento);
  http.verify();
  tela.destroy();
  elemento.remove();
});

function verificarFocoDasRecusas(elemento: HTMLElement) {
  const resumo = elemento.querySelector('#resumo-da-falha');
  expect(document.activeElement).toBe(resumo);
  const botoes = [...(resumo?.querySelectorAll('button') ?? [])];
  botoes.find((botao) => botao.textContent?.includes('Documento exigido'))?.click();
  expect(document.activeElement?.id).toBe('retificacao-exigencia-incluida');
  botoes.find((botao) => botao.textContent?.includes('Novos ciclos'))?.click();
  expect(document.activeElement?.closest('#retificacao-ciclos-novos')).not.toBeNull();
}

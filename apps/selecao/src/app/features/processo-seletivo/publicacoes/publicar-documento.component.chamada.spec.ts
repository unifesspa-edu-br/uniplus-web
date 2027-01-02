import { TestBed } from '@angular/core/testing';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  SituacaoDoDocumentoDoResultadoCodigo,
  type ConferenciaDoResultadoPreliminar,
  type DocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ModoDaChamada } from './modo-da-publicacao';
import {
  DOCUMENTO_PRINCIPAL,
  PRINCIPAL,
  ROTA_DOCUMENTOS_DA_FASE,
  ROTA_PRODUTO,
  TelaDePublicarDocumento,
  problema,
  tick,
} from './publicar-documento.component.testing';

const ROTA_DA_CHAMADA = ROTA_PRODUTO.replace('/publicacoes', '/chamadas/chamada-1/publicacoes');
const ROTA_DA_CONFERENCIA = ROTA_PRODUTO.replace(
  'produtos-previstos',
  'fases/fase-1/chamadas/chamada-1/produtos',
).replace('/publicacoes', '/resultado-preliminar');
const FORMATO_PDF = 'PDF' as DocumentoDoResultadoDto['arquivos'][number]['formato']['codigo'];

type Arquivo = DocumentoDoResultadoDto['arquivos'][number];

function arquivo(id: string, assinadoId: string | null): Arquivo {
  return {
    id,
    nome: `${id}.pdf`,
    anexo: { codigo: 'CLASSIFICACAO' as Arquivo['anexo']['codigo'], rotulo: 'Lista' },
    parte: 1,
    totalDePartes: 1,
    tamanhoEmBytes: 2048,
    formato: { codigo: FORMATO_PDF, rotulo: 'PDF' },
    assinado: null,
    assinadoConfirmado: assinadoId
      ? { ...({} as NonNullable<Arquivo['assinadoConfirmado']>), id: assinadoId }
      : null,
    colunas: [{ cabecalho: 'Nome completo', identificaPessoa: true }],
  };
}

function lista(...arquivos: Arquivo[]): DocumentoDoResultadoDto {
  return {
    id: 'lista-1',
    calculoId: null,
    falha: null,
    pedidoEm: '2027-02-06T12:00:00Z',
    geradoEm: '2027-02-06T12:01:00Z',
    contaPodeAbrirArquivos: true,
    assinantes: [],
    situacao: { codigo: SituacaoDoDocumentoDoResultadoCodigo.PRONTO, rotulo: 'Pronto' },
    arquivos,
  };
}

const CONFERENCIA: ConferenciaDoResultadoPreliminar = {
  chamadaId: 'chamada-1',
  chamadaNumero: 2,
  faseNome: 'Habilitação',
  ciclo: 1,
  fimDoEnvio: '2027-02-05T02:59:00Z',
  inicioDaFase: null,
  produto: { produtoId: 'produto-1', nome: 'Resultado preliminar da habilitação' },
  bancas: [],
  totalDePessoas: 45,
  contaPodeVerPessoas: true,
  politicaDeDivulgacao: { numeroDaVersao: 1, camposPublicos: [], justificativa: null },
  prazoPrevisto: { inicio: '2027-02-12T12:00:00Z', fim: '2027-02-17T03:00:00Z' },
  impedimentos: [],
  podePublicar: true,
};

function modoDaChamada(documento = lista(arquivo('a1', 's1'))): ModoDaChamada {
  return {
    tipo: 'chamada',
    chamada: {
      processoId: '01960000-0000-7000-0000-0000000005aa',
      faseId: 'fase-1',
      chamadaId: 'chamada-1',
      produtoId: '01960000-0000-7000-0000-0000000005f1',
    },
    conferencia: CONFERENCIA,
    lista: documento,
    politica: { campos: ['Nome completo'], justificativa: null },
  };
}

let tela: TelaDePublicarDocumento;

async function preparar(): Promise<void> {
  await tela.abrir(modoDaChamada());
  await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
  confirmarPolitica();
}

function confirmarPolitica(): void {
  tela.clicar('sel-politica-de-divulgacao input[type="checkbox"]');
}

function pedirConfirmacao(): void {
  tela.clicar('button[type="submit"]');
}

/** A confirmação relê a conferência antes de deixar publicar. */
async function responderAReleitura(): Promise<void> {
  tela.controller.expectOne(ROTA_DA_CONFERENCIA).flush(CONFERENCIA);
  await assentar();
}

async function confirmar() {
  await responderAReleitura();
  return confirmarSemReler();
}

/** O pedido que ficou sem resposta se repete sem reler a conferência. */
async function confirmarSemReler() {
  tela.clicar('[data-testid="confirm-dialog-confirm"]');
  await tick();
  return tela.controller.expectOne(ROTA_DA_CHAMADA);
}

async function assentar(): Promise<void> {
  await tick();
  tela.fixture.detectChanges();
}

const dialogo = () => tela.host.querySelector('dialog.uni-dialog');

const LISTA_MUDOU =
  'A lista mudou desde a sua confirmação. Confira de novo e confirme antes de publicar.';

const avisoDaLista = () => tela.host.querySelector('#pub-politica-mudanca');

const confirmacaoMarcada = () =>
  tela.host.querySelector<HTMLInputElement>('sel-politica-de-divulgacao input[type="checkbox"]')
    ?.checked;

/** A releitura da conferência chega ao formulário aberto. */
async function reler(modo: ModoDaChamada): Promise<void> {
  tela.fixture.componentRef.setInput('modo', modo);
  await assentar();
}

const itensDoResumo = () =>
  [...tela.host.querySelectorAll('.pub__resumo li')].map((item) => item.textContent?.trim());

describe('PublicarDocumentoComponent com o resultado de uma chamada', () => {
  beforeEach(() => {
    tela = new TelaDePublicarDocumento();
  });
  afterEach(() => tela.controller.verify());

  it('não pede quem assina nem anexos e mostra as colunas da lista fechada', async () => {
    await tela.abrir(modoDaChamada());

    expect(tela.host.querySelector('#pub-assinante')).toBeNull();
    expect(tela.host.querySelector('sel-anexos-da-publicacao')).toBeNull();
    expect(tela.host.querySelector('#pub-tipo')).toBeNull();
    expect(tela.host.textContent).toContain('Publicar Resultado preliminar da habilitação');
    expect(tela.host.querySelector('sel-politica-de-divulgacao')?.textContent).toContain(
      'Nome completo',
    );
    expect(tela.host.querySelector('#pub-orientacao')).not.toBeNull();
  });

  it('sem o texto do resultado, diz o que falta e não pede confirmação', async () => {
    await tela.abrir(modoDaChamada());
    confirmarPolitica();

    pedirConfirmacao();
    await assentar();

    expect(itensDoResumo()).toEqual(['Envie o documento com o texto do resultado.']);
    expect(tela.confirmando()).toBe(false);
  });

  it('mostra na confirmação a chamada, a fase, o total e o prazo, e que não se desfaz', async () => {
    await preparar();

    pedirConfirmacao();
    await responderAReleitura();

    const texto = dialogo()?.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(texto).toContain('Publicar o resultado?');
    expect(texto).toMatch(
      /2ª chamada · Habilitação: 45 pessoas\. Prazo de recurso previsto: a partir de 12\/02\/2027.{0,3}09:00 e antes de 17\/02\/2027.{0,3}00:00\. A publicação não pode ser desfeita\./,
    );
  });

  it('envia uma só vez o texto, a lista e os assinados confirmados, no endereço da chamada', async () => {
    const sucesso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    await tela.abrir(modoDaChamada(lista(arquivo('a1', 's1'), arquivo('planilha', null))));
    await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    confirmarPolitica();
    pedirConfirmacao();

    const pedido = await confirmar();
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    pedirConfirmacao();
    tela.controller.expectNone(ROTA_DA_CHAMADA);

    expect(pedido.request.body).toEqual({
      numero: null,
      dataDoAto: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      documentoPrincipalId: DOCUMENTO_PRINCIPAL,
      documentoDoResultadoId: 'lista-1',
      arquivosAssinados: [{ arquivoId: 'a1', assinadoId: 's1' }],
      politicaDeDivulgacaoConfirmada: true,
    });
    expect(pedido.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    pedido.flush({ atoId: 'ato-1' }, { status: 201, statusText: 'Created' });
    await assentar();

    expect(tela.publicados).toBe(1);
    expect(tela.naoPublicados).toBe(0);
    expect(tela.aberto()).toBe(false);
    expect(sucesso).toHaveBeenCalledWith('Resultado publicado', 'O ato aparece nesta página.');
  });

  it('mostra todas as recusas juntas, com foco, e guarda o que a pessoa escolheu', async () => {
    await preparar();
    tela.preencher({ numero: '07/2027' });
    pedirConfirmacao();

    const recusado = await confirmar();
    const recusa = problema(422, 'uniplus.validation', 'Há erros');
    const errors = [
      { code: 'a', message: 'Faltam os arquivos assinados de 1 das 2 partes das listas.' },
      { code: 'b', message: 'O documento do resultado deste item não está pronto.' },
    ];
    recusado.flush({ ...recusa.body, errors }, recusa.opts);
    await assentar();

    expect(itensDoResumo()).toEqual(errors.map(({ message }) => message));
    expect(document.activeElement).toBe(tela.host.querySelector('.pub__resumo'));
    expect(tela.host.querySelector('.pub__resumo')?.getAttribute('role')).toBe('alert');
    expect(tela.naoPublicados).toBe(1);
    expect(tela.valorDe('#pub-numero')).toBe('07/2027');
    expect(tela.confirmadosNo('pub-principal-titulo')).toBe(1);

    await reler(modoDaChamada(lista(arquivo('a1', 's2'))));
    confirmarPolitica();
    pedirConfirmacao();
    const novo = await confirmar();

    expect(novo.request.body.arquivosAssinados).toEqual([{ arquivoId: 'a1', assinadoId: 's2' }]);
    expect(novo.request.headers.get('Idempotency-Key')).not.toBe(
      recusado.request.headers.get('Idempotency-Key'),
    );
    novo.flush({ atoId: 'ato-1' }, { status: 201, statusText: 'Created' });
    await assentar();
  });

  it('sem resposta, manda conferir a situação e repete o mesmo pedido com a mesma chave', async () => {
    await preparar();
    pedirConfirmacao();

    const perdido = await confirmar();
    perdido.error(new ProgressEvent('error'), { status: 0 });
    await assentar();

    expect(itensDoResumo()).toContain(
      'Não recebemos a confirmação. Confira a situação antes de tentar de novo.',
    );
    expect(tela.naoPublicados).toBe(1);

    await reler(modoDaChamada(lista(arquivo('a1', 's2'))));
    expect(confirmacaoMarcada()).toBe(true);
    expect(avisoDaLista()?.textContent).toBe('');
    pedirConfirmacao();
    const repetido = await confirmarSemReler();

    expect(repetido.request.body).toEqual(perdido.request.body);
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      perdido.request.headers.get('Idempotency-Key'),
    );
    repetido.flush({ atoId: 'ato-1' }, { status: 201, statusText: 'Created' });
    await assentar();
  });

  it.each([
    ['a lista', { ...modoDaChamada(), lista: { ...lista(arquivo('a1', 's1')), id: 'lista-2' } }],
    ['um assinado', modoDaChamada(lista(arquivo('a1', 's2')))],
    ['a política', { ...modoDaChamada(), politica: { campos: ['CPF'], justificativa: null } }],
  ])('mudando %s, desmarca a confirmação, avisa e guarda o resto', async (_, novo) => {
    await preparar();
    tela.preencher({ numero: '07/2027' });
    const data = tela.valorDe('#pub-data');

    await reler(novo);

    expect(confirmacaoMarcada()).toBe(false);
    expect(avisoDaLista()?.textContent).toBe(LISTA_MUDOU);
    expect(avisoDaLista()?.getAttribute('role')).toBe('status');
    expect(tela.valorDe('#pub-numero')).toBe('07/2027');
    expect(tela.valorDe('#pub-data')).toBe(data);
    expect(tela.confirmadosNo('pub-principal-titulo')).toBe(1);
    pedirConfirmacao();
    expect(tela.confirmando()).toBe(false);

    confirmarPolitica();
    expect(avisoDaLista()?.textContent).toBe('');
  });

  it('relida com os mesmos dados, mantém a confirmação marcada', async () => {
    await preparar();

    await reler(modoDaChamada());

    expect(confirmacaoMarcada()).toBe(true);
    expect(avisoDaLista()?.textContent).toBe('');
  });

  it('com a confirmação aberta, a lista nova a fecha', async () => {
    await preparar();
    pedirConfirmacao();
    await responderAReleitura();
    expect(dialogo()?.hasAttribute('open')).toBe(true);

    await reler(modoDaChamada(lista(arquivo('a1', 's2'))));
    // A conferência começa a ser relida antes de a lista nova fechar a confirmação.
    await responderAReleitura();

    expect(dialogo()?.hasAttribute('open')).toBe(false);
    expect(confirmacaoMarcada()).toBe(false);
  });

  it('repetido sem resposta e então recusado, pede nova confirmação da lista nova', async () => {
    await preparar();
    pedirConfirmacao();
    (await confirmar()).error(new ProgressEvent('error'), { status: 0 });
    await assentar();
    await reler(modoDaChamada(lista(arquivo('a1', 's2'))));
    pedirConfirmacao();

    const repetido = await confirmarSemReler();
    const recusa = problema(422, 'uniplus.validation', 'Há erros');
    repetido.flush(recusa.body, recusa.opts);
    await assentar();

    expect(confirmacaoMarcada()).toBe(false);
    expect(avisoDaLista()?.textContent).toBe(LISTA_MUDOU);
    expect(itensDoResumo()).toEqual(['Há erros']);
  });

  it('a resposta que chega depois de a tela sair não avisa nada', async () => {
    const sucesso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    await preparar();
    pedirConfirmacao();
    const pedido = await confirmar();

    tela.fixture.destroy();
    pedido.flush({ atoId: 'ato-1' }, { status: 201, statusText: 'Created' });
    await tick();

    expect(sucesso).not.toHaveBeenCalled();
    expect(tela.publicados).toBe(0);
    tela.controller.expectNone(ROTA_DOCUMENTOS_DA_FASE);
  });
});

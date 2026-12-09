import { beforeEach } from 'vitest';
import { BlocoSistemaCodigo } from '@uniplus/shared-data/selecao';
import { RECUSA_REMOCAO } from './formulario-gravado.testing';
import { RemocaoDoFormulario } from './servicos/remocao-do-formulario.service';
import {
  GRAVADO,
  HABILITACAO_GRAVADA,
  INSCRICAO_COPIADA,
  PROCESSO,
  PROCESSO_COM_DERIVACOES,
  PROBLEM_JSON,
  ROTA_HABILITACAO,
  ROTA_APLICACAO,
  relato,
  FASE_INSCRICAO,
  FASE_HABILITACAO,
  pagina,
  ROTA_PROCESSO,
  proximoPasso,
  usarPasso,
  type ContextoDoPasso,
} from './formulario-passo.testing';

export const FASES = [
  { id: 'F-INSCRICAO', codigo: 'INSCRICAO', coletaInscricao: true },
  { id: 'F-HABILITACAO', codigo: 'HABILITACAO', coletaInscricao: false },
];
const RECUSA = { type: 'about:blank', title: 'Recusado.', status: 422 };
const ERRO = { status: 422, statusText: 'Unprocessable Entity', headers: PROBLEM_JSON };
export const COPIA = {
  ...HABILITACAO_GRAVADA,
  faseId: 'F-HABILITACAO',
  modeloOrigem: { id: 'hab', codigo: 'HAB' },
  paginas: [pagina('REVISAO_E_ACEITE', 0, BlocoSistemaCodigo.REVISAO_E_ACEITE)],
  coleta: { itens: [], grupos: [] },
};

async function atualizar(c: ContextoDoPasso): Promise<void> {
  c.fixture.detectChanges();
  await Promise.resolve();
}

export async function pedirRemocaoAteODelete(c: ContextoDoPasso) {
  c.fixture.debugElement.injector.get(RemocaoDoFormulario).pedir('HABILITACAO');
  const remocao = c.fixture.componentInstance.confirmarRemocao();
  c.controller
    .expectOne(ROTA_PROCESSO)
    .flush({ ...PROCESSO, formularios: [GRAVADO, HABILITACAO_GRAVADA] });
  await proximoPasso();
  return { remocao };
}

export async function responderRecusaDeRemocao(c: ContextoDoPasso, remocao: Promise<void>) {
  c.controller
    .expectOne((r) => r.method === 'DELETE' && r.url === ROTA_HABILITACAO)
    .flush(RECUSA_REMOCAO, ERRO);
  await remocao;
  await atualizar(c);
}

async function recusarRemocao(c: ContextoDoPasso): Promise<void> {
  const { remocao } = await pedirRemocaoAteODelete(c);
  await responderRecusaDeRemocao(c, remocao);
}

function responderAplicacao(c: ContextoDoPasso, recusa: boolean, codigo: string): void {
  const post = c.controller.expectOne(ROTA_APLICACAO);
  if (recusa) post.flush(RECUSA, ERRO);
  else post.flush(relato(codigo));
}

async function concluirAplicacao(c: ContextoDoPasso, recusa: boolean): Promise<void> {
  responderAplicacao(c, recusa, 'INSCRICAO');
  if (recusa) return;
  await proximoPasso();
  c.controller.expectOne(ROTA_PROCESSO).flush({
    ...PROCESSO_COM_DERIVACOES,
    formularios: [INSCRICAO_COPIADA],
  });
}

async function aplicarModelo(c: ContextoDoPasso, recusa: boolean): Promise<void> {
  const aplicacao = c.escolherEAplicar('INSCRICAO', 'insc');
  c.controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_DERIVACOES);
  await proximoPasso();
  await concluirAplicacao(c, recusa);
  await aplicacao;
  await atualizar(c);
}

async function pedirModeloPeloBotao(c: ContextoDoPasso): Promise<void> {
  c.host.querySelector<HTMLButtonElement>('#form-1-aplicar-modelo')?.click();
  await atualizar(c);
}

export function prepararCopiaEmAberto(c: ContextoDoPasso): void {
  c.store.aplicacoesDeModeloEmAberto.set(
    new Map([['INSCRICAO', { modeloId: 'insc', modeloNome: 'Inscrição', copiaConfirmada: false }]]),
  );
}

export async function responderCopia(c: ContextoDoPasso): Promise<void> {
  await proximoPasso();
  c.controller.expectOne(ROTA_PROCESSO).flush({
    ...PROCESSO_COM_DERIVACOES,
    cronogramaFases: FASES,
    formularios: [GRAVADO, COPIA],
  });
}

export async function ateOCabecalho(c: ContextoDoPasso): Promise<void> {
  c.controller.expectOne(ROTA_PROCESSO).flush({
    ...PROCESSO_COM_DERIVACOES,
    cronogramaFases: FASES,
  });
  await proximoPasso();
  c.controller
    .expectOne((r) => r.method === 'PUT' && r.url === ROTA_HABILITACAO)
    .flush(null, { status: 204, statusText: 'No Content' });
  await proximoPasso();
}

async function responderAcrescimo(c: ContextoDoPasso, recusa: boolean): Promise<void> {
  await ateOCabecalho(c);
  responderAplicacao(c, recusa, 'HABILITACAO');
  if (!recusa) await responderCopia(c);
}

export function modeloDeHabilitacao(c: ContextoDoPasso) {
  const modelo = c
    .servicoDeModelos()
    .modelos()
    .find((item) => item.id === 'hab');
  if (!modelo) throw new Error('Modelo não encontrado');
  return modelo;
}

export async function acrescentarComModelo(c: ContextoDoPasso, recusa: boolean): Promise<void> {
  const acrescimo = iniciarAcrescimoComModelo(c);
  await responderAcrescimo(c, recusa);
  await acrescimo;
  await atualizar(c);
}

export function iniciarAcrescimoComModelo(c: ContextoDoPasso): Promise<void> {
  return iniciarAcrescimo(c, modeloDeHabilitacao(c));
}

export function iniciarAcrescimo(
  c: ContextoDoPasso,
  modelo: ReturnType<typeof modeloDeHabilitacao> | null,
): Promise<void> {
  return c.fixture.componentInstance.acrescentar({
    faseCodigo: 'HABILITACAO',
    codigo: 'HABILITACAO',
    modelo,
  });
}

export function prepararModelosEFases(c: ContextoDoPasso): void {
  c.comModelosCarregados();
  c.store.patchObjectSection('cronograma', { fases: [FASE_INSCRICAO, FASE_HABILITACAO] });
}

function prepararAcrescimo(c: ContextoDoPasso): void {
  prepararModelosEFases(c);
  c.store.patchObjectSection('formulario', {
    formularios: c.store.draft().formulario.formularios.slice(0, 1),
  });
  c.fixture.detectChanges();
}

export function apoioDeRecusas(c: ContextoDoPasso) {
  return {
    atualizar: atualizar.bind(null, c),
    recusarRemocao: recusarRemocao.bind(null, c),
    aplicarModelo: aplicarModelo.bind(null, c),
    pedirModeloPeloBotao: pedirModeloPeloBotao.bind(null, c),
    prepararCopiaEmAberto: prepararCopiaEmAberto.bind(null, c),
    acrescentarComModelo: acrescentarComModelo.bind(null, c),
    prepararAcrescimo: prepararAcrescimo.bind(null, c),
  };
}

export function usarPassoComHabilitacao(
  aoMontar: (c: ContextoDoPasso, apoio: ReturnType<typeof apoioDeRecusas>) => void,
): void {
  let contexto: ContextoDoPasso;
  usarPasso((c) => (contexto = c));
  beforeEach(() => {
    contexto.comHabilitacao();
    aoMontar(contexto, apoioDeRecusas(contexto));
  });
}

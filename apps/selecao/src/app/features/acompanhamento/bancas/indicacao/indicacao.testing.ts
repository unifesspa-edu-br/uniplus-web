import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import {
  FuncaoNaBancaCodigo,
  ModoDeDistribuicaoCodigo,
  TipoDeBancaCodigo,
  SituacaoDaConvocacaoCodigo,
  type AnaliseComBancasDto,
  type ConvocacaoDaAnaliseDto,
  type NumeradoDto,
  type ResumoDasConvocacoesDto,
} from '@uniplus/shared-data/selecao';

import { botaoComTexto, provedoresDosDialogos, recusar } from '../dialogos.testing';
import { FASE, PROCESSO } from '../bancas.testing';
import { analise, bancaDaAnalise, definida } from '../distribuicao/distribuicao.testing';
import { IndicacaoDaBancaPage } from './indicacao-da-banca.page';

export const ANALISE = 'analise';
const FASE_NA_SELECAO = `/api/selecao/processos-seletivos/${PROCESSO}/fases/${FASE}`;
export const ANALISES = `${FASE_NA_SELECAO}/analises-com-bancas`;
export const CHAMADA = `${FASE_NA_SELECAO}/chamadas/chamada`;
export const LISTA = `${FASE_NA_SELECAO}/convocacoes-da-analise/consulta`;
export const RESUMO = `${FASE_NA_SELECAO}/convocacoes-da-analise/resumo`;
export const INDICACOES = `${CHAMADA}/indicacoes-de-banca`;
export const INDICACOES_DA_OUTRA = `${FASE_NA_SELECAO}/chamadas/outra/indicacoes-de-banca`;

const PRIMEIRA_CHAMADA = { id: 'chamada', numero: 1 };
const OUTRA_CHAMADA = { id: 'outra', numero: 2 };

const ROTULOS: Record<SituacaoDaConvocacaoCodigo, string> = {
  ENVIO_NAO_CONCLUIDO: 'Ainda não concluiu o envio',
  DADO_AUSENTE_NA_INSCRICAO: 'Falta um dado na inscrição',
  ESPERA_INDICACAO: 'Espera a indicação da unidade',
  ESPERA_DISTRIBUICAO: 'Espera a distribuição pelo sistema',
  COM_BANCA: 'Com banca',
};

export function situacao(codigo: SituacaoDaConvocacaoCodigo) {
  return { codigo, rotulo: ROTULOS[codigo] };
}

/** O que as pessoas de exemplo têm em comum. */
const DADOS_COMUNS = {
  modalidade: { codigo: 'LB_PCD', nome: 'Cota de baixa renda' },
  curso: 'Física',
  cidadeDoLocalDeOferta: 'Marabá',
  motivosDaEsperaPorEntrevista: [],
  motivosParaRemarcarEntrevista: [],
};

function convocacao(
  convocacaoId: string,
  numeroInscricao: string,
  chamada: NumeradoDto,
): ConvocacaoDaAnaliseDto {
  return {
    convocacaoId,
    numeroInscricao,
    nome: `Pessoa de Teste ${convocacaoId}`,
    ...DADOS_COMUNS,
    chamada,
    situacao: situacao(SituacaoDaConvocacaoCodigo.ESPERA_INDICACAO),
  };
}

export const PESSOAS: readonly ConvocacaoDaAnaliseDto[] = [
  convocacao('primeira', '2027000001', PRIMEIRA_CHAMADA),
  convocacao('segunda', '2027000002', PRIMEIRA_CHAMADA),
];

export const DA_OUTRA_CHAMADA = convocacao('terceira', '2027000011', OUTRA_CHAMADA);

export const SEM_DADO: ConvocacaoDaAnaliseDto = {
  ...convocacao('quarta', '2027000012', PRIMEIRA_CHAMADA),
  situacao: situacao(SituacaoDaConvocacaoCodigo.DADO_AUSENTE_NA_INSCRICAO),
};

export const RESUMO_DA_ANALISE: ResumoDasConvocacoesDto = {
  total: 2,
  situacoes: Object.values(SituacaoDaConvocacaoCodigo).map((codigo) => ({
    situacao: situacao(codigo),
    quantidade: codigo === SituacaoDaConvocacaoCodigo.ESPERA_INDICACAO ? 2 : 0,
  })),
  chamadas: [PRIMEIRA_CHAMADA, OUTRA_CHAMADA],
  bancas: [{ id: 'banca-1', numero: 1 }],
  modalidades: [{ codigo: 'LB_PCD', nome: 'Cota de baixa renda' }],
  cursos: ['Direito', 'Física'],
  cidadesDoLocalDeOferta: ['Marabá'],
};

export const INTEGRANTES = [
  {
    nome: 'Zilda Exemplo',
    funcao: { codigo: FuncaoNaBancaCodigo.PRESIDENCIA, rotulo: 'Presidência' },
  },
  {
    nome: 'Bruno Exemplo',
    funcao: { codigo: FuncaoNaBancaCodigo.VICE_PRESIDENCIA, rotulo: 'Vice-presidência' },
  },
  { nome: null, funcao: { codigo: FuncaoNaBancaCodigo.INTEGRANTE, rotulo: 'Integrante' } },
];

/** A recusa que aponta a pessoa pela posição no pedido. */
export function recusarPessoa(pedido: TestRequest, codigo: string, posicao: number): void {
  recusar(pedido, 409, [codigo], { campo: `convocacaoIds[${posicao}]` });
}

const ANALISE_MANUAL: AnaliseComBancasDto = analise({
  bancaDeclaradaId: ANALISE,
  rotulo: 'Banca de avaliação biopsicossocial',
  tipo: { codigo: TipoDeBancaCodigo.BANCA_ANALISE_DOCUMENTAL, rotulo: 'Análise documental' },
  modalidades: [],
  modalidadesAtendidas: [],
  bancas: [
    { ...bancaDaAnalise('banca-1', 1), integrantes: INTEGRANTES },
    { ...bancaDaAnalise('banca-2', 2), prontaParaReceber: false },
  ],
  formaDeEncaminhamento: definida(ModoDeDistribuicaoCodigo.MANUAL),
});

export const ANALISE_AUTOMATICA: AnaliseComBancasDto = {
  ...ANALISE_MANUAL,
  formaDeEncaminhamento: definida(ModoDeDistribuicaoCodigo.AUTOMATICA),
};

export function analiseParaIndicar(): AnaliseComBancasDto {
  return { ...ANALISE_MANUAL };
}

/** Sem `whenStable`: a lista e a indicação deixam pedidos abertos até o teste responder. */
export async function assentarComPedidoAberto(fixture: ComponentFixture<unknown>): Promise<void> {
  await new Promise((resolver) => setTimeout(resolver, 0));
  fixture.detectChanges();
}

export async function clicarComPedidoAberto(
  fixture: ComponentFixture<unknown>,
  texto: string,
): Promise<void> {
  botaoComTexto(fixture, texto).click();
  await assentarComPedidoAberto(fixture);
}

export interface PaginaMontada {
  readonly fixture: ComponentFixture<IndicacaoDaBancaPage>;
  readonly http: HttpTestingController;
}

/** A conta da sessão, que o teste troca. */
export const conta = signal('conta-1');

function provedoresDaPagina() {
  return [
    ...provedoresDosDialogos(),
    provideRouter([]),
    { provide: UserContextService, useValue: { user: () => ({ id: conta() }) } },
  ];
}

export function montar(): PaginaMontada {
  conta.set('conta-1');
  TestBed.configureTestingModule({ providers: provedoresDaPagina() });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(IndicacaoDaBancaPage);
  fixture.componentRef.setInput('id', PROCESSO);
  fixture.componentRef.setInput('faseId', FASE);
  fixture.componentRef.setInput('analiseId', ANALISE);
  fixture.detectChanges();
  TestBed.tick();
  return { fixture, http };
}

export function daLista(pedido: { url: string }): boolean {
  return pedido.url === LISTA;
}

export function doResumo(pedido: { url: string }): boolean {
  return pedido.url === RESUMO;
}

export function responderResumo(
  http: HttpTestingController,
  resumo: ResumoDasConvocacoesDto = RESUMO_DA_ANALISE,
): void {
  const abertos = http.match(doResumo).filter((pedido) => !pedido.cancelled);
  abertos.forEach((pedido) => pedido.flush(resumo));
}

export function responderLista(
  pedido: TestRequest,
  pessoas: readonly ConvocacaoDaAnaliseDto[] = PESSOAS,
): void {
  pedido.flush(pessoas, { headers: { 'X-Total-Count': String(pessoas.length) } });
}

/** A releitura depois de gravar, de recusar ou de trocar o que se consulta. */
export function responderRelacao(
  http: HttpTestingController,
  pessoas: readonly ConvocacaoDaAnaliseDto[] = PESSOAS,
): void {
  responderResumo(http);
  responderLista(http.expectOne(daLista), pessoas);
}

/** A página com as análises e o resumo lidos, e a lista pedida. */
export async function abrirPagina(
  analise: AnaliseComBancasDto = analiseParaIndicar(),
  outras: readonly AnaliseComBancasDto[] = [],
): Promise<PaginaMontada> {
  const pagina = montar();
  pagina.http.expectOne(ANALISES).flush({ analises: [analise, ...outras] });
  await assentarComPedidoAberto(pagina.fixture);
  responderResumo(pagina.http);
  return pagina;
}

export async function abrirComPessoas(
  analise: AnaliseComBancasDto = analiseParaIndicar(),
  pessoas: readonly ConvocacaoDaAnaliseDto[] = PESSOAS,
  outras: readonly AnaliseComBancasDto[] = [],
): Promise<PaginaMontada> {
  const pagina = await abrirPagina(analise, outras);
  responderLista(pagina.http.expectOne(daLista), pessoas);
  await assentarComPedidoAberto(pagina.fixture);
  return pagina;
}

export async function trocarDeAnalise(
  { fixture, http }: PaginaMontada,
  analiseId: string,
  pessoas: readonly ConvocacaoDaAnaliseDto[] = PESSOAS,
): Promise<void> {
  fixture.componentRef.setInput('analiseId', analiseId);
  await assentarComPedidoAberto(fixture);
  responderRelacao(http, pessoas);
  await assentarComPedidoAberto(fixture);
}

export async function marcar(fixture: ComponentFixture<unknown>, texto: string): Promise<void> {
  const rotulos = (fixture.nativeElement as HTMLElement).querySelectorAll('label.checkbox');
  Array.from(rotulos)
    .find((rotulo) => rotulo.textContent?.trim() === texto)
    ?.querySelector('input')
    ?.click();
  await assentarComPedidoAberto(fixture);
}

export async function confirmarTodas(fixture: ComponentFixture<unknown>): Promise<void> {
  await marcar(fixture, 'Selecionar todas desta página');
  await clicarComPedidoAberto(fixture, 'Indicar banca para 2 pessoas');
  await clicarComPedidoAberto(fixture, 'Confirmar indicação');
}

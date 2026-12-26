import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  ModoDeDistribuicaoCodigo,
  SituacaoDoFuncionamentoDaBancaCodigo,
  TipoDeBancaCodigo,
} from '@uniplus/shared-data/selecao';
import type {
  AnaliseComBancasDto,
  BancaDaAnaliseDto,
  ModoDeDistribuicaoDaAnaliseDto,
} from '@uniplus/shared-data/selecao';

import { assentar, provedoresDosDialogos } from '../dialogos.testing';
import { BANCA_DA_FASE, ETAPA, FASE, PROCESSO, ROTA_DA_BANCA_DA_FASE } from '../bancas.testing';
import { DistribuicaoEntreBancasComponent } from './distribuicao-entre-bancas.component';
import type { FaseComAnalises } from './fases-com-analises';

export const LISTA = `/api/selecao/processos-seletivos/${PROCESSO}/fases/${FASE}/analises-com-bancas`;
export const MODO = `${ROTA_DA_BANCA_DA_FASE}/forma-de-encaminhamento`;

export const AVISO =
  'A unidade ainda não definiu o modo de distribuição das pessoas entre as bancas desta análise.';

const ROTULOS = { AUTOMATICA: 'Automático', MANUAL: 'Manual' } as const;

export function comRotulo(codigo: ModoDeDistribuicaoCodigo) {
  return { codigo, rotulo: ROTULOS[codigo] };
}

/** A fase organizada em chamadas do processo, com uma etapa que tem banca própria. */
export function faseComAnalises(): FaseComAnalises {
  return {
    faseId: FASE,
    titulo: 'Fase Habilitação',
    nomesDasEtapas: new Map([[ETAPA, 'Análise de documentos']]),
  };
}

const BANCA_PADRAO: Omit<BancaDaAnaliseDto, 'bancaId' | 'numero'> = {
  prontaParaReceber: true,
  integrantes: [],
  nome: null,
  local: null,
  localDoEdital: null,
  periodosDeTrabalho: [],
  situacao: {
    codigo: SituacaoDoFuncionamentoDaBancaCodigo.EM_FUNCIONAMENTO,
    rotulo: 'Em funcionamento',
  },
  bancaDeOrigemId: null,
  etag: '"0"',
  regraDeDeliberacao: null,
  consequenciaDaAusencia: null,
  encerraRecursoNaPrimeiraInstancia: false,
  impedeQuemAvaliouDeJulgarORecurso: null,
};

export function bancaDaAnalise(bancaId: string, numero: number): BancaDaAnaliseDto {
  return { ...BANCA_PADRAO, bancaId, numero };
}

const ANALISE_SEM_DEFINICAO: AnaliseComBancasDto = {
  bancaDeclaradaId: BANCA_DA_FASE,
  podeAlterar: true,
  etapaId: null,
  rotulo: 'Banca de heteroidentificação',
  tipo: { codigo: TipoDeBancaCodigo.BANCA_HETEROIDENTIFICACAO, rotulo: 'Heteroidentificação' },
  modalidades: ['LB_PPI', 'LI_PPI'],
  nomeDaFase: 'Habilitação',
  nomeDaEtapa: null,
  julgaRecurso: false,
  unidade: { sigla: 'CEPS', nome: 'Centro de Processos Seletivos' },
  inicioDoPeriodo: null,
  fimDoPeriodo: null,
  aceitaOutraBanca: true,
  faltaSegundaBanca: false,
  temEntrevista: false,
  duracaoDaEntrevistaEmMinutos: null,
  toleranciaDeAtrasoDaPessoaCandidataEmMinutos: null,
  toleranciaDeAtrasoDaBancaEmMinutos: null,
  antecedenciaMinimaDeAvisoEmHoras: null,
  etagDosParametrosDaEntrevista: '"0"',
  faseOrganizadaEmChamadas: true,
  categorias: [],
  modalidadesAtendidas: [
    { codigo: 'LB_PPI', nome: 'Renda, pretos, pardos e indígenas' },
    { codigo: 'LI_PPI', nome: 'Independentemente de renda, pretos, pardos e indígenas' },
  ],
  atendeTodasAsModalidades: false,
  regraDeRecursoDaFase: null,
  regrasDeRecursoDaEtapa: [],
  listaDeConferencia: null,
  etagDaListaDeConferencia: '"0"',
  avisoDaListaDeConferencia: null,
  bancas: [bancaDaAnalise('banca-1', 1), bancaDaAnalise('banca-2', 2)],
  formaDeEncaminhamento: {
    forma: comRotulo(ModoDeDistribuicaoCodigo.MANUAL),
    definida: false,
    etag: '"0"',
    aviso: AVISO,
  },
};

export function analise(extra: Partial<AnaliseComBancasDto> = {}): AnaliseComBancasDto {
  return { ...ANALISE_SEM_DEFINICAO, ...extra };
}

export function definida(codigo: ModoDeDistribuicaoCodigo, etag = '"1"') {
  return { forma: comRotulo(codigo), definida: true, etag, aviso: null };
}

function primeiraMudanca(codigo: ModoDeDistribuicaoCodigo) {
  return {
    numero: 1,
    formaAnterior: null,
    forma: comRotulo(codigo),
    definidaEm: '2027-01-10T14:00:00Z',
    definidaPorNome: 'Fernanda Teste',
  };
}

/** O modo com o histórico de uma mudança, como a API responde ao ler e ao definir. */
export function modoLido(codigo: ModoDeDistribuicaoCodigo): ModoDeDistribuicaoDaAnaliseDto {
  return {
    forma: comRotulo(codigo),
    definida: true,
    aviso: null,
    mudancas: [primeiraMudanca(codigo)],
  };
}

export function responderModo(
  pedido: TestRequest,
  codigo: ModoDeDistribuicaoCodigo,
  etag: string,
): void {
  pedido.flush(modoLido(codigo), { headers: { ETag: etag } });
}

export interface PainelMontado {
  readonly fixture: ComponentFixture<DistribuicaoEntreBancasComponent>;
  readonly http: HttpTestingController;
}

function provedoresDoPainel(permissoes: readonly string[]) {
  const temAlguma = (codigo: string) => permissoes.includes(codigo);
  return [
    ...provedoresDosDialogos(),
    provideRouter([]),
    { provide: PermissoesService, useValue: { temAlguma } },
  ];
}

export function montarPainel(
  fases: readonly FaseComAnalises[] = [faseComAnalises()],
  permissoes: readonly string[] = [],
): PainelMontado {
  TestBed.configureTestingModule({ providers: provedoresDoPainel(permissoes) });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(DistribuicaoEntreBancasComponent);
  fixture.componentRef.setInput('processoId', PROCESSO);
  fixture.componentRef.setInput('fases', fases);
  fixture.detectChanges();
  TestBed.tick();
  return { fixture, http };
}

/** Clica sem esperar a tela assentar: com uma leitura pendente ela não assenta. */
export function clicarSemEsperar(fixture: ComponentFixture<unknown>, texto: string): void {
  const botoes = (fixture.nativeElement as HTMLElement).querySelectorAll('button');
  Array.from(botoes)
    .find((botao) => botao.textContent?.trim().startsWith(texto))
    ?.click();
  TestBed.tick();
}

export async function montarComAnalises(
  analises: readonly AnaliseComBancasDto[] = [analise()],
  permissoes: readonly string[] = [],
): Promise<PainelMontado> {
  const painel = montarPainel([faseComAnalises()], permissoes);
  painel.http.expectOne(LISTA).flush({ analises });
  await assentar(painel.fixture);
  return painel;
}

export async function escolherModo(
  fixture: ComponentFixture<unknown>,
  codigo: ModoDeDistribuicaoCodigo,
): Promise<void> {
  const raiz = fixture.nativeElement as HTMLElement;
  raiz.querySelector<HTMLInputElement>(`input[type=radio][value=${codigo}]`)?.click();
  await assentar(fixture);
}

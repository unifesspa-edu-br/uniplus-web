import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ModoDeDistribuicaoCodigo, TipoDeBancaCodigo } from '@uniplus/shared-data/selecao';
import type {
  AnaliseComBancasDto,
  ModoDeDistribuicaoDaAnaliseDto,
  ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';

import { assentar, provedoresDosDialogos } from '../dialogos.testing';
import { BANCA_DA_FASE, ETAPA, FASE, PROCESSO, ROTA_DA_BANCA_DA_FASE } from '../bancas.testing';
import { DistribuicaoEntreBancasComponent } from './distribuicao-entre-bancas.component';

export const LISTA = `/api/selecao/processos-seletivos/${PROCESSO}/fases/${FASE}/analises-com-bancas`;
export const MODO = `${ROTA_DA_BANCA_DA_FASE}/forma-de-encaminhamento`;

export const AVISO =
  'A unidade ainda não definiu o modo de distribuição das pessoas entre as bancas desta análise.';

const ROTULOS = { AUTOMATICA: 'Automático', MANUAL: 'Manual' } as const;

export function comRotulo(codigo: ModoDeDistribuicaoCodigo) {
  return { codigo, rotulo: ROTULOS[codigo] };
}

const ETAPA_COM_BANCA = {
  id: ETAPA,
  identificacao: { nome: 'Análise de documentos', faseCodigo: 'HABILITACAO' },
  bancas: [{ id: 'banca-da-etapa' }],
};

function faseComBanca(organizadaEmChamadas: boolean) {
  return {
    id: FASE,
    codigo: 'HABILITACAO',
    tipoFase: { organizadaEmChamadas },
    cronograma: { unidadeResponsavel: null },
    bancasRequeridas: [{ id: BANCA_DA_FASE, candidatosAtendidos: [] }],
  };
}

export function bancaDaAnalise(bancaId: string, numero: number) {
  return { bancaId, numero, prontaParaReceber: true, integrantes: [] };
}

/** Um processo publicado com uma fase organizada em chamadas, com banca na fase e na etapa. */
export function processoComChamadas(organizadaEmChamadas = true): ProcessoSeletivoDto {
  return {
    id: PROCESSO,
    situacao: { codigo: 'PUBLICADO', rotulo: 'Publicado' },
    cronogramaFases: [faseComBanca(organizadaEmChamadas)],
    etapas: [ETAPA_COM_BANCA],
  } as unknown as ProcessoSeletivoDto;
}

const ANALISE_SEM_DEFINICAO: AnaliseComBancasDto = {
  bancaDeclaradaId: BANCA_DA_FASE,
  podeAlterar: true,
  etapaId: null,
  rotulo: 'Banca de heteroidentificação',
  tipo: { codigo: TipoDeBancaCodigo.BANCA_HETEROIDENTIFICACAO, rotulo: 'Heteroidentificação' },
  modalidades: ['LB_PPI', 'LI_PPI'],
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

export function montarPainel(processo = processoComChamadas()): PainelMontado {
  TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(DistribuicaoEntreBancasComponent);
  fixture.componentRef.setInput('processo', processo);
  fixture.componentRef.setInput('nomeDaFase', (codigo: string) => codigo);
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
): Promise<PainelMontado> {
  const painel = montarPainel();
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

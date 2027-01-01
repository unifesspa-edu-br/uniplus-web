import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  ProcessosSeletivosApi,
  RegrasCatalogoApi,
  SELECAO_BASE_PATH,
  TipoRegraCodigo,
  VagasDoProcessoApi,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import { SinalDeRequisicoes } from './sinal-de-requisicoes.testing';
import { ReleituraDoSnapshot } from './wizard/shared/releitura-do-snapshot.service';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';
import { AtendimentoPassoComponent } from './wizard/passos/atendimento/atendimento.component';
import { CronogramaPassoComponent } from './wizard/passos/cronograma/cronograma.component';
import { DesempatePassoComponent } from './wizard/passos/desempate/desempate.component';
import { EliminacaoPassoComponent } from './wizard/passos/eliminacao/eliminacao.component';
import { FadaPassoComponent } from './wizard/passos/fada/fada.component';
import { FormularioPassoComponent } from './wizard/passos/formulario/formulario.component';
import { FormulaPassoComponent } from './wizard/passos/formula/formula.component';
import { IdentificacaoPassoComponent } from './wizard/passos/identificacao/identificacao.component';
import { PagamentoPassoComponent } from './wizard/passos/pagamento/pagamento.component';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
} from './wizard/passos/pagamento/pagamento.testing';
import { ProvaPresencialPassoComponent } from './wizard/passos/prova-presencial/prova-presencial.component';
import { TipoProcessoPassoComponent } from './wizard/passos/tipo-processo/tipo-processo.component';
import { regrasDoPreenchimento } from './wizard/passos/vagas/regras-do-preenchimento.testing';
import { EscolhaDoPreenchimento } from './wizard/passos/vagas/servicos/escolha-do-preenchimento.service';
import { EstadoDoPassoDeVagas } from './wizard/passos/vagas/servicos/estado-do-passo-de-vagas';
import { VagasPassoComponent } from './wizard/passos/vagas/vagas.component';
import { DISTRIBUICAO, dtoComCronograma } from './wizard/shared/hidratacao.testing';

const PASSOS_SEM_TELA: readonly Type<unknown>[] = [
  TipoProcessoPassoComponent,
  IdentificacaoPassoComponent,
  PagamentoPassoComponent,
  CronogramaPassoComponent,
  FormulaPassoComponent,
  FadaPassoComponent,
  DesempatePassoComponent,
  EliminacaoPassoComponent,
  AtendimentoPassoComponent,
  ProvaPresencialPassoComponent,
  FormularioPassoComponent,
];

export const AVISO = 'Escolha a regra do momento do remanejamento. Ela é necessária para publicar.';
export const [OCUPACAO, QUADRO] = regrasDoPreenchimento([]);
export const MOMENTO = { codigo: 'momento', versao: '1' };
const REGRAS: readonly RegraCatalogoDto[] = [
  OCUPACAO,
  QUADRO,
  {
    ...OCUPACAO,
    ...MOMENTO,
    tipo: { codigo: TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO, rotulo: '' },
  },
];

export const SEM_MOMENTO = {
  regraDeOcupacao: { codigo: OCUPACAO.codigo, versao: OCUPACAO.versao },
  ordemDeOcupacao: ['AC_I'],
  regraDoQuadroDeRemanejamento: { codigo: QUADRO.codigo, versao: QUADRO.versao },
  quadroDeRemanejamento: [{ modalidadeCodigo: 'AC_I', destinos: [] }],
  regraDoMomentoDoRemanejamento: null,
};
export const COM_MOMENTO = { ...SEM_MOMENTO, regraDoMomentoDoRemanejamento: MOMENTO };

const DISTRIBUICAO_DE_AC_I = {
  ...DISTRIBUICAO,
  modalidades: [{ ...DISTRIBUICAO.modalidades[0], codigo: 'AC_I', regraDeAplicabilidade: [] }],
};

export function processo(preenchimentoDasVagas: object | null) {
  return dtoComCronograma({
    id: PROCESSO_ID,
    situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
    distribuicaoVagas: [DISTRIBUICAO_DE_AC_I],
    opcoesDeCurso: { numero: 1, indicaCursoDaListaDeEspera: false },
    preenchimentoDasVagas,
  });
}

export const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const DISTRIBUICAO_URL = `${DETALHE}/distribuicao-vagas`;
const OPCOES_URL = `${DETALHE}/opcoes-de-curso`;
export const PREENCHIMENTO_URL = `${DETALHE}/preenchimento-das-vagas`;
export const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
export const FALHA_DO_SERVIDOR = { status: 500, statusText: 'Server Error' };

const catalogoDeRegras = {
  listar: ({ tipo }: { tipo: string }) =>
    of(
      apiOk(
        REGRAS.filter((regra) => regra.tipo.codigo === tipo),
        200,
        new HttpHeaders(),
      ),
    ),
};

function provedores(requisicoes: SinalDeRequisicoes) {
  return [
    ...PAGE_PROVIDERS,
    ProcessosSeletivosApi,
    VagasDoProcessoApi,
    { provide: RegrasCatalogoApi, useValue: catalogoDeRegras },
    { provide: SELECAO_BASE_PATH, useValue: BASE },
    provideHttpClient(
      withInterceptors([(req, next) => requisicoes.interceptar(req, next), apiResultInterceptor]),
    ),
    provideHttpClientTesting(),
  ];
}

/** A página do processo com só os passos das vagas e da revisão desenhados. */
export async function configurarPagina(): Promise<SinalDeRequisicoes> {
  const requisicoes = new SinalDeRequisicoes();
  TestBed.configureTestingModule({
    imports: [ProcessoSeletivoPage],
    providers: provedores(requisicoes),
  });
  semVocabulariosDaRegraDaPagina();
  for (const passo of PASSOS_SEM_TELA) TestBed.overrideTemplate(passo, '');
  await TestBed.compileComponents();
  return requisicoes;
}

function abrirNoPassoVagas(preenchimento: object | null) {
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(ProcessoSeletivoPage);
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  http.expectOne(ROTA_FUNDAMENTOS).flush(CATALOGO);
  const store = fixture.componentInstance.store;
  store.hidratar(processo(preenchimento));
  store.goTo(ROTULOS_DOS_PASSOS.indexOf('Vagas'));
  fixture.detectChanges();
  return { fixture, http, store };
}

export function montar(requisicoes: SinalDeRequisicoes, preenchimento: object | null) {
  const pagina = abrirNoPassoVagas(preenchimento);
  const passo = pagina.fixture.debugElement.query(By.directive(VagasPassoComponent));
  const componente = passo.componentInstance as VagasPassoComponent;
  vi.spyOn(componente, 'validar').mockReturnValue({ valid: true });
  vi.spyOn(componente, 'confirmacaoDeGravacao').mockReturnValue(null);
  return {
    ...pagina,
    requisicoes,
    escolha: passo.injector.get(EscolhaDoPreenchimento),
    estado: passo.injector.get(EstadoDoPassoDeVagas),
    releitura: pagina.fixture.debugElement.injector.get(ReleituraDoSnapshot),
  };
}

export type Montagem = ReturnType<typeof montar>;

export function irPara(m: Montagem, passo: (typeof ROTULOS_DOS_PASSOS)[number]): void {
  m.store.goTo(ROTULOS_DOS_PASSOS.indexOf(passo));
  m.fixture.detectChanges();
}

export function elemento(m: Montagem, seletor: string): HTMLElement {
  const achado = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(seletor);
  if (!achado) throw new Error(`Elemento não encontrado: ${seletor}`);
  return achado;
}

export function revisao(m: Montagem): string {
  irPara(m, 'Revisão e publicação');
  return elemento(m, 'sel-step-revisao').textContent ?? '';
}

export async function pedido(m: Montagem, rota: string) {
  await m.requisicoes.aguardar(rota);
  return m.http.expectOne(rota);
}

export const botao = (m: Montagem): HTMLElement => elemento(m, '.wiz-footer .btn--primary');

/** Clica no botão do passo e aceita a distribuição e as opções; devolve o pedido do preenchimento. */
export async function gravarAteOPreenchimento(m: Montagem) {
  irPara(m, 'Vagas');
  const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
  botao(m).click();
  (await pedido(m, DISTRIBUICAO_URL)).flush(null, SEM_CONTEUDO);
  (await pedido(m, OPCOES_URL)).flush(null, SEM_CONTEUDO);
  const preenchimento = await pedido(m, PREENCHIMENTO_URL);
  return { preenchimento, concluir: () => avancar.mock.results[0].value as Promise<void> };
}

export async function gravar(m: Montagem, lido: object) {
  const { preenchimento, concluir } = await gravarAteOPreenchimento(m);
  preenchimento.flush(null, SEM_CONTEUDO);
  (await pedido(m, DETALHE)).flush(processo(lido));
  await concluir();
  return preenchimento.request.body;
}

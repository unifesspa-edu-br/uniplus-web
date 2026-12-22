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
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS } from './processo-seletivo.page.testing';
import { SinalDeRequisicoes } from './sinal-de-requisicoes.testing';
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

const AVISO = 'Escolha a regra do momento do remanejamento. Ela é necessária para publicar.';
const [OCUPACAO, QUADRO] = regrasDoPreenchimento([]);
const MOMENTO = { codigo: 'momento', versao: '1' };
const REGRAS: readonly RegraCatalogoDto[] = [
  OCUPACAO,
  QUADRO,
  {
    ...OCUPACAO,
    ...MOMENTO,
    tipo: { codigo: TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO, rotulo: '' },
  },
];

const SEM_MOMENTO = {
  regraDeOcupacao: { codigo: OCUPACAO.codigo, versao: OCUPACAO.versao },
  ordemDeOcupacao: ['AC_I'],
  regraDoQuadroDeRemanejamento: { codigo: QUADRO.codigo, versao: QUADRO.versao },
  quadroDeRemanejamento: [{ modalidadeCodigo: 'AC_I', destinos: [] }],
  regraDoMomentoDoRemanejamento: null,
};
const COM_MOMENTO = { ...SEM_MOMENTO, regraDoMomentoDoRemanejamento: MOMENTO };

function processo(preenchimentoDasVagas: object | null) {
  return dtoComCronograma({
    id: PROCESSO_ID,
    situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
    distribuicaoVagas: [
      {
        ...DISTRIBUICAO,
        modalidades: [
          { ...DISTRIBUICAO.modalidades[0], codigo: 'AC_I', regraDeAplicabilidade: [] },
        ],
      },
    ],
    opcoesDeCurso: { numero: 1, indicaCursoDaListaDeEspera: false },
    preenchimentoDasVagas,
  });
}

const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const DISTRIBUICAO_URL = `${DETALHE}/distribuicao-vagas`;
const OPCOES_URL = `${DETALHE}/opcoes-de-curso`;
const PREENCHIMENTO_URL = `${DETALHE}/preenchimento-das-vagas`;
const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
const FALHA_DO_SERVIDOR = { status: 500, statusText: 'Server Error' };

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

describe('Aviso da regra do momento na Revisão, depois de gravar as vagas', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...PAGE_PROVIDERS,
        ProcessosSeletivosApi,
        VagasDoProcessoApi,
        { provide: RegrasCatalogoApi, useValue: catalogoDeRegras },
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        provideHttpClient(
          withInterceptors([
            (req, next) => requisicoes.interceptar(req, next),
            apiResultInterceptor,
          ]),
        ),
        provideHttpClientTesting(),
      ],
    });
    for (const passo of PASSOS_SEM_TELA) TestBed.overrideTemplate(passo, '');
    await TestBed.compileComponents();
  });

  function montar(preenchimento: object | null) {
    requisicoes = new SinalDeRequisicoes();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProcessoSeletivoPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(ROTA_FUNDAMENTOS).flush(CATALOGO);
    const store = fixture.componentInstance.store;
    store.hidratar(processo(preenchimento));
    store.goTo(ROTULOS_DOS_PASSOS.indexOf('Vagas'));
    fixture.detectChanges();
    const passo = fixture.debugElement.query(By.directive(VagasPassoComponent));
    const componente = passo.componentInstance as VagasPassoComponent;
    vi.spyOn(componente, 'validar').mockReturnValue({ valid: true });
    vi.spyOn(componente, 'confirmacaoDeGravacao').mockReturnValue(null);
    return {
      fixture,
      http,
      store,
      escolha: passo.injector.get(EscolhaDoPreenchimento),
      estado: passo.injector.get(EstadoDoPassoDeVagas),
    };
  }

  type Montagem = ReturnType<typeof montar>;

  function irPara(m: Montagem, passo: (typeof ROTULOS_DOS_PASSOS)[number]): void {
    m.store.goTo(ROTULOS_DOS_PASSOS.indexOf(passo));
    m.fixture.detectChanges();
  }

  function elemento(m: Montagem, seletor: string): HTMLElement {
    const achado = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(seletor);
    if (!achado) throw new Error(`Elemento não encontrado: ${seletor}`);
    return achado;
  }

  function revisao(m: Montagem): string {
    irPara(m, 'Revisão e publicação');
    return elemento(m, 'sel-step-revisao').textContent ?? '';
  }

  async function pedido(m: Montagem, rota: string) {
    await requisicoes.aguardar(rota);
    return m.http.expectOne(rota);
  }

  const botao = (m: Montagem): HTMLElement => elemento(m, '.wiz-footer .btn--primary');

  /** Clica no botão do passo e aceita a distribuição e as opções; devolve o pedido do preenchimento. */
  async function gravarAteOPreenchimento(m: Montagem) {
    irPara(m, 'Vagas');
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    (await pedido(m, DISTRIBUICAO_URL)).flush(null, SEM_CONTEUDO);
    (await pedido(m, OPCOES_URL)).flush(null, SEM_CONTEUDO);
    const preenchimento = await pedido(m, PREENCHIMENTO_URL);
    return { preenchimento, concluir: () => avancar.mock.results[0].value as Promise<void> };
  }

  async function gravar(m: Montagem, lido: object) {
    const { preenchimento, concluir } = await gravarAteOPreenchimento(m);
    preenchimento.flush(null, SEM_CONTEUDO);
    (await pedido(m, DETALHE)).flush(processo(lido));
    await concluir();
    return preenchimento.request.body;
  }

  it('não mostra o aviso depois de gravar com a regra no passo Vagas', async () => {
    const m = montar(SEM_MOMENTO);
    expect(revisao(m)).toContain(AVISO);
    m.escolha.escolher('momento', MOMENTO);

    const corpo = await gravar(m, COM_MOMENTO);

    expect(corpo).toMatchObject({ regraDoMomentoDoRemanejamento: MOMENTO });
    expect(revisao(m)).not.toContain(AVISO);
  });

  it('mostra o aviso, na região antes vazia, depois de gravar pela primeira vez sem a regra', async () => {
    const m = montar(null);
    irPara(m, 'Revisão e publicação');
    const regiao = elemento(m, 'sel-step-revisao p[role="status"]:not([class])');
    expect(regiao.textContent?.trim()).toBe('');

    const corpo = await gravar(m, SEM_MOMENTO);

    expect(corpo).not.toHaveProperty('regraDoMomentoDoRemanejamento');
    expect(revisao(m)).toContain(AVISO);
    expect(regiao.textContent).toContain(AVISO);
  });

  it('mantém o aviso quando o preenchimento é recusado', async () => {
    const m = montar(SEM_MOMENTO);
    m.escolha.escolher('momento', MOMENTO);
    const { preenchimento, concluir } = await gravarAteOPreenchimento(m);

    preenchimento.flush(
      { type: 'about:blank', title: 'Recusa', status: 422, code: 'recusa', traceId: 't' },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await concluir();

    expect(revisao(m)).toContain(AVISO);
  });

  it('não mostra o aviso depois de gravação aceita cuja releitura falhou', async () => {
    const m = montar(SEM_MOMENTO);
    m.escolha.escolher('momento', MOMENTO);
    const { preenchimento, concluir } = await gravarAteOPreenchimento(m);

    preenchimento.flush(null, SEM_CONTEUDO);
    (await pedido(m, DETALHE)).flush(null, FALHA_DO_SERVIDOR);
    await concluir();

    expect(revisao(m)).not.toContain(AVISO);
  });

  it('não mostra o aviso depois da repetição aceita da gravação do preenchimento', async () => {
    const m = montar(SEM_MOMENTO);
    m.escolha.escolher('momento', MOMENTO);
    const { preenchimento, concluir } = await gravarAteOPreenchimento(m);
    preenchimento.error(new ProgressEvent('error'));
    await concluir();
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');

    botao(m).click();
    (await pedido(m, PREENCHIMENTO_URL)).flush(null, SEM_CONTEUDO);
    (await pedido(m, DETALHE)).flush(processo(COM_MOMENTO));
    await vi.waitFor(() => expect(m.store.releituraPendente()).toBe(false));
    await vi.waitFor(() => expect(m.store.salvando()).toBe(false));

    expect(revisao(m)).not.toContain(AVISO);
  });

  it('conserva o padrão em tela depois de gravar, sem oferta que o siga', async () => {
    const m = montar(SEM_MOMENTO);
    const proprias = m.store.draft().vagas.ofertas.map((oferta) => ({ ...oferta, propria: true }));
    m.store.patchObjectSection('vagas', { ofertas: proprias });
    const padrao = m.estado.padrao();
    m.store.patchObjectSection('vagas', {
      ofertas: proprias.map((oferta) => ({ ...oferta, pr: '0,6' })),
    });

    await gravar(m, SEM_MOMENTO);

    expect(padrao.pr).toBe('0,5');
    expect(m.estado.padrao()).toEqual(padrao);
  });
});

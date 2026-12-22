import { expect, type Locator, type Page, type Route } from '@playwright/test';
import type {
  DadosDaTurmaDeIngresso,
  OfertaCursoDto,
  TurmaDeIngressoDto,
} from '@uniplus/shared-data/configuracao';
import { horizontalOverflow, runAxeWcagAA, type JsonDaApi } from '@uniplus/shared-e2e';
import { CURSO, LOCAL, OFERTA, UNIDADE } from './dados-de-oferta-de-curso';
import {
  OK,
  envioDe,
  esperarARecarga,
  responder,
  responderPreflight,
  servirLeitura,
  type Envio,
  type Resposta,
} from './escritas-retidas';

/** As turmas de ingresso da Medicina do requisito: 30 vagas anuais, em duas turmas de 15. */

export type Turma = JsonDaApi<TurmaDeIngressoDto>;

export const OFERTA_DE_MEDICINA: JsonDaApi<OfertaCursoDto> = {
  ...OFERTA,
  codigo: 'MEDICINA_MARABA',
  vagasAnuaisAutorizadas: 30,
};

/** Nome acessível das ações da linha da oferta de Medicina na lista de ofertas. */
export const IDENTIFICADOR_DA_MEDICINA =
  'Medicina · IGE · Campus sede — Marabá · Regular · Matutino';

export const CAMINHO_DAS_TURMAS = `/ofertas-curso/${OFERTA.id}/turmas`;

export const PRIMEIRA_TURMA: Turma = {
  id: '01960000-0000-7000-0000-000000000a01',
  ofertaCursoId: OFERTA.id,
  numero: 1,
  nome: 'Medicina 2027 — turma 1',
  anoDeIngresso: 2027,
  periodoDeIngresso: 2,
  totalDeVagas: 15,
  identificadorDoCurriculoNoSistemaAcademico: '6412',
};

export const SEGUNDA_TURMA: Turma = {
  ...PRIMEIRA_TURMA,
  id: '01960000-0000-7000-0000-000000000a02',
  numero: 2,
  nome: 'Medicina 2027 — turma 2',
  periodoDeIngresso: 4,
};

export interface CenarioDasTurmas {
  readonly turmas?: readonly Turma[];
  /** Recusas das primeiras escritas, na ordem; depois delas a escrita é aceita e muda a lista. */
  readonly recusas?: readonly Resposta[];
}

/** O corpo que o cadastro e a alteração da turma enviam. */
export function dadosDe(turma: Turma): Record<string, unknown> {
  const soDaLeitura = ['id', 'ofertaCursoId'];
  return Object.fromEntries(Object.entries(turma).filter(([nome]) => !soDaLeitura.includes(nome)));
}

/** A API das turmas guardada em memória: a leitura devolve o que as escritas deixaram. */
class TurmasEmMemoria {
  readonly envios: Envio[] = [];
  private turmas: Turma[];
  private readonly recusas: Resposta[];

  constructor({ turmas = [PRIMEIRA_TURMA, SEGUNDA_TURMA], recusas = [] }: CenarioDasTurmas) {
    this.turmas = [...turmas];
    this.recusas = [...recusas];
  }

  /** A releitura demora, como na rede: o foco só pode voltar depois dela. */
  async ler(route: Route): Promise<void> {
    if (this.envios.length > 0) await esperarARecarga();
    await responder(route, { status: 200, corpo: this.turmas });
  }

  async escrever(route: Route): Promise<void> {
    const requisicao = route.request();
    const envio = envioDe(requisicao, requisicao.headers()['idempotency-key']);
    this.envios.push(envio);
    const recusa = this.recusas.shift();
    const criada = `01960000-0000-7000-0000-000000000b0${this.envios.length}`;
    if (recusa === undefined || recusa.listaMudou) this.aplicar(envio, criada);
    const aceita = envio.metodo === 'POST' ? { status: 201, corpo: criada } : OK;
    await responder(route, recusa ?? aceita);
  }

  private aplicar({ metodo, caminho, corpo }: Envio, criada: string): void {
    const id = caminho.split('/').pop();
    const dados = corpo as JsonDaApi<DadosDaTurmaDeIngresso>;
    if (metodo === 'POST') {
      this.turmas = [...this.turmas, { ...dados, id: criada, ofertaCursoId: OFERTA.id }];
    } else if (metodo === 'DELETE') {
      this.turmas = this.turmas.filter((turma) => turma.id !== id);
    } else {
      this.turmas = this.turmas.map((turma) => (turma.id === id ? { ...turma, ...dados } : turma));
    }
  }
}

async function servirAOferta(page: Page): Promise<void> {
  const curso = { ...CURSO, codigo: 'MEDICINA', nome: 'Medicina' };
  const daOferta = new RegExp(`/api/configuracao/ofertas-curso/${OFERTA.id}$`);
  await servirLeitura(page, /\/api\/configuracao\/ofertas-curso(\?.*)?$/, [OFERTA_DE_MEDICINA]);
  await servirLeitura(page, daOferta, OFERTA_DE_MEDICINA);
  await servirLeitura(page, /\/api\/configuracao\/cursos(\?.*)?$/, [curso]);
  await servirLeitura(page, /\/api\/configuracao\/locais-oferta(\?.*)?$/, [LOCAL]);
  await servirLeitura(page, /\/api\/organizacao\/unidades(\?.*)?$/, [UNIDADE]);
}

async function interceptar(
  page: Page,
  rota: RegExp,
  atender: (route: Route) => Promise<void>,
): Promise<void> {
  await page.route(rota, (route) =>
    route.request().method() === 'OPTIONS' ? responderPreflight(route) : atender(route),
  );
}

export async function mockApiDasTurmas(
  page: Page,
  cenario: CenarioDasTurmas = {},
): Promise<TurmasEmMemoria> {
  const api = new TurmasEmMemoria(cenario);
  const leitura = new RegExp(`/api/configuracao/ofertas-curso/${OFERTA.id}/turmas$`);
  const escrita = new RegExp(
    `/api/configuracao/admin/ofertas-curso/${OFERTA.id}/turmas(/[^/?]+)?$`,
  );
  await servirAOferta(page);
  await interceptar(page, leitura, (route) => api.ler(route));
  await interceptar(page, escrita, (route) => api.escrever(route));
  return api;
}

export const titulo = (page: Page) =>
  page.getByRole('heading', { name: 'Turmas de ingresso', level: 1 });
export const semTurmas = (page: Page) =>
  page.getByRole('heading', { name: 'Nenhuma turma de ingresso cadastrada' });
export const nova = (page: Page) => page.getByRole('button', { name: 'Nova turma', exact: true });
export const editar = (page: Page, numero: Turma['numero']) =>
  page.getByRole('button', { name: `Editar turma ${numero} de 2027`, exact: true });
export const remover = (page: Page, numero: Turma['numero']) =>
  page.getByRole('button', { name: `Remover turma ${numero} de 2027`, exact: true });
export const linha = (page: Page, numero: Turma['numero']) =>
  page.getByRole('row', { name: new RegExp(`Medicina 2027 — turma ${numero}`) });
export const formulario = (page: Page) =>
  page.getByRole('dialog', { name: 'Formulário de turma de ingresso' });
export const confirmacao = (page: Page) => page.getByRole('dialog', { name: 'Remover turma' });
export const confirmarRemocao = (page: Page) =>
  confirmacao(page).getByRole('button', { name: 'Remover', exact: true });
/** O desfecho que a página anuncia ao leitor de tela. */
export const anuncio = (page: Page, texto: string) =>
  page.getByRole('main').getByRole('status').filter({ hasText: texto });
export const avisos = (page: Page) => page.getByRole('region', { name: 'Notificações do sistema' });

export async function abrirTurmas(
  page: Page,
  cenario: CenarioDasTurmas = {},
): Promise<TurmasEmMemoria> {
  const api = await mockApiDasTurmas(page, cenario);
  await page.goto(CAMINHO_DAS_TURMAS);
  await expect(titulo(page)).toBeVisible();
  return api;
}

type Campo = readonly [Locator, string];

function textosDaTurma(
  drawer: Locator,
  turma: Turma,
): readonly [Campo, Campo, Campo, Campo, Campo] {
  const texto = (name: string) => drawer.getByRole('textbox', { name });
  return [
    [texto('Número da turma'), String(turma.numero)],
    [texto('Total de vagas'), String(turma.totalDeVagas)],
    [texto('Nome'), turma.nome],
    [texto('Ano de ingresso'), String(turma.anoDeIngresso)],
    [texto('Currículo no SIGAA'), turma.identificadorDoCurriculoNoSistemaAcademico],
  ];
}

const periodoDaTurma = (drawer: Locator, turma: Turma): Campo => [
  drawer.getByRole('combobox', { name: 'Período de ingresso' }),
  String(turma.periodoDeIngresso),
];

/** Os campos do formulário, na ordem em que o teclado os percorre, com o valor da turma. */
export function camposDaTurma(drawer: Locator, turma: Turma): readonly Campo[] {
  const [numero, vagas, nome, ano, curriculo] = textosDaTurma(drawer, turma);
  return [numero, vagas, nome, ano, periodoDaTurma(drawer, turma), curriculo];
}

export async function preencherTurma(drawer: Locator, turma: Turma): Promise<void> {
  const [periodo, opcao] = periodoDaTurma(drawer, turma);
  await periodo.selectOption(opcao);
  for (const [campo, valor] of textosDaTurma(drawer, turma)) await campo.fill(valor);
}

/** Avança com Tab até o alvo, sem usar o ponteiro. */
export async function tabAte(page: Page, alvo: Locator): Promise<void> {
  for (let passo = 0; passo < 60; passo += 1) {
    await page.keyboard.press('Tab');
    if (await alvo.evaluate((elemento) => elemento === document.activeElement)) break;
  }
  await expect(alvo).toBeFocused();
}

export async function expectSemViolacoes(page: Page): Promise<void> {
  // A animação cancelada (o indicador que sai da tela) rejeita a promessa, e já acabou.
  await page.evaluate(() =>
    Promise.allSettled(document.getAnimations().map((item) => item.finished)),
  );
  const { violations } = await runAxeWcagAA(page);
  expect(violations.map((violacao) => violacao.id)).toEqual([]);
}

/** Nem o documento, nem o conteúdo da página, nem as áreas informadas rolam na horizontal. */
export async function expectSemRolagemHorizontal(page: Page, ...areas: Locator[]): Promise<void> {
  expect(await horizontalOverflow(page)).toEqual([]);
  for (const area of [page.getByRole('main'), ...areas]) {
    expect(await area.evaluate((el) => el.scrollWidth > el.clientWidth + 1)).toBe(false);
  }
}

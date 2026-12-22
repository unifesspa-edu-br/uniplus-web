import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ApplicationRef, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  PerfisDeAcessoService,
  type EstadoDosPerfis,
  type PerfilConcedido,
} from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  AssinanteDto,
  CONFIGURACAO_BASE_PATH,
  SituacaoDoCadastroDeAssinanteCodigo,
} from '@uniplus/shared-data/configuracao';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { vi } from 'vitest';
import { CampoDoAssinante, ValoresDoAssinante } from './assinante-form';
import { AssinantesPage } from './assinantes.page';

const BASE = 'http://localhost:5000';

export const CTIC = '01960000-0000-7000-0000-0000000000c1';
export const CEPS = '01960000-0000-7000-0000-0000000000c2';

export const urlDaUnidade = (unidadeId: string): string =>
  `${BASE}/api/configuracao/unidades/${unidadeId}/assinantes`;

export const urlDoAssinante = (assinanteId: string): string =>
  `${urlDaUnidade(CTIC)}/${assinanteId}`;

export const URL_DAS_UNIDADES = `${BASE}/api/organizacao/unidades`;

export function perfilNaUnidade(unidadeId: string, sigla: string): PerfilConcedido {
  return {
    aguardaAceiteDoTermo: false,
    concessaoId: `concessao-${sigla}`,
    perfilId: 'perfil',
    nome: 'Gestão do cadastro de assinantes',
    escopoTipo: { codigo: 'UNIDADE', rotulo: 'Unidade' },
    unidadeId,
    unidadeSigla: sigla,
    unidadeNome: `Unidade ${sigla}`,
    validaAte: null,
  };
}

/** Pessoas fictícias. */
export const BETINA: AssinanteDto = {
  id: '01960000-0000-7000-0000-000000000b01',
  nome: 'Betina Neves',
  cpfMascarado: '***.456.789-**',
  unidadeId: CTIC,
  situacao: { codigo: SituacaoDoCadastroDeAssinanteCodigo.ATIVA, rotulo: 'Ativa' },
  aceiteVigente: false,
  revisaoDoAceite: 0,
  primeiroAceiteEm: null,
  ultimoAceiteEm: null,
  versaoDoCadastro: 3,
};

export const DAVI: AssinanteDto = {
  ...BETINA,
  id: '01960000-0000-7000-0000-000000000b02',
  nome: 'Davi Rocha',
  cpfMascarado: '***.222.333-**',
  aceiteVigente: true,
  primeiroAceiteEm: '2026-03-10T15:00:00Z',
  ultimoAceiteEm: '2026-03-10T15:00:00Z',
};

export const LIA: AssinanteDto = {
  ...DAVI,
  id: '01960000-0000-7000-0000-000000000b03',
  nome: 'Lia Campos',
  situacao: { codigo: SituacaoDoCadastroDeAssinanteCodigo.INATIVA, rotulo: 'Inativa' },
  aceiteVigente: false,
};

export const NOVA_PESSOA: ValoresDoAssinante = {
  nome: '  Rita Moreira  ',
  cpf: '529.982.247-25',
  email: 'rita.moreira@exemplo.invalid',
  telefone: '(94) 99123-4567',
};

export interface PerfisSimulados {
  readonly perfis: readonly PerfilConcedido[];
  readonly estado?: EstadoDosPerfis;
}

function perfisDeTeste({ perfis, estado = 'carregada' }: PerfisSimulados) {
  return {
    perfis: signal(perfis),
    estado: signal(estado),
    mensagemDaFalha: signal('Não foi possível consultar os perfis de acesso.'),
    recarregar: vi.fn(() => Promise.resolve()),
  };
}

export class PaginaDeAssinantes {
  readonly http = TestBed.inject(HttpTestingController);
  private readonly app = TestBed.inject(ApplicationRef);

  constructor(
    private readonly fixture: ComponentFixture<AssinantesPage>,
    readonly perfis: ReturnType<typeof perfisDeTeste>,
  ) {}

  get raiz(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  texto(): string {
    return (this.raiz.textContent ?? '').replace(/\s+/g, ' ');
  }

  async propagar(): Promise<void> {
    await Promise.resolve();
    this.app.tick();
    this.fixture.detectChanges();
  }

  linhas(): string[][] {
    return Array.from(this.raiz.querySelectorAll('tbody tr'), (linha) =>
      Array.from(linha.querySelectorAll('td'), (celula) => celula.textContent?.trim() ?? ''),
    );
  }

  elemento<T extends HTMLElement = HTMLElement>(seletor: string): T {
    const encontrado = this.raiz.querySelector<T>(seletor);
    if (encontrado === null) throw new Error(`Elemento ausente: ${seletor}.`);
    return encontrado;
  }

  salvarAlteracao = 'cfg-assinante-formulario[modo="editar"] button[type="submit"]';
  campoDaAlteracao = (nome: CampoDoAssinante): HTMLInputElement =>
    this.elemento(`#cfg-assinante-alteracao-${nome}`);

  async preencherAlteracao(nome: CampoDoAssinante, valor: string): Promise<void> {
    const campo = this.campoDaAlteracao(nome);
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await this.propagar();
  }

  async responder(assinantes: readonly AssinanteDto[], unidadeId = CTIC): Promise<void> {
    this.http.expectOne(urlDaUnidade(unidadeId)).flush(assinantes);
    await this.propagar();
  }

  async escolher(unidadeId: string): Promise<void> {
    const unidade = this.elemento<HTMLSelectElement>('#cfg-assinantes-unidade');
    unidade.value = unidadeId;
    unidade.dispatchEvent(new Event('change'));
    await this.propagar();
  }

  async clicar(seletor: string): Promise<void> {
    const botao = this.elemento<HTMLButtonElement>(seletor);
    botao.focus();
    botao.click();
    await this.propagar();
  }

  reenvio = (nome: string): string => `button[aria-label="Reenviar convite para ${nome}"]`;
  campo = (nome: CampoDoAssinante): HTMLInputElement => this.elemento(`#cfg-assinante-${nome}`);
  salvar = 'button[form="cfg-assinante-form"]';
  cancelar = '.form-drawer__footer button[type="button"]';
  drawer = (): HTMLDialogElement => this.elemento('ui-drawer dialog');
  anuncio = (): string => this.elemento(':scope > span.sr-only[role="status"]').textContent ?? '';
  alertaDoFormulario = (): string =>
    this.raiz.querySelector('ui-drawer ui-alert')?.textContent?.replace(/\s+/g, ' ') ?? '';

  erroDe(nome: CampoDoAssinante): string {
    const sufixo = nome === 'cpf' ? 'error' : 'erro';
    const erro = this.raiz.querySelector(`#cfg-assinante-${nome}-${sufixo}`);
    return (erro?.querySelector('span') ?? erro)?.textContent?.trim() ?? '';
  }

  async preencher(valores: Partial<ValoresDoAssinante>): Promise<void> {
    for (const [nome, valor] of Object.entries(valores)) {
      const campo = this.campo(nome as CampoDoAssinante);
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
    }
    await this.propagar();
  }

  /** Abre o cadastro, preenche a pessoa e devolve a escrita que partiu. */
  async cadastrar(valores: ValoresDoAssinante = NOVA_PESSOA): Promise<TestRequest> {
    await this.clicar('#cfg-assinantes-novo');
    await this.preencher(valores);
    await this.clicar(this.salvar);
    return this.http.expectOne(urlDaUnidade(CTIC));
  }
}

function configurarPagina(perfis: ReturnType<typeof perfisDeTeste>): void {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      { provide: ORGANIZACAO_BASE_PATH, useValue: BASE },
      { provide: PerfisDeAcessoService, useValue: perfis },
    ],
  });
}

/** Monta a página com os perfis informados, antes de qualquer resposta da API. */
export async function abrirAssinantes(
  simulados: PerfisSimulados = { perfis: [perfilNaUnidade(CTIC, 'CTIC')] },
): Promise<PaginaDeAssinantes> {
  const perfis = perfisDeTeste(simulados);
  configurarPagina(perfis);
  const pagina = new PaginaDeAssinantes(TestBed.createComponent(AssinantesPage), perfis);
  document.body.appendChild(pagina.raiz);
  await pagina.propagar();
  return pagina;
}

/** A recusa da API no formato `problem+json`. */
export function recusa(status: number, code: string, title: string) {
  return [
    { type: 'about:blank', title, status, code, traceId: 'teste' },
    { status, statusText: title, headers: { 'content-type': 'application/problem+json' } },
  ] as const;
}

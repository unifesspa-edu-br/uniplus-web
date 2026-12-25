import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type EnvironmentProviders, type Provider, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, type Observable } from 'rxjs';
import { vi } from 'vitest';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { RELOGIO } from '@uniplus/shared-core/relogio';
import { type ApiResult, apiFailure, apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  BlocoSistemaCodigo,
  TipoPaginaFormularioCodigo,
  type AvaliacaoDaInscricaoDto,
  type AvaliacaoDaInscricaoRequest,
  type ReciboDaInscricaoDto,
  type FormularioApresentadoDoProcessoDto,
  type InscricaoDto,
  type InscricaoRequest,
  SELECAO_BASE_PATH,
  SituacaoInscricaoCodigo,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';
import { type ArquivoEnviado } from '@uniplus/shared-inscricao/formulario';
import {
  BUSCA_DE_CEP,
  BUSCA_DE_MUNICIPIOS,
  LEITURA_DE_MUNICIPIO_POR_CODIGO,
} from '@uniplus/shared-ui/components';
import type { OfertaDaInscricao } from '../oferta-da-inscricao';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';
import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  campoColetado,
  comoEnum,
  comCampoColetado,
  comFormulario,
} from './inscricao-do-candidato.testing';
import { InscricaoDoCandidatoPage } from './inscricao-do-candidato.page';
import { provedorDaLista } from './minhas-inscricoes.testing';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import { InscricaoDoCandidatoService } from './inscricao-do-candidato.service';
/** Fernanda Drumond, persona fictícia do portal de documentação. */
export const CPF_DA_CONTA = '69959836371';
export const NOME_DA_CONTA = 'Fernanda Laura Nicole Drumond';
export const PROCESSO = '0199e000-0000-7000-8000-0000000000d1';
export const MEDICINA: OfertaDaInscricao = { id: 'oferta-1', nome: 'Medicina — Marabá' };
export const DIREITO: OfertaDaInscricao = { id: 'oferta-2', nome: 'Direito — Marabá' };
export const ENGENHARIA: OfertaDaInscricao = {
  id: 'oferta-3',
  nome: 'Engenharia da Computação — Marabá',
};
export const ok = <T>(data: T): Observable<ApiResult<T>> => of(apiOk(data, 200, new HttpHeaders()));
export const problema = (status: number, code: string) =>
  apiFailure(
    { type: 'about:blank', title: 'Recusa', status, code, traceId: '' },
    status,
    new HttpHeaders(),
  );
export const RECIBO: ReciboDaInscricaoDto = {
  inscricaoId: '0199e000-0000-7000-8000-0000000000e1',
  numeroInscricao: '2027-000001',
  numeroDoComprovante: 2,
  instante: '2026-11-07T15:00:00Z',
};

export const SEM_DOCUMENTOS: AvaliacaoDaInscricaoDto['documentos'] = { fases: [] };

/** A avaliação em que o candidato concorre nas modalidades de nome dado. */
export const concorrendoEm = (...nomes: string[]): AvaliacaoDaInscricaoDto => ({
  modalidades: {
    derivada: true,
    situacao: {
      codigo: 'CONCORRE' as NonNullable<
        AvaliacaoDaInscricaoDto['modalidades']['situacao']
      >['codigo'],
      rotulo: 'Concorrendo',
    },
    itens: nomes.map((nome, ordem) => ({ codigo: `M${ordem}`, nome, ordem })),
    pendencias: [],
  },
  documentos: SEM_DOCUMENTOS,
});
export const SEM_DERIVACAO: AvaliacaoDaInscricaoDto = {
  modalidades: { derivada: false, situacao: null, itens: [], pendencias: [] },
  documentos: SEM_DOCUMENTOS,
};

/** O formulário de teste com o bloco das modalidades, que dependem do nome. */
export const COM_MODALIDADES: FormularioApresentadoDoProcessoDto = {
  ...comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
    paginas: [
      ...FORMULARIO_DE_INSCRICAO_MOCK.formulario.paginas,
      {
        codigo: 'MODALIDADES',
        codigoNasRegras: null,
        ordem: 3,
        tipo: comoEnum(TipoPaginaFormularioCodigo.BLOCO),
        bloco: comoEnum(BlocoSistemaCodigo.MODALIDADES_CALCULADAS),
        apresentacao: { titulo: 'Modalidades de concorrência', descricao: null, aviso: null },
      },
    ],
  }),
  dependenciasDaAvaliacao: { dados: ['NOME'], grupos: [] },
  dependenciasDoFator: null,
};

/** O formulário de teste que também coleta o nome social. */
export const COM_NOME_SOCIAL = comCampoColetado(
  comCampoColetado(
    FORMULARIO_DE_INSCRICAO_MOCK,
    campoColetado('DESEJA_NOME_SOCIAL', 'Deseja usar nome social', TipoDeCampoCodigo.SIM_OU_NAO, {
      ordem: 8,
    }),
  ),
  campoColetado('NOME_SOCIAL', 'Nome social', TipoDeCampoCodigo.TEXTO, { ordem: 9 }),
);

const INSCRICAO_EM_RASCUNHO: InscricaoDto = {
  id: 'inscricao-1',
  processoSeletivoId: PROCESSO,
  situacao: { codigo: SituacaoInscricaoCodigo.RASCUNHO, rotulo: 'Situação de teste' },
  numeroInscricao: null,
  formulario: {
    versaoFormularioId: 'versao-1',
    respostas: {},
    derivados: {},
    datasDeReferenciaDosDerivados: {},
    grupos: {},
    aceites: [],
  },
  escolhasDeCurso: {
    ofertaCursoId: null,
    ofertaCursoSegundaOpcaoId: null,
    ofertaCursoListaDeEsperaId: null,
    indicaCursoDaListaDeEspera: false,
    numeroDeOpcoesDeCurso: 1,
    ofertas: [],
  },
  eTag: '"inscricao-1:1"',
  formulariosEnviados: [],
  avaliacao: SEM_DERIVACAO,
};
type DaRaizDaInscricao = Omit<InscricaoDto, 'formulario' | 'escolhasDeCurso'>;

/** O que o teste ajusta da inscrição: a raiz, o formulário e as escolhas de curso, num só nível. */
export type AjustesDaInscricao = Partial<
  DaRaizDaInscricao & InscricaoDto['formulario'] & InscricaoDto['escolhasDeCurso']
>;

const CAMPOS_DO_FORMULARIO = Object.keys(INSCRICAO_EM_RASCUNHO.formulario);
const CAMPOS_DAS_ESCOLHAS = Object.keys(INSCRICAO_EM_RASCUNHO.escolhasDeCurso);

/** Só as entradas ajustadas que pertencem ao grupo; `undefined` não apaga o valor de partida. */
function entradasDo(ajustes: AjustesDaInscricao, pertence: (campo: string) => boolean): object {
  return Object.fromEntries(
    Object.entries(ajustes).filter(([campo, valor]) => valor !== undefined && pertence(campo)),
  );
}

export const inscricao = (ajustes: AjustesDaInscricao = {}): InscricaoDto => ({
  ...INSCRICAO_EM_RASCUNHO,
  ...entradasDo(
    ajustes,
    (c) => !CAMPOS_DO_FORMULARIO.includes(c) && !CAMPOS_DAS_ESCOLHAS.includes(c),
  ),
  formulario: {
    ...INSCRICAO_EM_RASCUNHO.formulario,
    ...entradasDo(ajustes, (c) => CAMPOS_DO_FORMULARIO.includes(c)),
  },
  escolhasDeCurso: {
    ...INSCRICAO_EM_RASCUNHO.escolhasDeCurso,
    ...entradasDo(ajustes, (c) => CAMPOS_DAS_ESCOLHAS.includes(c)),
  },
});

/** Tudo o que o formulário de teste pede, com os dados da persona: o envio sai sem pendência. */
export const RESPONDIDA: AjustesDaInscricao = {
  respostas: {
    NOME: 'Fernanda Laura Nicole Drumond',
    DATA_NASCIMENTO: '1970-02-02',
    ENDERECO_RESIDENCIAL: {
      cep: '79096730',
      logradouro: 'Rua Dario Tomazelli Júnior',
      numero: '743',
      bairro: 'Caiobá',
      cidade: { codigoIbge: '5002704', nome: 'Campo Grande', uf: 'MS' },
      nivelResolucao: 'logradouro',
      origem: 'logradouro',
    },
  },
  aceites: [
    { formularioCodigo: 'INSCRICAO', codigo: 'VERACIDADE', versaoId: 'v1', hashVersao: 'h1' },
  ],
};

export class ServicoDublê extends InscricaoDoCandidatoService {
  inscricao = inscricao();
  formularios: readonly FormularioApresentadoDoProcessoDto[] = [FORMULARIO_DE_INSCRICAO_MOCK];
  ofertas: readonly OfertaDaInscricao[] = [MEDICINA];
  /** Quantas opções de curso a versão fixada admite. */
  opcoes = 1;
  readonly salvos: InscricaoRequest[] = [];
  readonly enviados: InscricaoRequest[] = [];
  readonly avaliacoes: AvaliacaoDaInscricaoRequest[] = [];
  recusaDoEnvio: ApiResult<ReciboDaInscricaoDto> | null = null;

  /** A inscrição como a API a devolve: com as ofertas e o número de opções da versão fixada. */
  private lida(): InscricaoDto {
    const { escolhasDeCurso } = this.inscricao;
    return {
      ...this.inscricao,
      escolhasDeCurso: {
        ...escolhasDeCurso,
        numeroDeOpcoesDeCurso: this.opcoes,
        ofertas: this.ofertasDaVersao(),
      },
    };
  }

  private ofertasDaVersao(): InscricaoDto['escolhasDeCurso']['ofertas'] {
    return this.ofertas.map((o) => ({
      ofertaCursoOrigemId: o.id,
      nome: o.nome,
      cidadeDoLocalDeOferta: 'Marabá',
      regimeDeTurno: 'REGULAR',
      cursoNome: o.nome,
      cursoGrau: 'Bacharelado',
      unidadeOfertanteNome: 'Campus Marabá',
      turnos: [],
    }));
  }
  iniciar = () => ok(this.lida());
  obter = () => ok(this.lida());
  salvar = (_: string, request: InscricaoRequest) => {
    this.salvos.push(request);
    return ok(this.inscricao);
  };
  avaliar = (_: string, request: AvaliacaoDaInscricaoRequest) => {
    this.avaliacoes.push(request);
    return ok(concorrendoEm('Ampla concorrência'));
  };
  submeter = (_: string, request: InscricaoRequest) => {
    this.enviados.push(request);
    return this.recusaDoEnvio ? of(this.recusaDoEnvio) : ok(RECIBO);
  };
}

export const botao = (tela: HTMLElement, texto: string): HTMLButtonElement =>
  [...tela.querySelectorAll('button')].find((b) =>
    b.textContent?.trim().startsWith(texto),
  ) as HTMLButtonElement;

export function botaoDeEnvio(tela: HTMLElement): HTMLButtonElement {
  const enviar = tela.querySelector<HTMLButtonElement>('#enviar-inscricao');
  if (!enviar) throw new Error('Botão Enviar inscrição não encontrado');
  return enviar;
}

export const indisponivel = (botao: HTMLElement | undefined): boolean =>
  botao?.getAttribute('aria-disabled') === 'true';

export const passos = (tela: HTMLElement): HTMLButtonElement[] => [
  ...tela.querySelectorAll<HTMLButtonElement>(
    'insc-formulario-do-candidato nav:is([aria-label="Passos da inscrição"], [aria-label="Seções do formulário"]) button',
  ),
];

export const campoDe = (tela: HTMLElement, dado: string): HTMLInputElement =>
  tela.querySelector(`[data-campo="${dado}"] input`) as HTMLInputElement;

/** A página aberta com o serviço, a conta, o envio de documentos e o relógio de teste. */
export class CenarioDaInscricao {
  readonly servico = new ServicoDublê();
  readonly removerDoEnvio = vi.fn().mockResolvedValue({ ok: true });
  readonly descartarDoEnvio = vi.fn().mockResolvedValue({ ok: true });
  readonly mudancasDoEnvio = signal(0);
  readonly ocupadoDoEnvio = signal(false);
  readonly conta = signal<Record<string, string | undefined>>({ cpf: CPF_DA_CONTA });
  readonly leituraDeMunicipio = vi.fn();
  agora = new Date('2026-12-11T13:30:00Z');
  fixture!: ComponentFixture<InscricaoDoCandidatoPage>;

  static preparar(): CenarioDaInscricao {
    ligarRelogioControlado();
    const cenario = new CenarioDaInscricao();
    TestBed.configureTestingModule({
      imports: [InscricaoDoCandidatoPage],
      providers: cenario.provedores(),
    });
    return cenario;
  }

  encerrar(): void {
    vi.useRealTimers();
    vi.restoreAllMocks();
    TestBed.inject(HttpTestingController).verify();
  }

  async abrir(): Promise<HTMLElement> {
    this.criarPagina();
    await this.atenderOFormulario();
    return this.fixture.nativeElement as HTMLElement;
  }

  abrirSemAtender(): LeituraDaInscricao {
    this.criarPagina();
    this.fixture.detectChanges();
    return this.fixture.debugElement.injector.get(LeituraDaInscricao);
  }

  /** Responde ao GET do formulário que a leitura pede depois de iniciar a inscrição. */
  async atenderOFormulario(): Promise<void> {
    const http = TestBed.inject(HttpTestingController);
    this.fixture.detectChanges();
    await Promise.resolve();
    this.fixture.detectChanges();
    for (const pedido of http.match((r) => r.url.endsWith('/inscricao/formularios'))) {
      pedido.flush(this.servico.formularios);
    }
    await passarOTempo(0);
    this.fixture.detectChanges();
  }

  async clicar(elemento: HTMLElement): Promise<void> {
    elemento.click();
    await this.atenderOFormulario();
  }

  async irAoPasso(tela: HTMLElement, nome: string): Promise<void> {
    await this.clicar(passos(tela).find((b) => b.textContent?.includes(nome)) as HTMLElement);
  }

  async irAoUltimoPasso(tela: HTMLElement): Promise<void> {
    const formularios = tela.querySelectorAll<HTMLButtonElement>(
      'nav[aria-label="Formulários da inscrição"] button',
    );
    const ultimoFormulario = formularios.item(formularios.length - 1);
    if (ultimoFormulario) await this.clicar(ultimoFormulario);
    const botoes = passos(tela).filter((passo) => !passo.closest('[hidden]'));
    const ultimo = botoes.at(-1);
    if (!ultimo) throw new Error('Último passo não encontrado');
    await this.clicar(ultimo);
  }

  private criarPagina(): void {
    this.fixture = TestBed.createComponent(InscricaoDoCandidatoPage);
    this.fixture.componentRef.setInput('processoId', PROCESSO);
  }

  private provedores(): (Provider | EnvironmentProviders)[] {
    return [
      ...this.provedoresDaApi(),
      this.provedorDoEnvioDeDocumentos(),
      this.provedorDaConta(),
      ...this.provedoresDoEndereco(),
      this.provedorDoRelogio(),
    ];
  }

  private provedoresDaApi(): (Provider | EnvironmentProviders)[] {
    return [
      // O envio confirmado navega ao comprovante; a rota vazia recebe a navegação sem trocar a tela.
      provideRouter([{ path: '**', children: [] }]),
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: 'http://api.teste' },
      { provide: InscricaoDoCandidatoService, useValue: this.servico },
      provedorDaLista(() => this.servico.inscricao),
    ];
  }
  private provedorDoEnvioDeDocumentos(): Provider {
    const paraOProcesso = () => ({
      arquivos: signal<readonly ArquivoEnviado[]>([]),
      nomesEscolhidos: signal<ReadonlyMap<string, string>>(new Map()),
      mudancas: this.mudancasDoEnvio,
      ocupado: this.ocupadoDoEnvio,
      enviar: vi.fn(),
      remover: this.removerDoEnvio,
      descartarAlteracoes: this.descartarDoEnvio,
      esquecerOQueFoiEnviado: vi.fn(),
    });
    return { provide: EnvioDeDocumentosDaInscricao, useValue: { paraOProcesso } };
  }
  private provedorDaConta(): Provider {
    return { provide: UserContextService, useValue: { user: this.conta } };
  }

  private provedoresDoEndereco(): Provider[] {
    return [
      { provide: BUSCA_DE_CEP, useValue: () => of({ ok: false }) },
      { provide: BUSCA_DE_MUNICIPIOS, useValue: () => of({ ok: true, data: [] }) },
      { provide: LEITURA_DE_MUNICIPIO_POR_CODIGO, useValue: this.leituraDeMunicipio },
    ];
  }
  private provedorDoRelogio(): Provider {
    return { provide: RELOGIO, useValue: () => this.agora };
  }
}

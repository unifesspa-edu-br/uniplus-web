import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import type { EnvironmentProviders, Provider, Type } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  SentidoDoMotivoCodigo,
  type ArquivoDoDocumentoDto,
  type CadastroAbertoDto,
  type ItemDoCadastroDto,
  type MotivoOferecidoABancaDto,
  SituacaoDoCadastroCodigo,
  SituacaoDaEntregaCodigo,
  TipoMotivoDeDecisaoCodigo,
  FormatoPermitidoCodigo,
} from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';

import { CadastroAbertoComponent } from './cadastro-aberto.component';

export const URL_DO_CADASTRO =
  '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b/avaliacoes/a1';
export const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };

export function motivo(id: string, sentido: SentidoDoMotivoCodigo): MotivoOferecidoABancaDto {
  return {
    motivoDeDecisaoId: id,
    tipo: { codigo: TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL, rotulo: 'Análise documental' },
    codigo: id.toUpperCase(),
    descricao: `Motivo ${id}`,
    sentido: { codigo: sentido, rotulo: sentido },
  };
}

export const ARQUIVO: ArquivoDoDocumentoDto = {
  arquivoId: 'q1',
  rotulo: 'Arquivo 1',
  formato: { codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' },
  tamanhoBytes: 482_113,
};

const ITEM: ItemDoCadastroDto = {
  itemId: 'i1',
  exigencia: { id: 'x1', nome: 'Comprovante de renda' },
  formularioCodigo: 'F',
  formatosAceitos: [],
  obrigatoria: true,
  dispensada: false,
  indefinida: false,
  soParaConferir: false,
  situacao: { codigo: SituacaoDaEntregaCodigo.ENTREGUE, rotulo: 'Entregue' },
  arquivos: [ARQUIVO],
};

export function item(parcial: Partial<ItemDoCadastroDto> = {}): ItemDoCadastroDto {
  return { ...ITEM, ...parcial };
}

export const RENDA = item();
export const IDENTIDADE = item({
  itemId: 'i2',
  exigencia: { id: 'x2', nome: 'Documento de identidade' },
  pessoa: { grupoCodigo: 'MEMBROS', ocorrenciaId: 'membro-2', rotulo: 'Integrante 1' },
  arquivos: [],
});

const CADASTRO: CadastroAbertoDto = {
  avaliacaoId: 'a1',
  numeroInscricao: '2027000001',
  nome: 'Pessoa Candidata 1',
  modalidade: { codigo: 'AC', nome: 'Ampla concorrência' },
  chamada: { id: 'c1', numero: 1 },
  situacao: SituacaoDoCadastroCodigo.EM_ANALISE,
  atribuidaAMim: true,
  enviadoEm: '2027-02-03T14:20:00Z',
  itens: [RENDA, IDENTIDADE],
  dadosDeclarados: [],
  dadosCalculados: [],
  impedimentosDoParecer: [],
  motivosDeDecisao: [
    motivo('favoravel', SentidoDoMotivoCodigo.FAVORAVEL),
    motivo('ilegivel', SentidoDoMotivoCodigo.DESFAVORAVEL),
  ],
  itensDeConferencia: [],
};

export function cadastroAberto(parcial: Partial<CadastroAbertoDto> = {}): CadastroAbertoDto {
  return { ...CADASTRO, ...parcial };
}

function provedoresDaTela(proprios: readonly Provider[]): (Provider | EnvironmentProviders)[] {
  return [
    provideRouter([]),
    provideHttpClient(withInterceptors([apiResultInterceptor])),
    provideHttpClientTesting(),
    { provide: SELECAO_BASE_PATH, useValue: '' },
    ...proprios,
  ];
}

/** O que os testes fazem com um cadastro em tela, qualquer que seja o componente que o monta. */
export class TelaDoCadastro<T> {
  readonly fixture: ComponentFixture<T>;
  readonly http: HttpTestingController;

  constructor(
    componente: Type<T>,
    private readonly padrao: () => CadastroAbertoDto,
    provedores: readonly Provider[] = [],
  ) {
    TestBed.configureTestingModule({ providers: provedoresDaTela(provedores) });
    this.http = TestBed.inject(HttpTestingController);
    this.fixture = TestBed.createComponent(componente);
    document.body.appendChild(this.elemento);
  }

  get elemento(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  async assentar(): Promise<void> {
    for (let volta = 0; volta < 2; volta += 1) {
      await esperarUmTurno();
      TestBed.tick();
      this.fixture.detectChanges();
    }
  }

  pedidoDoCadastro(): TestRequest {
    return this.http.expectOne(URL_DO_CADASTRO);
  }

  async responder(cadastro: CadastroAbertoDto, etag = '"1"'): Promise<void> {
    this.pedidoDoCadastro().flush(cadastro, { headers: { ETag: etag } });
    await this.assentar();
  }

  async abrir(cadastro: CadastroAbertoDto = this.padrao()): Promise<this> {
    await this.assentar();
    await this.responder(cadastro);
    return this;
  }

  texto(): string {
    return this.elemento.textContent?.replace(/\s+/g, ' ') ?? '';
  }

  todos<E extends Element = HTMLElement>(seletor: string): E[] {
    return Array.from(this.elemento.querySelectorAll<E>(seletor));
  }

  um<E extends Element = HTMLElement>(seletor: string): E {
    const achado = this.elemento.querySelector<E>(seletor);
    if (!achado) throw new Error(`Nada corresponde a ${seletor}`);
    return achado;
  }

  titulos(seletor: string): string[] {
    return this.todos(seletor).map((titulo) => titulo.textContent?.trim() ?? '');
  }

  botao(nome: string): HTMLButtonElement {
    const achado = this.todos<HTMLButtonElement>('button').find(
      (botao) => (botao.getAttribute('aria-label') ?? botao.textContent?.trim()) === nome,
    );
    if (!achado) throw new Error(`Sem o botão ${nome}`);
    return achado;
  }

  async clicar(nome: string): Promise<void> {
    this.botao(nome).click();
    await this.assentar();
  }

  /** Os textos que descrevem o controle, na ordem em que o leitor de tela os lê. */
  motivoDo(controle: HTMLElement): string {
    const ids = controle.getAttribute('aria-describedby')?.split(' ') ?? [];
    const textos = ids.map((id) => document.getElementById(id)?.textContent ?? '');
    return textos.join(' ').replace(/\s+/g, ' ').trim();
  }

  /** O cartão do documento cujo título é o informado. */
  documento(titulo: string): HTMLElement {
    const cartao = this.todos('article, sel-decisao-registrada').find(
      (artigo) => artigo.querySelector('h4, h5')?.textContent?.trim() === titulo,
    );
    if (!cartao) throw new Error(`Sem o documento ${titulo}`);
    return cartao;
  }

  async escrever(campo: HTMLInputElement | HTMLTextAreaElement, texto: string): Promise<void> {
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    await this.assentar();
  }

  async escolher(campo: HTMLSelectElement, valor: string): Promise<void> {
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    await this.assentar();
  }

  /** Lê um corpo que o tipo do contrato não admite, como o de uma resposta incompleta. */
  async abrirComCorpo(corpo: object): Promise<void> {
    await this.assentar();
    this.pedidoDoCadastro().flush(corpo, { headers: { ETag: '"1"' } });
    await this.assentar();
  }

  /** Recusa com o problema que a API devolve. */
  async recusar(pedido: TestRequest, status: number, corpo: object): Promise<void> {
    pedido.flush(
      { status, title: 'Recusa', code: 'uniplus.teste.recusa', ...corpo },
      { status, statusText: 'Recusa', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await this.assentar();
  }

  desmontar(): void {
    try {
      this.http.verify();
    } finally {
      this.fixture.destroy();
      document.body.replaceChildren();
    }
  }
}

/** A leitura do cadastro, sem área de ação. */
export class CadastroNaTela extends TelaDoCadastro<CadastroAbertoComponent> {
  constructor() {
    super(CadastroAbertoComponent, cadastroAberto);
    this.fixture.componentRef.setInput('local', LOCAL);
    this.fixture.componentRef.setInput('avaliacaoId', 'a1');
  }
}

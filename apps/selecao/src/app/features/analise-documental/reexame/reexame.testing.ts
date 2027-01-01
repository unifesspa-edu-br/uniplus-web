import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import type { EnvironmentProviders, Provider } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, type ParamMap } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  FormatoPermitidoCodigo,
  SELECAO_BASE_PATH,
  SituacaoDaEntregaCodigo,
  SituacaoDoArquivoNoReexameCodigo,
  SituacaoDoDocumentoNoReexameCodigo,
  SituacaoDoReexameCodigo,
  type ArquivoReenviadoDto,
  type ItemDoReexameDto,
  type ReexameAbertoDto,
  type ReexameConcluidoDto,
} from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';
import { of, type Observable } from 'rxjs';

import { cadastroAberto } from '../cadastro/cadastro.testing';
import { ReexameDoRecursoPage } from './reexame-do-recurso.page';

export const VERIFICADO = {
  codigo: SituacaoDoArquivoNoReexameCodigo.VERIFICADO,
  rotulo: 'Verificado',
};
export const EM_VERIFICACAO = {
  codigo: SituacaoDoArquivoNoReexameCodigo.EM_VERIFICACAO,
  rotulo: 'Em verificação',
};
export const RECUSADO = {
  codigo: SituacaoDoArquivoNoReexameCodigo.RECUSADO,
  rotulo: 'Recusado na verificação',
};
export const NAO_RECEBIDO = {
  codigo: SituacaoDoArquivoNoReexameCodigo.NAO_RECEBIDO,
  rotulo: 'Não recebido',
};

export const PENDENTE = { codigo: SituacaoDoReexameCodigo.PENDENTE, rotulo: 'Pendente' };
export const AGUARDANDO_VERIFICACAO = {
  codigo: SituacaoDoReexameCodigo.AGUARDANDO_VERIFICACAO,
  rotulo: 'Aguardando verificação',
};
export const CONCLUIDO = { codigo: SituacaoDoReexameCodigo.CONCLUIDO, rotulo: 'Concluído' };

export const DOCUMENTO_PENDENTE = {
  codigo: SituacaoDoDocumentoNoReexameCodigo.PENDENTE,
  rotulo: 'Pendente',
};
export const DOCUMENTO_AGUARDANDO_VERIFICACAO = {
  codigo: SituacaoDoDocumentoNoReexameCodigo.AGUARDANDO_VERIFICACAO,
  rotulo: 'Aguardando verificação',
};
export const DOCUMENTO_CONCLUIDO = {
  codigo: SituacaoDoDocumentoNoReexameCodigo.CONCLUIDO,
  rotulo: 'Concluído',
};
export const DOCUMENTO_NAO_REEXAMINADO = {
  codigo: SituacaoDoDocumentoNoReexameCodigo.NAO_REEXAMINADO,
  rotulo: 'Não reexaminado',
};

export const ARQUIVO_REENVIADO: ArquivoReenviadoDto = {
  arquivoId: 'q1',
  rotulo: 'Arquivo 1',
  formato: { codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' },
  tamanhoBytes: 482_113,
  situacao: VERIFICADO,
};

export function arquivoReenviado(parcial: Partial<ArquivoReenviadoDto> = {}): ArquivoReenviadoDto {
  return { ...ARQUIVO_REENVIADO, ...parcial };
}

const RECUSA_ANTERIOR = {
  motivo: { motivoDeDecisaoId: 'ilegivel', codigo: 'ILEGIVEL', descricao: 'Motivo ilegivel' },
  texto: 'A primeira folha não se lê.',
  itensDoEdital: ['9.14'],
};

export function reenviado(parcial: Partial<ItemDoReexameDto> = {}): ItemDoReexameDto {
  return {
    itemId: 'i1',
    exigencia: { id: 'x1', nome: 'Comprovante de renda' },
    formularioCodigo: 'F',
    situacao: { codigo: SituacaoDaEntregaCodigo.ENTREGUE, rotulo: 'Entregue' },
    situacaoDoReexame: DOCUMENTO_PENDENTE,
    arquivos: [ARQUIVO_REENVIADO],
    recusa: RECUSA_ANTERIOR,
    ...parcial,
  };
}

export function reexameAberto(parcial: Partial<ReexameAbertoDto> = {}): ReexameAbertoDto {
  const { numeroInscricao, motivosDeDecisao } = cadastroAberto();
  return {
    recursoId: 'r1',
    numeroInscricao,
    nome: 'Leandro Teste',
    situacao: PENDENTE,
    itens: [reenviado()],
    motivos: motivosDeDecisao,
    impedimentos: [],
    ...parcial,
  };
}

export function urlDoReexame(recursoId = 'r1'): string {
  return `/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b/reexames-de-recurso/${recursoId}`;
}

export const URL_DO_REEXAME = urlDoReexame();
export const CORPO_CONCLUIDO: ReexameConcluidoDto = {
  recursoId: 'r1',
  concluidoEm: '2027-01-12T15:00:00Z',
  aguardandoVerificacao: 0,
};

export function rotaDoReexame(recursoId = 'r1'): ParamMap {
  return convertToParamMap({
    id: 'p',
    faseId: 'f',
    etapaId: 'e',
    bancaId: 'b',
    recursoId,
  });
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

/** A página do reexame do endereço `…/reexames/r1`. */
export class ReexameNaTela {
  readonly fixture: ComponentFixture<ReexameDoRecursoPage>;
  readonly http: HttpTestingController;

  constructor(paramMap: Observable<ParamMap> = of(rotaDoReexame())) {
    TestBed.configureTestingModule({
      providers: provedoresDaTela([{ provide: ActivatedRoute, useValue: { paramMap } }]),
    });
    this.http = TestBed.inject(HttpTestingController);
    this.fixture = TestBed.createComponent(ReexameDoRecursoPage);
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

  pedidoDoReexame(url = URL_DO_REEXAME) {
    return this.http.expectOne(url);
  }

  pedidoDaConclusao(recursoId = 'r1') {
    return this.http.expectOne(`${urlDoReexame(recursoId)}/conclusao`);
  }

  async abrirReexame(reexame: ReexameAbertoDto = reexameAberto()): Promise<this> {
    await this.assentar();
    this.pedidoDoReexame().flush(reexame);
    await this.assentar();
    return this;
  }

  async abrirComCorpo(corpo: object): Promise<this> {
    await this.assentar();
    this.pedidoDoReexame().flush(corpo);
    await this.assentar();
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

  documento(titulo: string): HTMLElement {
    const cartao = this.todos('article, sel-decisao-registrada').find(
      (artigo) => artigo.querySelector('h4, h5')?.textContent?.trim() === titulo,
    );
    if (!cartao) throw new Error(`Sem o documento ${titulo}`);
    return cartao;
  }

  motivoDo(controle: HTMLElement): string {
    const ids = controle.getAttribute('aria-describedby')?.split(' ') ?? [];
    const textos = ids.map((id) => document.getElementById(id)?.textContent ?? '');
    return textos.join(' ').replace(/\s+/g, ' ').trim();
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

  async decidir(titulo: string, opcao: 'Aceito' | 'Não aceito'): Promise<void> {
    const cartao = this.documento(titulo);
    const rotulo = Array.from(cartao.querySelectorAll('label.radio')).find(
      (label) => label.textContent?.trim() === opcao,
    );
    const radio = rotulo?.querySelector<HTMLInputElement>('input[type="radio"]');
    if (!radio) throw new Error(`Sem a opção ${opcao} em ${titulo}`);
    radio.click();
    await this.assentar();
  }

  async aceitar(titulo: string): Promise<void> {
    await this.decidir(titulo, 'Aceito');
  }

  async naoAceitar(titulo: string, texto = 'Documento ilegível.', motivoId = 'ilegivel') {
    await this.decidir(titulo, 'Não aceito');
    const cartao = this.documento(titulo);
    const select = cartao.querySelector<HTMLSelectElement>('ui-select select');
    if (!select) throw new Error(`Sem o motivo de ${titulo}`);
    await this.escolher(select, motivoId);
    const area = cartao.querySelector<HTMLTextAreaElement>('ui-textarea textarea');
    if (!area) throw new Error(`Sem o texto de ${titulo}`);
    await this.escrever(area, texto);
  }

  async preencherData(titulo: string, valor: string): Promise<void> {
    const campo = this.documento(titulo).querySelector<HTMLInputElement>('input[type="date"]');
    if (!campo) throw new Error(`Sem a data de ${titulo}`);
    await this.escrever(campo, valor);
  }

  async responderConclusao(
    pedido: TestRequest,
    corpo: ReexameConcluidoDto = CORPO_CONCLUIDO,
  ): Promise<void> {
    pedido.flush(corpo, { status: 201, statusText: 'Created' });
    await this.assentar();
  }

  async relerCom(reexame: ReexameAbertoDto, url = URL_DO_REEXAME): Promise<void> {
    this.pedidoDoReexame(url).flush(reexame);
    await this.assentar();
  }

  async perderResposta(pedido: TestRequest): Promise<void> {
    pedido.error(new ProgressEvent('error'));
    await this.assentar();
  }

  async recusar(pedido: TestRequest, status: number, corpo: object): Promise<void> {
    pedido.flush(
      { status, title: 'Recusa', code: 'uniplus.internal.unexpected', ...corpo },
      { status, statusText: 'Recusa', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await this.assentar();
  }

  desmontar(): void {
    try {
      this.http.verify({ ignoreCancelled: true });
    } finally {
      this.fixture.destroy();
      document.body.replaceChildren();
    }
  }
}

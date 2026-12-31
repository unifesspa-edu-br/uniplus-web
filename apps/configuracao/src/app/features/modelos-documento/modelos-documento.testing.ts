import { HttpHeaders } from '@angular/common/http';
import {
  apiFailure,
  apiOk,
  CLIENT_PROBLEM_CODES,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { computed, signal, type Type } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { ModelosDocumentoStore } from './modelos-documento.store';
import { TiposParaModelosService } from './tipos-para-modelos.service';
import {
  acompanharLeitura,
  FileUploadComponent,
  validarArquivo,
} from '@uniplus/shared-ui/components';
import { vi } from 'vitest';
import { REGRAS_DO_ARQUIVO_DO_MODELO } from './regras-do-modelo-de-documento';
import { EnvioPendente } from '../../shared/escrita/envio-pendente';
import {
  FormatoDoArquivoDoModeloCodigo,
  SituacaoDoArquivoDoModeloCodigo,
  SituacaoDoModeloDeDocumentoCodigo,
  type ModeloDeDocumentoDto,
} from '@uniplus/shared-data/configuracao';

export const MODELO: ModeloDeDocumentoDto = {
  id: 'modelo-1',
  nome: 'Modelo',
  descricao: null,
  tipoDeDocumento: { id: 'tipo-1', codigo: 'T', nome: 'Tipo' },
  situacao: { codigo: SituacaoDoModeloDeDocumentoCodigo.INATIVO, rotulo: 'Inativo' },
  arquivos: [],
  atualizadoEm: '2026-01-01T00:00:00Z',
};

export const ARQUIVO = {
  id: 'arquivo-1',
  formato: { codigo: FormatoDoArquivoDoModeloCodigo.PDF, rotulo: 'PDF' },
  situacao: { codigo: SituacaoDoArquivoDoModeloCodigo.CONFIRMADO, rotulo: 'Confirmado' },
  nomeArquivo: 'modelo.pdf',
  motivoDaRecusa: null,
  mensagem: null,
  tamanhoBytes: 4,
  confirmadoEm: '2026-01-01T00:00:00Z',
};

export const MODELO_COM_ARQUIVO = { ...MODELO, arquivos: [ARQUIVO] };
export const DOCX = {
  ...ARQUIVO,
  id: 'docx',
  formato: { codigo: FormatoDoArquivoDoModeloCodigo.DOCX, rotulo: 'DOCX' },
};

export function criarStoreFalsa() {
  return { ...storeDeDetalhe(), ...storeDeCadastro(), ...storeDeLista() };
}

function storeDeDetalhe() {
  return {
    tituloDoErro: signal<string | null>(null),
    modeloAberto: signal<ModeloDeDocumentoDto | null>(MODELO_COM_ARQUIVO),
    acessoNegado: signal(false),
    erro: signal(null),
    envioDaAtualizacao: new EnvioPendente(),
    limparErro: vi.fn(),
    abrir: vi.fn(),
    atualizar: vi.fn(),
    modeloQueSeraInativado: vi.fn(),
    ...acoesDoDetalhe(),
  };
}

function acoesDoDetalhe() {
  return {
    ativar: vi.fn(),
    inativar: vi.fn(),
    retirarArquivo: vi.fn(),
    acrescentarArquivo: vi.fn(),
    abrirAcesso: vi.fn(),
  };
}

function storeDeCadastro() {
  return {
    envioDoCadastro: new EnvioPendente(),
    autorizado: vi.fn(),
    criar: vi.fn(),
    falhaLocal: signal<string | null>(null),
    idDoModeloCriado: signal<string | null>(null),
    falhasDeArquivos: signal<{ formato: string; mensagem: string }[]>([]),
  };
}

function storeDeLista() {
  return {
    modelos: signal([MODELO_COM_ARQUIVO]),
    filtros: signal<{ tipoDeDocumentoId?: string; situacao?: string; cursor?: string }>({}),
    proximoCursor: signal<string | null>('cursor-2'),
    anteriorCursor: signal<string | null>(null),
    carregando: signal(false),
    problemaDaLista: signal<ProblemDetails | null>(null),
    ...acoesDaLista(),
  };
}

function acoesDaLista() {
  return {
    filtrar: vi.fn(),
    limparFiltros: vi.fn(),
    proximaPagina: vi.fn(),
    paginaAnterior: vi.fn(),
    carregar: vi.fn(),
  };
}

export type Tela<T> = ComponentFixture<T>;

export function criarTipos(
  grupos: { label: string; options: { value: string; label: string }[] }[] = [],
) {
  return {
    grupos: signal(grupos),
    carregando: signal(false),
    erro: signal(false),
    carregar: vi.fn(),
  };
}

export function acompanharTipos(tipos: ReturnType<typeof criarTipos>) {
  return {
    ...tipos,
    indisponivel: computed(() => tipos.carregando() || tipos.erro()),
    leitura: leituraDosTipos(tipos),
  };
}

function leituraDosTipos(tipos: ReturnType<typeof criarTipos>) {
  return acompanharLeitura({
    falha: computed(() => (tipos.erro() ? 'Tente novamente.' : null)),
    pendente: tipos.carregando,
    recarregar: () => {
      void tipos.carregar();
    },
    destino: () => null,
  });
}

export async function montar<T>(componente: Type<T>): Promise<ComponentFixture<T>> {
  const fixture = TestBed.createComponent(componente);
  fixture.detectChanges();
  await estabilizar(fixture);
  return fixture;
}

export async function estabilizar<T>(fixture: ComponentFixture<T>): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
  await fixture.whenStable();
  fixture.changeDetectorRef.markForCheck();
  fixture.detectChanges();
}

export function escolher<T>(fixture: Tela<T>, arquivo: File, rotulo: string): void {
  const upload = fixture.debugElement
    .queryAll(By.directive(FileUploadComponent))
    .map((item) => item.componentInstance as FileUploadComponent)
    .find((item) => item.fieldLabel() === rotulo);
  if (!upload || upload.disabled()) throw new Error(`Envio indisponível: ${rotulo}`);
  upload.onDrop([arquivo]);
  fixture.changeDetectorRef.markForCheck();
  fixture.detectChanges();
}

export function botao<T>(fixture: ComponentFixture<T>, texto: string): HTMLButtonElement {
  const botoes = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
  const encontrado = botoes.find((item) => item.textContent?.trim() === texto);
  if (!encontrado) throw new Error(`Botão ausente: ${texto}`);
  return encontrado;
}

export const DADOS_MODELO = { nome: 'Modelo', descricao: null, tipoDeDocumentoId: 'tipo-1' };
export const MODELO_ATIVO = {
  ...MODELO,
  situacao: { codigo: SituacaoDoModeloDeDocumentoCodigo.ATIVO, rotulo: 'Ativo' },
  arquivos: [ARQUIVO],
};

export function problemaModelo(dados: Partial<ProblemDetails> = {}): ProblemDetails {
  return { type: '', title: 'Recusa simulada', code: 'recusa', status: 422, traceId: '', ...dados };
}

export const ok = <T>(data: T, headers = new HttpHeaders()) => apiOk(data, 200, headers);

export function falhaDeRede() {
  return apiFailure(
    problemaModelo({ title: '', code: CLIENT_PROBLEM_CODES.NETWORK_ERROR, status: 0 }),
    0,
    new HttpHeaders(),
  );
}

export function digitar<T>(fixture: ComponentFixture<T>, seletor: string, valor: string): void {
  const campo = fixture.nativeElement.querySelector(seletor) as HTMLInputElement;
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
}

export function enviarFormulario<T>(fixture: ComponentFixture<T>): void {
  fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
  fixture.detectChanges();
}

export function motivoDaRecusa(arquivo: File): string {
  const resultado = validarArquivo(arquivo, REGRAS_DO_ARQUIVO_DO_MODELO);
  if (resultado.ok) throw new Error('Arquivo deveria ser recusado');
  return resultado.reason;
}

export function prepararPagina<T>(
  componente: Type<T>,
  store: object,
  tipos: ReturnType<typeof criarTipos>,
): void {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  TestBed.overrideComponent(componente, {
    set: {
      providers: [
        { provide: ModelosDocumentoStore, useValue: store },
        { provide: TiposParaModelosService, useFactory: () => acompanharTipos(tipos) },
      ],
    },
  });
}

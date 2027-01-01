import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  FormatoPermitidoCodigo,
  RecursosDaInscricaoApi,
  SituacaoDoArquivoDoCandidatoCodigo,
  type DocumentoDoRecursoDto,
} from '@uniplus/shared-data/selecao';
import { okResult } from '@uniplus/shared-testing';
import { BUSCA_DE_CEP, BUSCA_DE_MUNICIPIOS } from '@uniplus/shared-ui/components';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import {
  CONFIRMADO,
  DESTINO,
  respostaDoArmazenamento,
} from '../formulario/envio-de-documentos-da-inscricao.testing';
import { EnvioDoRecurso } from './envio-do-recurso';
import { FormularioDoRecursoComponent } from './formulario-do-recurso.component';
import { LeituraDoRecurso } from './leitura-do-recurso';
import { CLASSIFICACAO } from './recurso.testing';

const documento: DocumentoDoRecursoDto = {
  arquivoId: 'arquivo-1',
  exigenciaId: 'e1',
  nome: 'Comprovante',
  rotulo: 'Arquivo 3',
  tipoDeMidia: 'application/pdf',
  tamanhoBytes: 7,
  confirmadoEm: '2026-12-20T12:00:00Z',
  situacao: { codigo: SituacaoDoArquivoDoCandidatoCodigo.EM_VERIFICACAO, rotulo: 'Em verificação' },
  mensagem: null,
  naVersaoAtual: true,
  retirado: false,
  podeAbrir: true,
  podeRetirar: true,
};

async function prepararTela() {
  const documentos = signal({
    formulario: FORMULARIO_DE_INSCRICAO_MOCK,
    documentosAceitos: [
      {
        exigenciaId: 'e1',
        nome: 'Comprovante',
        obrigatorio: false,
        formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
        tamanhoMaximoBytes: 1000,
      },
    ],
    documentosNaoAceitos: [],
    documentos: [] as DocumentoDoRecursoDto[],
  });
  const leitura = {
    partida: signal({
      formulario: FORMULARIO_DE_INSCRICAO_MOCK,
      inicial: { respostas: {}, grupos: {} },
      municipiosGravados: {},
      termosAceitos: [],
      decisoesMarcadas: [],
    }),
    decisoesJaContestadas: signal([]),
    decisoesMarcaveis: signal([CLASSIFICACAO]),
    contestadasNoGravado: signal([]),
    modo: signal('alterar'),
    documentos,
    identificacao: signal({ processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' }),
    versaoGravada: signal({ numero: 2, enviadaEm: '2026-12-20T15:30:00Z' }),
  };
  const conflito = signal(true);
  const consultar = vi.fn();
  let documentosLidos: DocumentoDoRecursoDto[] = [];
  const envio = {
    recibo: signal(null),
    recusas: signal(null),
    enviando: signal(false),
    relendo: signal(false),
    edicaoBloqueada: signal(false),
    conflito,
    falhaDaLeitura: signal(false),
    carregarUltimaVersao: vi.fn(async () => {
      documentos.update((atual) => ({ ...atual, documentos: documentosLidos }));
      conflito.set(false);
      return true;
    }),
  };
  await TestBed.configureTestingModule({
    imports: [FormularioDoRecursoComponent],
    providers: [
      provideRouter([]),
      { provide: LeituraDoRecurso, useValue: leitura },
      { provide: EnvioDoRecurso, useValue: envio },
      {
        provide: RecursosDaInscricaoApi,
        useValue: {
          iniciarEnvioDeDocumento: () => of(okResult(DESTINO)),
          confirmarEnvioDeDocumento: () => of(okResult(CONFIRMADO)),
          obterFormulario: consultar,
        },
      },
      { provide: SignedUploadClient, useValue: { enviar: () => respostaDoArmazenamento() } },
      { provide: BUSCA_DE_CEP, useValue: vi.fn() },
      { provide: BUSCA_DE_MUNICIPIOS, useValue: vi.fn() },
    ],
  }).compileComponents();
  const tela = TestBed.createComponent(FormularioDoRecursoComponent);
  tela.detectChanges();
  return {
    tela,
    conflito,
    consultar,
    definirDocumentos: (lista: DocumentoDoRecursoDto[]) => {
      documentosLidos = lista;
    },
  };
}

async function carregar(tela: Awaited<ReturnType<typeof prepararTela>>['tela']) {
  const elemento = tela.nativeElement as HTMLElement;
  const botao = [...elemento.querySelectorAll('button')].find((b) =>
    b.textContent?.includes('Carregar a última versão'),
  );
  expect(botao).toBeTruthy();
  botao?.click();
  await tela.whenStable();
  tela.detectChanges();
}

it('mostra arquivo acrescentado em outra aba e conserva texto e decisão marcada', async () => {
  const { tela, definirDocumentos } = await prepararTela();
  const elemento = tela.nativeElement as HTMLElement;
  const texto = elemento.querySelector<HTMLInputElement>(
    'input:not([type="file"]):not([type="checkbox"])',
  );
  const decisao = elemento.querySelector<HTMLInputElement>('ptl-decisoes-do-recurso input');
  if (!texto || !decisao) throw new Error('Campos do recurso não apareceram.');
  texto.value = 'Texto preservado';
  texto.dispatchEvent(new Event('input'));
  decisao.click();
  tela.detectChanges();
  definirDocumentos([documento]);
  await carregar(tela);
  expect(elemento.textContent).toContain('Arquivo 3');
  expect(elemento.querySelector('[aria-live="polite"]')?.textContent).toContain(
    'A lista de documentos foi alterada.',
  );
  expect(texto.value).toBe('Texto preservado');
  expect(decisao.checked).toBe(true);
});

it('conserva texto, decisão e foco quando a consulta da verificação falha e depois responde', async () => {
  const { tela, consultar, definirDocumentos } = await prepararTela();
  definirDocumentos([documento]);
  await carregar(tela);
  const elemento = tela.nativeElement as HTMLElement;
  document.body.appendChild(elemento);
  const texto = elemento.querySelector<HTMLInputElement>(
    'input:not([type="file"]):not([type="checkbox"])',
  );
  const decisao = elemento.querySelector<HTMLInputElement>('ptl-decisoes-do-recurso input');
  if (!texto || !decisao) throw new Error('Campos do recurso não apareceram.');
  texto.value = 'Texto preservado';
  texto.dispatchEvent(new Event('input'));
  decisao.click();
  texto.focus();
  consultar.mockReturnValueOnce(throwError(() => new Error('Sem resposta')));
  consultar.mockReturnValue(
    of(
      okResult({
        documentos: [
          {
            ...documento,
            situacao: {
              codigo: SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO,
              rotulo: 'Verificado',
            },
            mensagem: null,
          },
        ],
        documentosNaoAceitos: [],
      }),
    ),
  );
  await new Promise((resolve) => setTimeout(resolve, 3300));
  tela.detectChanges();
  expect(consultar).toHaveBeenCalledTimes(2);
  expect(texto.value).toBe('Texto preservado');
  expect(decisao.checked).toBe(true);
  expect(document.activeElement).toBe(texto);
  expect(elemento.querySelectorAll('[data-remover="arquivo-1"]')).toHaveLength(1);
  expect(elemento.querySelector('[role="status"][aria-live="polite"]')?.textContent).toContain(
    'Verificado',
  );
  tela.destroy();
  elemento.remove();
});

it('mantém só para leitor de tela o aviso do resultado da verificação', async () => {
  const { tela, consultar, definirDocumentos } = await prepararTela();
  consultar.mockReturnValue(
    of(
      okResult({
        documentos: [
          {
            ...documento,
            situacao: {
              codigo: SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO,
              rotulo: 'Verificado',
            },
          },
        ],
        documentosNaoAceitos: [],
      }),
    ),
  );
  definirDocumentos([documento]);
  await carregar(tela);
  await new Promise((resolve) => setTimeout(resolve, 1100));
  tela.detectChanges();
  const aviso = (tela.nativeElement as HTMLElement).querySelector(
    '[role="status"][aria-live="polite"]',
  );
  expect(aviso?.textContent).toContain('Verificado');
  expect(aviso?.classList.contains('sr-only')).toBe(true);
  tela.destroy();
});

it('limpa o aviso de retirada ao carregar a última versão', async () => {
  const { tela, conflito, consultar, definirDocumentos } = await prepararTela();
  const elemento = tela.nativeElement as HTMLElement;
  const status = () => elemento.querySelector<HTMLElement>('[role="status"][aria-live="polite"]');
  definirDocumentos([documento]);
  await carregar(tela);
  consultar.mockReturnValue(of(okResult({ documentos: [], documentosNaoAceitos: [] })));
  await new Promise((resolve) => setTimeout(resolve, 1100));
  tela.detectChanges();
  expect(status()?.textContent).toContain('Arquivo 3: removido em outra aba ou aparelho.');
  expect(status()?.classList.contains('alert')).toBe(true);
  conflito.set(true);
  tela.detectChanges();
  definirDocumentos([]);
  await carregar(tela);
  expect(status()?.textContent?.trim()).toBe('');
  expect(status()?.classList.contains('sr-only')).toBe(true);
  expect(status()?.classList.contains('alert')).toBe(false);
  tela.destroy();
});

it('não duplica arquivo confirmado nesta aba e o retira quando outra aba o remove', async () => {
  const { tela, conflito, definirDocumentos } = await prepararTela();
  const elemento = tela.nativeElement as HTMLElement;
  const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
  if (!campo) throw new Error('Campo de arquivo não apareceu.');
  Object.defineProperty(campo, 'files', {
    value: [new File(['arquivo'], 'arquivo.pdf', { type: 'application/pdf' })],
  });
  campo.dispatchEvent(new Event('change'));
  await tela.whenStable();
  tela.detectChanges();
  expect(elemento.textContent).toContain('Arquivo 3');
  definirDocumentos([documento]);
  await carregar(tela);
  expect(elemento.querySelectorAll('[data-remover="arquivo-1"]')).toHaveLength(1);
  expect(elemento.querySelector('[aria-live="polite"]')?.textContent).not.toContain(
    'A lista de documentos foi alterada.',
  );
  conflito.set(true);
  tela.detectChanges();
  definirDocumentos([{ ...documento, retirado: true }]);
  await carregar(tela);
  expect(elemento.textContent).not.toContain('Arquivo 3');
  expect(elemento.querySelector('[aria-live="polite"]')?.textContent).toContain(
    'A lista de documentos foi alterada.',
  );
});

it('não conta duas vezes o arquivo relido antes da confirmação local', async () => {
  const { tela, conflito, definirDocumentos } = await prepararTela();
  const elemento = tela.nativeElement as HTMLElement;
  definirDocumentos([documento]);
  await carregar(tela);
  expect(elemento.querySelector('[aria-live="polite"]')?.textContent).toContain(
    'A lista de documentos foi alterada.',
  );
  const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
  if (!campo) throw new Error('Campo de arquivo não apareceu.');
  Object.defineProperty(campo, 'files', {
    value: [new File(['arquivo'], 'arquivo.pdf', { type: 'application/pdf' })],
  });
  campo.dispatchEvent(new Event('change'));
  await tela.whenStable();
  tela.detectChanges();
  expect(elemento.querySelectorAll('[data-remover="arquivo-1"]')).toHaveLength(1);
  conflito.set(true);
  tela.detectChanges();
  await carregar(tela);
  expect(elemento.querySelector('[aria-live="polite"]')?.textContent).not.toContain(
    'A lista de documentos foi alterada.',
  );
});

it('retira o anexo ausente na última versão e deixa de contar anexo não enviado', async () => {
  const { tela, conflito, definirDocumentos } = await prepararTela();
  const elemento = tela.nativeElement as HTMLElement;
  const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
  if (!campo) throw new Error('Campo de arquivo não apareceu.');
  Object.defineProperty(campo, 'files', {
    value: [new File(['arquivo'], 'arquivo.pdf', { type: 'application/pdf' })],
  });
  campo.dispatchEvent(new Event('change'));
  await tela.whenStable();
  tela.detectChanges();
  expect(tela.componentInstance.temAnexosNaoEnviados()).toBe(true);
  conflito.set(true);
  tela.detectChanges();
  definirDocumentos([]);
  await carregar(tela);
  expect(elemento.textContent).not.toContain('Arquivo 3');
  expect(tela.componentInstance.temAnexosNaoEnviados()).toBe(false);
});

it('leva o foco ao aviso da versão mais nova quando o botão sai da tela', async () => {
  const { tela } = await prepararTela();
  const elemento = tela.nativeElement as HTMLElement;
  document.body.appendChild(elemento);
  try {
    await carregar(tela);
    const grupo = elemento.querySelector<HTMLElement>(
      '[role="group"][aria-label="Versão mais nova enviada"]',
    );
    expect(grupo).not.toBeNull();
    expect(grupo?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(grupo);
  } finally {
    tela.destroy();
    elemento.remove();
  }
});

it('não tira o foco de outro campo ao carregar a última versão', async () => {
  const { tela } = await prepararTela();
  const elemento = tela.nativeElement as HTMLElement;
  document.body.appendChild(elemento);
  const texto = elemento.querySelector<HTMLInputElement>(
    'input:not([type="file"]):not([type="checkbox"])',
  );
  try {
    if (!texto) throw new Error('Campo do recurso não apareceu.');
    texto.focus();
    await carregar(tela);
    expect(document.activeElement).toBe(texto);
  } finally {
    tela.destroy();
    elemento.remove();
  }
});

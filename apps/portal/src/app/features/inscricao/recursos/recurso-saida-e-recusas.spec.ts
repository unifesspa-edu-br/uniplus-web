import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, of } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  FormatoPermitidoCodigo,
  RecursosDaInscricaoApi,
  SituacaoDoArquivoDoCandidatoCodigo,
  type DocumentoDoRecursoDto,
} from '@uniplus/shared-data/selecao';
import { mockProblemDetails, mockValidationError, okResult } from '@uniplus/shared-testing';
import {
  BUSCA_DE_CEP,
  BUSCA_DE_MUNICIPIOS,
  LEITURA_DE_MUNICIPIO_POR_CODIGO,
} from '@uniplus/shared-ui/components';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import {
  CONFIRMADO,
  DESTINO,
  falhaDaApi,
  respostaDoArmazenamento,
} from '../formulario/envio-de-documentos-da-inscricao.testing';
import { EnvioDoRecurso } from './envio-do-recurso';
import { RecursoPage } from './recurso.page';
import { CLASSIFICACAO } from './recurso.testing';

interface OpcoesDaTela {
  readonly recurso: { versaoAtual: number; ultimaVersaoEm: string } | null;
  readonly iniciarEnvioDeDocumento: () => unknown;
  readonly confirmarEnvioDeDocumento: () => unknown;
  readonly documentos: () => DocumentoDoRecursoDto[];
  readonly removerArquivo: () => unknown;
}

function abrir(
  recurso: { versaoAtual: number; ultimaVersaoEm: string } | null = null,
  iniciarEnvioDeDocumento: () => unknown = () => NEVER,
  confirmarEnvioDeDocumento: () => unknown = () => of(okResult(CONFIRMADO)),
  documentos: () => DocumentoDoRecursoDto[] = () => [],
) {
  return abrirTela({
    recurso,
    iniciarEnvioDeDocumento,
    confirmarEnvioDeDocumento,
    documentos,
    removerArquivo: () => of(okResult(undefined)),
  });
}

async function abrirTela(opcoes: OpcoesDaTela) {
  const { recurso, iniciarEnvioDeDocumento, confirmarEnvioDeDocumento, documentos } = opcoes;
  const { removerArquivo } = opcoes;
  const apresentar = vi.fn();
  const api = {
    listar: () =>
      of(
        okResult([
          {
            prazoDeRecursoId: 'prazo',
            podeApresentar: true,
            podeAlterar: false,
            recurso,
            impedimento: null,
            decisoesContestaveis: [CLASSIFICACAO],
            resultado: { tipoNome: 'Resultado' },
            prazo: { encerraEm: '2027-01-01T12:00:00Z' },
          },
        ]),
      ),
    obterFormulario: () =>
      of(
        okResult({
          formulario: FORMULARIO_DE_INSCRICAO_MOCK,
          documentosAceitos: [
            {
              exigenciaId: 'e1',
              nome: 'Comprovante',
              obrigatorio: true,
              formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
              tamanhoMaximoBytes: 1000,
            },
          ],
          documentos: documentos(),
          documentosNaoAceitos: [],
        }),
      ),
    apresentar,
    iniciarEnvioDeDocumento,
    confirmarEnvioDeDocumento,
    removerArquivo,
  };
  await TestBed.configureTestingModule({
    imports: [RecursoPage],
    providers: [
      provideRouter([]),
      { provide: RecursosDaInscricaoApi, useValue: api },
      { provide: SignedUploadClient, useValue: { enviar: () => respostaDoArmazenamento() } },
      { provide: BUSCA_DE_CEP, useValue: vi.fn() },
      { provide: BUSCA_DE_MUNICIPIOS, useValue: vi.fn() },
      { provide: LEITURA_DE_MUNICIPIO_POR_CODIGO, useValue: vi.fn() },
    ],
  }).compileComponents();
  const tela = TestBed.createComponent(RecursoPage);
  tela.componentRef.setInput('processoId', 'processo');
  tela.componentRef.setInput('prazoId', 'prazo');
  tela.detectChanges();
  return {
    tela,
    elemento: tela.nativeElement as HTMLElement,
    apresentar,
    envio: tela.debugElement.injector.get(EnvioDoRecurso),
  };
}

function anexarParaEnvio(elemento: HTMLElement, nome = 'comprovante.pdf'): void {
  const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
  if (!campo) throw new Error('O campo de anexo não apareceu.');
  Object.defineProperty(campo, 'files', {
    configurable: true,
    value: [new File(['arquivo'], nome, { type: 'application/pdf' })],
  });
  campo.dispatchEvent(new Event('change'));
}

it('pede confirmação enquanto o anexo está em andamento, antes de haver mudança concluída', async () => {
  const { tela, elemento } = await abrir();
  const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
  if (!campo) throw new Error('O campo de anexo não apareceu.');
  Object.defineProperty(campo, 'files', {
    value: [new File(['arquivo'], 'comprovante.pdf', { type: 'application/pdf' })],
  });
  campo.dispatchEvent(new Event('change'));
  tela.detectChanges();
  expect(elemento.textContent).toContain('Enviando ou retirando anexo');
  expect(tela.componentInstance.confirmarSaida()).toBeInstanceOf(Promise);
});

it('pede confirmação quando o início do envio fica sem resposta', async () => {
  const { tela, elemento } = await abrir(null, () => of(falhaDaApi(503)));
  anexarParaEnvio(elemento);
  await tela.whenStable();
  tela.detectChanges();
  expect(elemento.textContent).toContain('comprovante.pdf');
  expect(elemento.textContent).toContain('O envio não foi concluído');
  expect(tela.componentInstance.confirmarSaida()).toBeInstanceOf(Promise);
});

it('continua pedindo confirmação depois de enviar e remover o anexo nesta aba', async () => {
  const { tela, elemento } = await abrir(null, () => of(okResult(DESTINO)));
  const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
  if (!campo) throw new Error('O campo de anexo não apareceu.');
  Object.defineProperty(campo, 'files', {
    value: [new File(['arquivo'], 'comprovante.pdf', { type: 'application/pdf' })],
  });
  campo.dispatchEvent(new Event('change'));
  await tela.whenStable();
  tela.detectChanges();
  expect(tela.componentInstance.confirmarSaida()).toBeInstanceOf(Promise);
  elemento.querySelector<HTMLButtonElement>('[data-remover]')?.click();
  await tela.whenStable();
  tela.detectChanges();
  expect(tela.componentInstance.confirmarSaida()).toBeInstanceOf(Promise);
});

it('tira da lista e anuncia o anexo removido em outra aba, deixando sair sem confirmação', async () => {
  const { tela, elemento } = await abrir(null, () => of(okResult(DESTINO)));
  anexarParaEnvio(elemento);
  await tela.whenStable();
  tela.detectChanges();
  expect(elemento.querySelectorAll('[data-remover="arquivo-1"]')).toHaveLength(1);
  await new Promise((resolve) => setTimeout(resolve, 1100));
  tela.detectChanges();
  expect(elemento.querySelectorAll('[data-remover="arquivo-1"]')).toHaveLength(0);
  expect(elemento.querySelector('[role="status"][aria-live="polite"]')?.textContent).toContain(
    'Arquivo 3: removido em outra aba ou aparelho.',
  );
  expect(tela.componentInstance.confirmarSaida()).toBe(true);
});

it('mostra o aviso de retirada na tela, não só para leitor de tela', async () => {
  const { tela, elemento } = await abrir(null, () => of(okResult(DESTINO)));
  anexarParaEnvio(elemento);
  await tela.whenStable();
  tela.detectChanges();
  await new Promise((resolve) => setTimeout(resolve, 1100));
  tela.detectChanges();
  const aviso = elemento.querySelector('[role="status"][aria-live="polite"]');
  expect(aviso?.classList.contains('sr-only')).toBe(false);
  expect(aviso?.classList.contains('alert')).toBe(true);
  expect(aviso?.classList.contains('alert--info')).toBe(true);
});

it('mantém na saída a remoção sem resposta desta aba vista pela consulta', async () => {
  const { tela, elemento } = await abrirTela({
    recurso: null,
    iniciarEnvioDeDocumento: () => of(okResult(DESTINO)),
    confirmarEnvioDeDocumento: () => of(okResult(CONFIRMADO)),
    documentos: () => [],
    removerArquivo: () => of(falhaDaApi(503)),
  });
  anexarParaEnvio(elemento);
  await tela.whenStable();
  tela.detectChanges();
  elemento.querySelector<HTMLButtonElement>('[data-remover="arquivo-1"]')?.click();
  await tela.whenStable();
  tela.detectChanges();
  await new Promise((resolve) => setTimeout(resolve, 1100));
  tela.detectChanges();
  expect(elemento.querySelectorAll('[data-remover="arquivo-1"]')).toHaveLength(0);
  const aviso = elemento.querySelector('[role="status"][aria-live="polite"]');
  expect(aviso?.textContent).toContain('Arquivo 3: removido.');
  expect(aviso?.textContent).not.toContain('outra aba');
  expect(tela.componentInstance.confirmarSaida()).toBeInstanceOf(Promise);
});

it('mantém na saída a remoção sem resposta desta aba vista pela última versão', async () => {
  const confirmar = () =>
    of(
      okResult({
        ...CONFIRMADO,
        situacao: { codigo: SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO, rotulo: 'Verificado' },
      }),
    );
  const { tela, elemento, apresentar, envio } = await abrirTela({
    recurso: null,
    iniciarEnvioDeDocumento: () => of(okResult(DESTINO)),
    confirmarEnvioDeDocumento: confirmar,
    documentos: () => [],
    removerArquivo: () => of(falhaDaApi(503)),
  });
  anexarParaEnvio(elemento);
  await tela.whenStable();
  tela.detectChanges();
  elemento.querySelector<HTMLButtonElement>('[data-remover="arquivo-1"]')?.click();
  await tela.whenStable();
  tela.detectChanges();
  apresentar.mockReturnValue(of({ ok: false, problem: mockProblemDetails({ status: 412 }) }));
  await envio.enviar({
    simulacao: { respostas: { NOME: 'Texto de teste' } },
    termosAceitos: [],
    decisoesMarcadas: [CLASSIFICACAO.decisao],
  });
  tela.detectChanges();
  const botao = [...elemento.querySelectorAll('button')].find((b) =>
    b.textContent?.includes('Carregar a última versão'),
  );
  expect(botao).toBeTruthy();
  botao?.click();
  await tela.whenStable();
  tela.detectChanges();
  expect(elemento.querySelectorAll('[data-remover="arquivo-1"]')).toHaveLength(0);
  expect(elemento.textContent).toContain('A lista de documentos foi alterada.');
  const regioes = [...elemento.querySelectorAll('[role="status"], [aria-live="polite"]')];
  expect(regioes.every((regiao) => !regiao.textContent?.includes('outra aba'))).toBe(true);
  expect(elemento.querySelector('[role="status"][aria-live="polite"]')?.textContent).not.toContain(
    'Arquivo 3',
  );
  expect(tela.componentInstance.confirmarSaida()).toBeInstanceOf(Promise);
});

it('continua pedindo confirmação com texto pendente depois da retirada em outra aba', async () => {
  const { tela, elemento } = await abrir(null, () => of(okResult(DESTINO)));
  const texto = elemento.querySelector<HTMLInputElement>(
    'input:not([type="file"]):not([type="checkbox"]):not([type="radio"])',
  );
  if (!texto) throw new Error('O campo de texto não apareceu.');
  texto.value = 'Texto pendente';
  texto.dispatchEvent(new Event('input'));
  tela.detectChanges();
  anexarParaEnvio(elemento);
  await tela.whenStable();
  tela.detectChanges();
  await new Promise((resolve) => setTimeout(resolve, 1100));
  tela.detectChanges();
  expect(elemento.querySelectorAll('[data-remover="arquivo-1"]')).toHaveLength(0);
  expect(tela.componentInstance.confirmarSaida()).toBeInstanceOf(Promise);
});

it('continua pedindo confirmação com outro anexo depois da retirada em outra aba', async () => {
  let inicio = 0;
  let lidos: DocumentoDoRecursoDto[] = [];
  const iniciar = () => of(okResult({ ...DESTINO, arquivoId: `arquivo-${++inicio}` }));
  const confirmar = () =>
    of(
      okResult({
        ...CONFIRMADO,
        arquivoId: `arquivo-${inicio}`,
        rotulo: `Arquivo ${inicio + 2}`,
      }),
    );
  const { tela, elemento } = await abrir(null, iniciar, confirmar, () => lidos);
  anexarParaEnvio(elemento, 'primeiro.pdf');
  await tela.whenStable();
  tela.detectChanges();
  anexarParaEnvio(elemento, 'segundo.pdf');
  await tela.whenStable();
  tela.detectChanges();
  expect(elemento.querySelectorAll('[data-remover]')).toHaveLength(2);
  lidos = [
    {
      arquivoId: 'arquivo-2',
      exigenciaId: 'e1',
      nome: 'Comprovante',
      rotulo: 'Arquivo 4',
      tipoDeMidia: 'application/pdf',
      tamanhoBytes: 7,
      confirmadoEm: '2026-10-20T10:00:00Z',
      situacao: {
        codigo: SituacaoDoArquivoDoCandidatoCodigo.EM_VERIFICACAO,
        rotulo: 'Em verificação',
      },
      mensagem: null,
      naVersaoAtual: false,
      retirado: false,
      podeAbrir: true,
      podeRetirar: true,
    },
  ];
  await new Promise((resolve) => setTimeout(resolve, 2200));
  tela.detectChanges();
  expect(elemento.querySelectorAll('[data-remover="arquivo-1"]')).toHaveLength(0);
  expect(elemento.querySelectorAll('[data-remover="arquivo-2"]')).toHaveLength(1);
  expect(tela.componentInstance.confirmarSaida()).toBeInstanceOf(Promise);
});

it('liga a recusa das decisões às opções e mantém a mensagem no resumo', async () => {
  const { tela, elemento, apresentar, envio } = await abrir();
  apresentar.mockReturnValue(
    of({
      ok: false,
      problem: mockProblemDetails({
        status: 400,
        errors: [mockValidationError({ field: 'decisoes[0]', message: 'Confira a decisão.' })],
      }),
    }),
  );
  await envio.enviar({
    simulacao: { respostas: { NOME: 'Texto de teste' } },
    termosAceitos: [],
    decisoesMarcadas: [CLASSIFICACAO.decisao],
  });
  tela.detectChanges();
  const opcoes = elemento.querySelector('ptl-decisoes-do-recurso fieldset');
  const descricao = elemento.querySelector('#recusas-das-decisoes');
  expect(opcoes?.getAttribute('aria-describedby')).toBe(descricao?.id);
  expect(descricao?.textContent).toContain('Confira a decisão.');
  expect(elemento.querySelector('#resumo-das-recusas')?.parentElement?.textContent).toContain(
    'Confira a decisão.',
  );
});

it.each([
  [null, 'Nenhum recurso foi enviado.'],
  [{ versaoAtual: 2, ultimaVersaoEm: '2027-01-01T12:00:00Z' }, 'Vale a versão 2, enviada em'],
])('anuncia a recusa por prazo e o que vale', async (recurso, textoDoAviso) => {
  const { tela, elemento, apresentar, envio } = await abrir(recurso);
  apresentar.mockReturnValue(
    of({
      ok: false,
      problem: mockProblemDetails({
        status: 400,
        errors: [
          mockValidationError({
            code: 'uniplus.selecao.recurso.fora_do_prazo',
            message: 'O prazo do recurso terminou.',
          }),
        ],
      }),
    }),
  );
  await envio.enviar({
    simulacao: { respostas: { NOME: 'Texto de teste' } },
    termosAceitos: [],
    decisoesMarcadas: [CLASSIFICACAO.decisao],
  });
  tela.detectChanges();
  const alertas = [...elemento.querySelectorAll('[role="alert"]')].filter((alerta) =>
    alerta.textContent?.includes('O prazo do recurso terminou.'),
  );
  expect(alertas).toHaveLength(1);
  const aviso = [...elemento.querySelectorAll('[role="alert"]')].find((alerta) =>
    alerta.textContent?.includes('Este recurso só pode ser consultado'),
  );
  expect(aviso?.textContent).toContain(textoDoAviso);
});

import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { FormatoPermitidoCodigo, RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { okResult } from '@uniplus/shared-testing';
import { BUSCA_DE_CEP, BUSCA_DE_MUNICIPIOS } from '@uniplus/shared-ui/components';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import {
  CONFIRMADO,
  DESTINO,
  respostaDoArmazenamento,
} from '../formulario/envio-de-documentos-da-inscricao.testing';
import { FormularioDoRecursoComponent } from './formulario-do-recurso.component';
import { EnvioDoRecurso } from './envio-do-recurso';
import { LeituraDoRecurso } from './leitura-do-recurso';
import { VerificacaoDosAnexos } from './verificacao-dos-anexos';

async function abrir(
  modo: 'apresentar' | 'alterar',
  situacao: 'EM_VERIFICACAO' | 'VERIFICADO',
  destino?: HTMLElement,
) {
  const modelo = FORMULARIO_DE_INSCRICAO_MOCK;
  const formulario = {
    ...modelo,
    formulario: {
      ...modelo.formulario,
      paginas: modelo.formulario.paginas.slice(0, 1),
      termos: [],
      coleta: { ...modelo.formulario.coleta, itens: modelo.formulario.coleta.itens.slice(0, 1) },
      regras: {
        ...modelo.formulario.regras,
        paginas: [
          {
            ...modelo.formulario.regras.paginas[0],
            itens: modelo.formulario.regras.paginas[0].itens.slice(0, 1),
          },
        ],
        termos: [],
      },
    },
  };
  const leitura = {
    partida: signal({
      formulario,
      inicial: { respostas: {}, grupos: {} },
      municipiosGravados: {},
      termosAceitos: [],
      decisoesMarcadas: [],
    }),
    decisoesJaContestadas: signal([]),
    decisoesMarcaveis: signal([]),
    contestadasNoGravado: signal([]),
    modo: signal(modo),
    versaoGravada: signal(modo === 'alterar' ? { numero: 1 } : null),
    identificacao: signal({ processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' }),
    documentos: signal({
      formulario,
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
      documentos: [
        {
          arquivoId: 'arquivo-1',
          exigenciaId: 'e1',
          nome: 'Comprovante',
          rotulo: 'Arquivo 3',
          tipoDeMidia: 'application/pdf',
          tamanhoBytes: 7,
          confirmadoEm: '2026-12-20T12:00:00Z',
          situacao: { codigo: situacao, rotulo: situacao },
          mensagem: null,
          naVersaoAtual: true,
          retirado: false,
          podeAbrir: true,
          podeRetirar: true,
        },
      ],
    }),
    eTag: signal(modo === 'alterar' ? 'etiqueta' : null),
    decisoesContestaveis: signal([]),
  };
  const apresentar = vi.fn();
  const alterar = vi.fn();
  const obterFormulario = vi.fn();
  await TestBed.configureTestingModule({
    imports: [FormularioDoRecursoComponent],
    providers: [
      provideRouter([]),
      EnvioDoRecurso,
      { provide: LeituraDoRecurso, useValue: leitura },
      {
        provide: RecursosDaInscricaoApi,
        useValue: {
          apresentar,
          alterar,
          obterFormulario,
          iniciarEnvioDeDocumento: () => of(okResult(DESTINO)),
          confirmarEnvioDeDocumento: () => of(okResult(CONFIRMADO)),
        },
      },
      { provide: SignedUploadClient, useValue: { enviar: () => respostaDoArmazenamento() } },
      { provide: BUSCA_DE_CEP, useValue: vi.fn() },
      { provide: BUSCA_DE_MUNICIPIOS, useValue: vi.fn() },
    ],
  }).compileComponents();
  const tela = TestBed.createComponent(FormularioDoRecursoComponent);
  destino?.append(tela.nativeElement as HTMLElement);
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  const campo = elemento.querySelector<HTMLInputElement>('input:not([type="file"])');
  if (!campo) throw new Error('Campo do recurso não apareceu.');
  campo.value = 'Texto de teste';
  campo.dispatchEvent(new Event('input'));
  tela.detectChanges();
  return { tela, elemento, apresentar, alterar, leitura, obterFormulario };
}

async function enviar(tela: Awaited<ReturnType<typeof abrir>>['tela']) {
  const elemento = tela.nativeElement as HTMLElement;
  const botao = [...elemento.querySelectorAll('button')].find((b) =>
    b.textContent?.includes('Enviar'),
  );
  if (!botao) throw new Error('Botão de envio não apareceu.');
  botao.click();
  await tela.whenStable();
  tela.detectChanges();
}

const recibo = okResult({
  versao: 1,
  apresentadaEm: '2026-12-20T15:30:00Z',
  codigoDeVerificacao: 'ABC',
});

it.each(['apresentar', 'alterar'] as const)('foca o resultado após %s o recurso', async (modo) => {
  const { tela, elemento, apresentar, alterar } = await abrir(modo, 'EM_VERIFICACAO');
  document.body.append(elemento);
  try {
    apresentar.mockReturnValue(of(recibo));
    alterar.mockReturnValue(of(recibo));
    await enviar(tela);
    await tela.whenStable();
    const grupo = elemento.querySelector<HTMLElement>(
      '[role="group"][aria-label="Resultado do envio"]',
    );
    expect(grupo).not.toBeNull();
    expect(document.activeElement).toBe(grupo);
    const descricao = elemento.querySelector(`#${grupo?.getAttribute('aria-describedby')}`);
    expect(descricao?.textContent).toContain('Recurso recebido');
    expect(descricao?.textContent).toContain('Verificação dos arquivos');
  } finally {
    elemento.remove();
  }
});

it('não muda o foco ao abrir um recurso já enviado', async () => {
  const anterior = document.createElement('button');
  const destino = document.createElement('div');
  document.body.append(anterior, destino);
  anterior.focus();
  try {
    const { tela } = await abrir('alterar', 'VERIFICADO', destino);
    await tela.whenStable();
    expect(document.activeElement).toBe(anterior);
  } finally {
    destino.remove();
    anterior.remove();
  }
});

it('avisa o nome do arquivo em verificação ao apresentar o recurso', async () => {
  const { tela, elemento, apresentar } = await abrir('apresentar', 'EM_VERIFICACAO');
  apresentar.mockReturnValue(of(recibo));
  await enviar(tela);
  expect(apresentar).toHaveBeenCalledOnce();
  expect(elemento.textContent).toContain('Arquivo 3');
  expect(elemento.textContent).toContain('ainda não terminou');
  expect(elemento.textContent).toContain('enquanto o prazo estiver aberto');
  expect(elemento.textContent).toContain('troque o arquivo e envie o recurso outra vez');
});

it('mantém o aviso da alteração ao repetir um envio sem resposta', async () => {
  const { tela, elemento, alterar, leitura } = await abrir('alterar', 'EM_VERIFICACAO');
  alterar.mockReturnValueOnce(throwError(() => new Error('Sem resposta')));
  alterar.mockReturnValueOnce(of(recibo));
  await enviar(tela);
  leitura.documentos.update((dados) => ({ ...dados, documentos: [] }));
  const repetir = [...elemento.querySelectorAll('button')].find((b) =>
    b.textContent?.includes('Repetir envio'),
  );
  repetir?.click();
  await tela.whenStable();
  tela.detectChanges();
  expect(alterar).toHaveBeenCalledTimes(2);
  expect(elemento.textContent).toContain('Arquivo 3');
  expect(elemento.textContent).toContain('ainda não terminou');
});

it('mostra no aviso o nome escolhido para o arquivo enviado nesta página', async () => {
  const { tela, elemento, apresentar, leitura } = await abrir('apresentar', 'VERIFICADO');
  leitura.documentos.update((dados) => ({ ...dados, documentos: [] }));
  tela.detectChanges();
  const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
  if (!campo) throw new Error('Campo de arquivo não apareceu.');
  Object.defineProperty(campo, 'files', {
    value: [new File(['arquivo'], 'meu-comprovante.pdf', { type: 'application/pdf' })],
  });
  campo.dispatchEvent(new Event('change'));
  await tela.whenStable();
  tela.detectChanges();
  apresentar.mockReturnValue(of(recibo));
  await enviar(tela);
  expect(elemento.textContent).toContain('meu-comprovante.pdf');
});

it('não mostra o aviso quando o arquivo já foi verificado', async () => {
  const { tela, elemento, apresentar } = await abrir('apresentar', 'VERIFICADO');
  apresentar.mockReturnValue(of(recibo));
  await enviar(tela);
  expect(apresentar).toHaveBeenCalledOnce();
  expect(elemento.textContent).toContain('Recurso recebido');
  expect(elemento.textContent).not.toContain('Verificação dos arquivos');
});

it('não cita no recibo o arquivo removido em outra aba', async () => {
  const { tela, elemento, apresentar, obterFormulario, leitura } = await abrir(
    'apresentar',
    'EM_VERIFICACAO',
  );
  const dados = leitura.documentos();
  obterFormulario.mockReturnValue(of(okResult({ ...dados, documentos: [] })));
  await new Promise((resolve) => setTimeout(resolve, 1100));
  tela.detectChanges();
  expect(elemento.querySelectorAll('[data-remover="arquivo-1"]')).toHaveLength(0);
  apresentar.mockReturnValue(of(recibo));
  await enviar(tela);
  expect(elemento.textContent).toContain('Recurso recebido');
  expect(elemento.textContent).not.toContain('Verificação dos arquivos');
  expect(elemento.textContent).not.toContain('Arquivo 3');
});

it('descarta a consulta durante o envio do recurso', async () => {
  const { tela, elemento, apresentar, obterFormulario, leitura } = await abrir(
    'apresentar',
    'EM_VERIFICACAO',
  );
  const consulta = new Subject<ReturnType<typeof okResult>>();
  const envio = new Subject<ReturnType<typeof okResult>>();
  obterFormulario.mockReturnValue(consulta);
  apresentar.mockReturnValue(envio);
  await new Promise((resolve) => setTimeout(resolve, 1100));
  expect(obterFormulario).toHaveBeenCalledOnce();
  const botao = [...elemento.querySelectorAll('button')].find((b) =>
    b.textContent?.includes('Enviar'),
  );
  botao?.click();
  expect(apresentar).toHaveBeenCalledOnce();
  const dados = leitura.documentos();
  consulta.next(
    okResult({
      ...dados,
      documentos: [
        { ...dados.documentos[0], situacao: { codigo: 'VERIFICADO', rotulo: 'Verificado' } },
      ],
    }),
  );
  consulta.complete();
  expect(tela.debugElement.injector.get(VerificacaoDosAnexos).resultados().size).toBe(0);
  envio.next(recibo);
  envio.complete();
  await tela.whenStable();
  tela.detectChanges();
  expect(elemento.textContent).toContain('ainda não terminou');
});

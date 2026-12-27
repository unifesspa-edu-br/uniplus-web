import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { FormatoPermitidoCodigo, RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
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
  respostaDoArmazenamento,
} from '../formulario/envio-de-documentos-da-inscricao.testing';
import { EnvioDoRecurso } from './envio-do-recurso';
import { RecursoPage } from './recurso.page';
import { DOCUMENTO_NAO_ACEITO } from './recurso.testing';

const preenchimento = {
  simulacao: { respostas: { NOME: 'Texto de teste' } },
  termosAceitos: [],
  decisoesMarcadas: [],
};

async function abrir(
  formulario = FORMULARIO_DE_INSCRICAO_MOCK,
  documentosNaoAceitos: (typeof DOCUMENTO_NAO_ACEITO)[] = [],
) {
  const apresentar = vi.fn();
  const iniciarEnvioDeDocumento = vi.fn(() => of(okResult(DESTINO)));
  const confirmarEnvioDeDocumento = vi.fn(() => of(okResult(CONFIRMADO)));
  const api = {
    listar: () =>
      of(
        okResult([
          {
            prazoDeRecursoId: 'prazo',
            podeApresentar: true,
            podeAlterar: false,
            recurso: null,
            impedimento: null,
            decisoesContestaveis: [],
            resultado: { tipoNome: 'Resultado' },
            prazo: { encerraEm: '2027-01-01T12:00:00Z' },
          },
        ]),
      ),
    obterFormulario: () =>
      of(
        okResult({
          formulario,
          documentosAceitos: [
            {
              exigenciaId: 'e1',
              nome: 'Comprovante',
              obrigatorio: true,
              formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
              tamanhoMaximoBytes: 1000,
            },
          ],
          documentos: [],
          documentosNaoAceitos,
        }),
      ),
    apresentar,
    iniciarEnvioDeDocumento,
    confirmarEnvioDeDocumento,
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
    iniciarEnvioDeDocumento,
    confirmarEnvioDeDocumento,
    envio: tela.debugElement.injector.get(EnvioDoRecurso),
  };
}

function conferirRecusasDosDocumentos(elemento: HTMLElement) {
  const cartoes = elemento.querySelectorAll('ptl-documentos-do-recurso section section');
  const alerta = cartoes[1].querySelector<HTMLElement>('[role="alert"]');
  const campo = cartoes[1].querySelector<HTMLInputElement>('input[type="file"]');
  const resumo = elemento.querySelector('#resumo-das-recusas')?.parentElement;
  for (const mensagem of ['Primeira recusa.', 'Segunda recusa.']) {
    expect(cartoes[1].textContent).toContain(mensagem);
    expect(cartoes[2].textContent).not.toContain(mensagem);
    expect(alerta?.textContent).toContain(mensagem);
    expect(resumo?.textContent).toContain(mensagem);
  }
  expect(alerta?.id).toBeTruthy();
  expect(campo?.getAttribute('aria-describedby')?.split(' ')).toContain(alerta?.id);
}

describe('apresentação do recurso', () => {
  it('mostra qual documento não aceito falta quando a API recusa o recurso', async () => {
    const { tela, elemento, apresentar, envio } = await abrir(FORMULARIO_DE_INSCRICAO_MOCK, [
      DOCUMENTO_NAO_ACEITO,
    ]);
    const campo = elemento.querySelector<HTMLInputElement>('input:not([type="file"])');
    if (!campo) throw new Error('O campo não apareceu.');
    campo.value = 'Texto conservado';
    campo.dispatchEvent(new Event('input'));
    apresentar.mockReturnValue(
      of({
        ok: false,
        problem: mockProblemDetails({
          status: 422,
          errors: [
            mockValidationError({
              code: 'uniplus.selecao.recurso.documento_indeferido_nao_anexado',
              field: 'documentos.exigencia.pessoa-1',
              message: 'Anexe novamente o Comprovante de Pessoa um.',
            }),
          ],
        }),
      }),
    );
    await envio.enviar(preenchimento);
    tela.detectChanges();
    expect(apresentar).toHaveBeenCalledOnce();
    expect(elemento.textContent).not.toContain('Recurso recebido');
    expect(campo.value).toBe('Texto conservado');
    expect(elemento.querySelector('ptl-documentos-do-recurso')?.textContent).toContain(
      'Anexe novamente o Comprovante de Pessoa um.',
    );
  });
  it('mostra as recusas do documento na pessoa certa e conserva texto e arquivo', async () => {
    const documentos = [
      DOCUMENTO_NAO_ACEITO,
      { ...DOCUMENTO_NAO_ACEITO, ocorrenciaId: 'pessoa-2', pessoaDaFamilia: 'Pessoa dois' },
    ];
    const { tela, elemento, apresentar, envio } = await abrir(
      FORMULARIO_DE_INSCRICAO_MOCK,
      documentos,
    );
    const texto = elemento.querySelector<HTMLInputElement>('input:not([type="file"])');
    const arquivo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
    if (!texto || !arquivo) throw new Error('Os campos não apareceram.');
    texto.value = 'Texto conservado';
    texto.dispatchEvent(new Event('input'));
    Object.defineProperty(arquivo, 'files', {
      value: [new File(['arquivo'], 'comprovante.pdf', { type: 'application/pdf' })],
    });
    arquivo.dispatchEvent(new Event('change'));
    await tela.whenStable();
    tela.detectChanges();
    const cartaoDoArquivo = elemento.querySelector('ptl-documentos-do-recurso section section');
    expect(cartaoDoArquivo?.textContent).toContain('Arquivo 3');
    apresentar.mockReturnValue(
      of({
        ok: false,
        problem: mockProblemDetails({
          status: 422,
          errors: [
            mockValidationError({
              field: 'documentos.exigencia.pessoa-1',
              message: 'Primeira recusa.',
            }),
            mockValidationError({
              field: 'documentos.exigencia.pessoa-1',
              message: 'Segunda recusa.',
            }),
          ],
        }),
      }),
    );
    await envio.enviar(preenchimento);
    tela.detectChanges();
    conferirRecusasDosDocumentos(elemento);
    expect(elemento.querySelector<HTMLInputElement>('input:not([type="file"])')?.value).toBe(
      'Texto conservado',
    );
    expect(
      elemento.querySelector('ptl-documentos-do-recurso section section')?.textContent,
    ).toContain('Arquivo 3');
  });
  it('pede confirmação após anexar e permite sair depois do envio aceito', async () => {
    const { tela, elemento, apresentar, envio } = await abrir();
    const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
    if (!campo) throw new Error('O campo de anexo não apareceu.');
    Object.defineProperty(campo, 'files', {
      value: [new File(['arquivo'], 'comprovante.pdf', { type: 'application/pdf' })],
    });
    campo.dispatchEvent(new Event('change'));
    await tela.whenStable();
    tela.detectChanges();
    expect(tela.componentInstance.confirmarSaida()).toBeInstanceOf(Promise);
    tela.detectChanges();
    expect(elemento.textContent).toContain(
      'O que você escreveu ou anexou e não enviou não vale para o recurso.',
    );
    apresentar.mockReturnValue(
      of(
        okResult({ versao: 1, apresentadaEm: '2026-12-20T15:30:00Z', codigoDeVerificacao: 'ABC' }),
      ),
    );
    await envio.enviar(preenchimento);
    tela.detectChanges();
    expect(tela.componentInstance.confirmarSaida()).toBe(true);
  });

  it('anexa um arquivo pelo envio da página', async () => {
    const { tela, elemento, iniciarEnvioDeDocumento, confirmarEnvioDeDocumento } = await abrir();
    const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
    if (!campo) throw new Error('O campo de anexo não apareceu.');
    const arquivo = new File(['arquivo'], 'comprovante.pdf', { type: 'application/pdf' });
    Object.defineProperty(campo, 'files', { value: [arquivo] });
    campo.dispatchEvent(new Event('change'));
    await tela.whenStable();
    tela.detectChanges();
    expect(iniciarEnvioDeDocumento).toHaveBeenCalledOnce();
    expect(confirmarEnvioDeDocumento).toHaveBeenCalledOnce();
    expect(elemento.textContent).toContain('Arquivo 3');
    expect(elemento.textContent).not.toContain('Não enviado');
  });

  it('apresenta o recurso sem o documento pedido', async () => {
    const modelo = FORMULARIO_DE_INSCRICAO_MOCK.formulario;
    const { tela, elemento, apresentar } = await abrir({
      ...FORMULARIO_DE_INSCRICAO_MOCK,
      formulario: {
        ...modelo,
        paginas: modelo.paginas.slice(0, 1),
        termos: [],
        coleta: { ...modelo.coleta, itens: modelo.coleta.itens.slice(0, 1) },
        regras: {
          ...modelo.regras,
          paginas: [
            { ...modelo.regras.paginas[0], itens: modelo.regras.paginas[0].itens.slice(0, 1) },
          ],
          termos: [],
        },
      },
    });
    apresentar.mockReturnValue(
      of(
        okResult({ versao: 1, apresentadaEm: '2026-12-20T15:30:00Z', codigoDeVerificacao: 'ABC' }),
      ),
    );
    expect(elemento.textContent).toContain('Não enviado');
    const campo = elemento.querySelector<HTMLInputElement>('input:not([type="file"])');
    if (!campo) throw new Error('O campo não apareceu.');
    campo.value = 'Pessoa Exemplo';
    campo.dispatchEvent(new Event('input'));
    tela.detectChanges();
    [...elemento.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Enviar recurso'))
      ?.click();
    await tela.whenStable();
    tela.detectChanges();
    expect(apresentar).toHaveBeenCalledOnce();
    expect(elemento.textContent).toContain('Recurso recebido');
  });

  it('mostra os dados do envio aceito', async () => {
    const { tela, elemento, apresentar, envio } = await abrir();
    apresentar.mockReturnValue(
      of(
        okResult({
          versao: 2,
          apresentadaEm: '2026-12-20T15:30:00Z',
          codigoDeVerificacao: 'ABC123',
        }),
      ),
    );
    await envio.enviar(preenchimento);
    tela.detectChanges();
    expect(elemento.textContent).toContain('Versão 2');
    expect(elemento.textContent).toContain('20/12/2026');
    expect(elemento.textContent).toContain('12:30');
    expect(elemento.textContent).toContain('ABC123');
    const link = [...elemento.querySelectorAll('a')].find((a) =>
      a.textContent?.includes('Ver comprovante'),
    );
    expect(link?.getAttribute('href')).toBe('/inscricao/processo/recursos/prazo/versoes/2');
  });

  it('bloqueia a edição e repete com a mesma chave quando não há resposta', async () => {
    const { tela, elemento, apresentar, envio } = await abrir();
    apresentar.mockReturnValueOnce(throwError(() => new Error('Sem resposta')));
    apresentar.mockReturnValueOnce(
      of(
        okResult({ versao: 1, apresentadaEm: '2026-12-20T15:30:00Z', codigoDeVerificacao: 'ABC' }),
      ),
    );
    await envio.enviar(preenchimento);
    tela.detectChanges();
    expect(elemento.querySelector('fieldset.recurso-formulario')?.hasAttribute('disabled')).toBe(
      true,
    );
    expect(elemento.textContent).toContain('Repetir envio');
    expect(elemento.textContent).not.toContain('Enviar recurso');
    await envio.repetir();
    expect(apresentar.mock.calls[1][2].get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      apresentar.mock.calls[0][2].get(IDEMPOTENCY_KEY_TOKEN),
    );
    expect(apresentar.mock.calls[1][1]).toEqual(apresentar.mock.calls[0][1]);
  });

  it('mostra todas as recusas e leva o foco ao resumo', async () => {
    const { tela, elemento, apresentar, envio } = await abrir();
    apresentar.mockReturnValue(
      of({
        ok: false,
        problem: mockProblemDetails({
          status: 400,
          errors: [
            mockValidationError({ message: 'Primeira recusa.', code: 'a' }),
            mockValidationError({ message: 'Segunda recusa.', code: 'b' }),
          ],
        }),
      }),
    );
    document.body.appendChild(elemento);
    await envio.enviar(preenchimento);
    tela.detectChanges();
    await tela.whenStable();
    const resumo = elemento.querySelector<HTMLElement>('#resumo-das-recusas')?.parentElement;
    expect(resumo?.textContent).toContain('Primeira recusa.');
    expect(resumo?.textContent).toContain('Segunda recusa.');
    expect(document.activeElement).toBe(resumo);
    elemento.remove();
  });

  it('conserva o texto visível e desabilitado quando o prazo termina no envio', async () => {
    const { tela, elemento, apresentar, envio } = await abrir();
    const campo = elemento.querySelector<HTMLInputElement>('input');
    if (!campo) throw new Error('O campo não apareceu.');
    campo.value = 'Texto de teste';
    campo.dispatchEvent(new Event('input'));
    apresentar.mockReturnValue(
      of({
        ok: false,
        problem: mockProblemDetails({
          status: 400,
          errors: [
            mockValidationError({
              code: 'uniplus.selecao.recurso.fora_do_prazo',
              message: 'Prazo terminado.',
            }),
          ],
        }),
      }),
    );
    await envio.enviar(preenchimento);
    tela.detectChanges();
    expect(campo.value).toBe('Texto de teste');
    expect(campo.closest<HTMLFieldSetElement>('fieldset.recurso-formulario')?.disabled).toBe(true);
    expect(campo.closest('[hidden]')).toBeNull();
    const resumo = elemento.querySelector('#resumo-das-recusas')?.parentElement as HTMLElement;
    expect(resumo.querySelectorAll('li')).toHaveLength(1);
    expect(resumo.querySelector('li')?.textContent?.trim()).toBe('Prazo terminado.');
    expect(String(resumo.textContent).match(/Prazo terminado\./g)).toHaveLength(1);
    expect(resumo.textContent).not.toContain('O prazo do recurso terminou.');
    expect(elemento.textContent).not.toContain('Enviar recurso');
  });

  it('não envia enquanto há pendência no formulário', async () => {
    const { elemento, apresentar } = await abrir();
    [...elemento.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Enviar recurso'))
      ?.click();
    expect(apresentar).not.toHaveBeenCalled();
  });

  it('pede confirmação para sair somente quando há texto não enviado', async () => {
    const { tela, elemento } = await abrir();
    expect(tela.componentInstance.confirmarSaida()).toBe(true);
    const campo = elemento.querySelector<HTMLInputElement>('input');
    if (!campo) throw new Error('O campo não apareceu.');
    campo.value = 'Texto de teste';
    campo.dispatchEvent(new Event('input'));
    tela.detectChanges();
    expect(tela.componentInstance.confirmarSaida()).toBeInstanceOf(Promise);
    tela.detectChanges();
    expect(elemento.textContent).toContain('Sair sem enviar o recurso?');
  });
});

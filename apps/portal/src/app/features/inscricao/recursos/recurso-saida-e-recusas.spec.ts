import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, of } from 'rxjs';
import { expect, it, vi } from 'vitest';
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
import { CLASSIFICACAO } from './recurso.testing';

async function abrir(
  recurso: { versaoAtual: number; ultimaVersaoEm: string } | null = null,
  iniciarEnvioDeDocumento: () => unknown = () => NEVER,
) {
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
          documentos: [],
          documentosNaoAceitos: [],
        }),
      ),
    apresentar,
    iniciarEnvioDeDocumento,
    confirmarEnvioDeDocumento: () => of(okResult(CONFIRMADO)),
    removerArquivo: () => of(okResult(undefined)),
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

import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { mockProblemDetails, mockValidationError, okResult } from '@uniplus/shared-testing';
import {
  BUSCA_DE_CEP,
  BUSCA_DE_MUNICIPIOS,
  LEITURA_DE_MUNICIPIO_POR_CODIGO,
} from '@uniplus/shared-ui/components';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import { EnvioDoRecurso } from './envio-do-recurso';
import { RecursoPage } from './recurso.page';

const preenchimento = {
  simulacao: { respostas: { NOME: 'Texto de teste' } },
  termosAceitos: [],
  decisoesMarcadas: [],
};

async function abrir() {
  const apresentar = vi.fn();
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
    obterFormulario: () => of(okResult({ formulario: FORMULARIO_DE_INSCRICAO_MOCK })),
    apresentar,
  };
  await TestBed.configureTestingModule({
    imports: [RecursoPage],
    providers: [
      provideRouter([]),
      { provide: RecursosDaInscricaoApi, useValue: api },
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

describe('apresentação do recurso', () => {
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
    expect(elemento.textContent).toContain('O prazo do recurso terminou.');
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

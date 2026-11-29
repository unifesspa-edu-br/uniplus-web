import { describe, expect, it, vi } from 'vitest';
import type { ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import type { NotificationService } from '@uniplus/shared-core/notifications';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  duasCausasDoCampo,
} from '../../shared/formulario/recusas.testing';
import { mensagemDaRecusa, mensagemDasDemaisCausas } from './falha-de-servidor';

const CODIGO = 'uniplus.autorizacao.perfil.etapa_invalida';
const problemas = {
  resolve: () => ({ title: 'Título do código.', detail: 'Orientação do código.' }),
} as unknown as ProblemI18nService;
const notificacoes = { errorFromProblem: vi.fn() } as unknown as NotificationService;

function recusa(errors?: ProblemDetails['errors']): ProblemDetails {
  return { type: 'x', title: 'Recusado', status: 409, code: CODIGO, traceId: 't', errors };
}

describe('mensagemDaRecusa', () => {
  it('sem causa geral, dá o título e a orientação do código', () => {
    expect(mensagemDaRecusa(problemas, notificacoes, recusa())).toBe(
      'Título do código. Orientação do código.',
    );
  });

  it('a causa geral dá o motivo no lugar do título e a orientação do código continua', () => {
    const texto = mensagemDaRecusa(
      problemas,
      notificacoes,
      recusa([{ code: 'geral', message: 'O perfil está bloqueado.' }]),
    );

    expect(texto).toBe('O perfil está bloqueado. Orientação do código.');
  });

  it('a causa geral de código sem orientação vai sozinha', () => {
    const semOrientacao = {
      resolve: () => ({ title: 'Título.' }),
    } as unknown as ProblemI18nService;

    expect(
      mensagemDaRecusa(
        semOrientacao,
        notificacoes,
        recusa([{ code: 'geral', message: 'O perfil está bloqueado.' }]),
      ),
    ).toBe('O perfil está bloqueado.');
  });

  it('com várias causas, inclusive de campo, dá todas uma vez no lugar do título', () => {
    const causas = [...duasCausasDoCampo('Motivo'), ...CAUSAS_SEM_LUGAR_NA_TELA];

    const texto = mensagemDaRecusa(problemas, notificacoes, recusa([...causas, ...causas]));

    expect(texto).toBe(`${causas.map((causa) => causa.message).join(' ')} Orientação do código.`);
  });
});

describe('mensagemDaRecusa por status', () => {
  const causas: ProblemDetails['errors'] = [
    { field: 'motivo', code: 'campo', message: 'Informe o motivo.' },
    { code: 'geral', message: 'O perfil está bloqueado.' },
  ];
  const comStatus = (status: number, errors?: ProblemDetails['errors']): ProblemDetails => ({
    ...recusa(errors),
    status,
  });

  it.each([409, 422])('a recusa %s sem causas dá o título e a orientação', (status) => {
    expect(mensagemDaRecusa(problemas, notificacoes, comStatus(status))).toBe(
      'Título do código. Orientação do código.',
    );
  });

  it.each([409, 422])('a recusa %s com causas dá todas, sem o título', (status) => {
    expect(mensagemDaRecusa(problemas, notificacoes, comStatus(status, causas))).toBe(
      'Informe o motivo. O perfil está bloqueado. Orientação do código.',
    );
  });

  it('a falha de servidor sem causas dá o título e a orientação', () => {
    expect(mensagemDaRecusa(problemas, notificacoes, comStatus(500))).toBe(
      'Título do código. Orientação do código.',
    );
  });

  it('a falha de servidor com causas dá só as gerais, como sempre deu', () => {
    expect(mensagemDaRecusa(problemas, notificacoes, comStatus(503, causas))).toBe(
      'O perfil está bloqueado. Orientação do código.',
    );
  });

  it('a falha de servidor só com causa de campo dá o título e a orientação', () => {
    const deCampo = [{ field: 'motivo', code: 'campo', message: 'Informe o motivo.' }];

    expect(mensagemDaRecusa(problemas, notificacoes, comStatus(500, deCampo))).toBe(
      'Título do código. Orientação do código.',
    );
  });
});

describe('mensagemDasDemaisCausas', () => {
  const causas = [...duasCausasDoCampo('Motivo'), ...CAUSAS_SEM_LUGAR_NA_TELA];

  it('dá só as causas que a tela não marcou, com a orientação do código', () => {
    const texto = mensagemDasDemaisCausas(
      problemas,
      notificacoes,
      recusa(causas),
      CAUSAS_SEM_LUGAR_NA_TELA,
    );

    const demais = CAUSAS_SEM_LUGAR_NA_TELA.map((causa) => causa.message).join(' ');
    expect(texto).toBe(`${demais} Orientação do código.`);
  });

  it('com todas as causas nos campos, não deixa texto na área geral', () => {
    expect(mensagemDasDemaisCausas(problemas, notificacoes, recusa(causas), [])).toBeNull();
  });

  it('sem causa nenhuma, dá o título e a orientação do código', () => {
    expect(mensagemDasDemaisCausas(problemas, notificacoes, recusa(), [])).toBe(
      'Título do código. Orientação do código.',
    );
  });
});

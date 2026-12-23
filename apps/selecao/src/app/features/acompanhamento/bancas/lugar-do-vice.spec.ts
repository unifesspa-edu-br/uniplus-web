import { describe, expect, it } from 'vitest';
import { EstadoDaDesignacaoNaBancaCodigo } from '@uniplus/shared-data/selecao';
import type { SubstituicaoNaBancaDto } from '@uniplus/shared-data/selecao';

import {
  BANCA_COM_SUPLENTES,
  PERIODO_DA_SUBSTITUICAO,
  VICE,
  composicao,
  designacao,
  substituicao,
} from './bancas.testing';
import {
  periodoSemSubstitutoDoVice,
  semViceDisponivel,
  substituicoesQueSeguemNoLugarDoVice,
} from './lugar-do-vice';

const INICIO = PERIODO_DA_SUBSTITUICAO.iniciadaEm;
const FIM = PERIODO_DA_SUBSTITUICAO.encerradaEm;
const MEIO = '2027-02-09T11:00:00Z';
const DEPOIS_DO_MEIO = '2027-02-09T15:00:00Z';

const daPresidencia = substituicao('p', 'marlene', 'diogo');
const noLugarDoVice = (periodo: Parameters<typeof substituicao>[3] = {}, substituta = 'isabella') =>
  substituicao(`v-${substituta}`, 'diogo', substituta, periodo);

function falta(...substituicoes: readonly SubstituicaoNaBancaDto[]) {
  const encontrada = periodoSemSubstitutoDoVice(composicao(BANCA_COM_SUPLENTES, substituicoes));
  return encontrada && [encontrada.vice.designacaoId, encontrada.inicio, encontrada.fim];
}

const trecho = (inicio: string, fim: string) => [
  'diogo',
  new Date(inicio).toISOString(),
  new Date(fim).toISOString(),
];

describe('periodoSemSubstitutoDoVice', () => {
  it('aponta o período inteiro quando ninguém ocupa o lugar do vice', () => {
    expect(falta(daPresidencia)).toEqual(trecho(INICIO, FIM));
  });

  it('não aponta nada sem substituição da presidência', () => {
    expect(falta()).toBeNull();
    expect(falta(substituicao('r', 'renato', 'isabella'))).toBeNull();
  });

  it('não aponta nada quando o período está coberto, mesmo registrado antes', () => {
    expect(falta(noLugarDoVice(), daPresidencia)).toBeNull();
  });

  it('aceita dois suplentes em sequência', () => {
    const primeiro = noLugarDoVice({ encerradaEm: MEIO });
    const segundo = noLugarDoVice({ iniciadaEm: MEIO }, 'sofia');

    expect(falta(daPresidencia, segundo, primeiro)).toBeNull();
  });

  it('aponta o trecho descoberto no começo', () => {
    expect(falta(daPresidencia, noLugarDoVice({ iniciadaEm: MEIO }))).toEqual(trecho(INICIO, MEIO));
  });

  it('aponta o trecho descoberto no meio', () => {
    const primeiro = noLugarDoVice({ encerradaEm: MEIO });
    const segundo = noLugarDoVice({ iniciadaEm: DEPOIS_DO_MEIO }, 'sofia');

    expect(falta(daPresidencia, primeiro, segundo)).toEqual(trecho(MEIO, DEPOIS_DO_MEIO));
  });

  it('aponta o trecho descoberto no fim', () => {
    expect(falta(daPresidencia, noLugarDoVice({ encerradaEm: MEIO }))).toEqual(trecho(MEIO, FIM));
  });

  it('não aponta o trecho descoberto que já terminou, e sim o seguinte', () => {
    const antiga = substituicao('p', 'marlene', 'diogo', { iniciadaEm: '2027-02-01T11:00:00Z' });
    const cobertura = noLugarDoVice({
      iniciadaEm: '2027-02-03T11:00:00Z',
      encerradaEm: MEIO,
    });

    expect(falta(antiga, cobertura)).toEqual(trecho(MEIO, FIM));
  });

  it('começa no minuto seguinte ao fim antecipado no meio de um minuto', () => {
    const encerrada = noLugarDoVice({ encerradaEm: '2027-02-09T11:00:23.4567Z' });

    expect(falta(daPresidencia, encerrada)).toEqual(trecho('2027-02-09T11:01:00Z', FIM));
  });

  it('aponta o trecho mais próximo entre duas substituições da presidência', () => {
    const emMarco = substituicao('p2', 'marlene', 'diogo', {
      iniciadaEm: '2027-03-01T11:00:00Z',
      encerradaEm: '2027-03-02T11:00:00Z',
    });

    expect(falta(emMarco, daPresidencia)).toEqual(trecho(INICIO, FIM));
  });

  it.each([
    ['encerrada', { iniciadaEm: '2027-02-01T11:00:00Z', encerradaEm: '2027-02-05T12:00:00Z' }],
    ['cancelada antes de começar', { iniciadaEm: INICIO, encerradaEm: INICIO }],
  ])('ignora a substituição da presidência %s', (_, periodo) => {
    expect(falta(substituicao('p', 'marlene', 'diogo', periodo))).toBeNull();
  });

  it('não conta como cobertura a substituição do vice cancelada antes de começar', () => {
    const cancelada = noLugarDoVice({ iniciadaEm: MEIO, encerradaEm: MEIO });

    expect(falta(daPresidencia, cancelada)).toEqual(trecho(INICIO, FIM));
  });
});

describe('substituicoesQueSeguemNoLugarDoVice', () => {
  it('traz as do próprio vice no mesmo período, na ordem em que começam', () => {
    const primeiro = noLugarDoVice({ encerradaEm: MEIO });
    const segundo = noLugarDoVice({ iniciadaEm: MEIO }, 'sofia');
    const emMarco = noLugarDoVice(
      { iniciadaEm: '2027-03-01T11:00:00Z', encerradaEm: '2027-03-02T11:00:00Z' },
      'renato',
    );
    const lida = composicao(BANCA_COM_SUPLENTES, [daPresidencia, segundo, emMarco, primeiro]);

    expect(substituicoesQueSeguemNoLugarDoVice(lida, daPresidencia).map((item) => item.id)).toEqual(
      ['v-isabella', 'v-sofia'],
    );
  });

  it('não traz nada ao encerrar a substituição de um integrante', () => {
    const doRenato = substituicao('r', 'renato', 'sofia');
    const lida = composicao(BANCA_COM_SUPLENTES, [doRenato, noLugarDoVice()]);

    expect(substituicoesQueSeguemNoLugarDoVice(lida, doRenato)).toEqual([]);
  });
});

describe('semViceDisponivel', () => {
  const semODiogo = BANCA_COM_SUPLENTES.filter((item) => item.designacaoId !== 'diogo');
  const comDiogo = (campos: Partial<ReturnType<typeof designacao>>) =>
    composicao([...semODiogo, designacao({ designacaoId: 'diogo', ...VICE, ...campos })]);
  const emCurso = { iniciadaEm: '2027-02-01T11:00:00Z' };

  it('acusa a banca confirmada sem vice', () => {
    expect(semViceDisponivel(composicao(semODiogo))).toEqual({ ate: null });
  });

  it.each([
    [
      'revogada',
      { estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.REVOGADA, rotulo: 'Revogada' } },
    ],
    ['terminada', { vigenteAte: '2027-02-01T11:00:00Z' }],
  ])('acusa o vice com designação %s', (_, campos) => {
    expect(semViceDisponivel(comDiogo(campos))).toEqual({ ate: null });
  });

  it('não acusa o vice cuja vigência ainda vai começar', () => {
    const futuro = { vigenteDe: '2027-03-01T11:00:00Z', vigente: false };

    expect(semViceDisponivel(comDiogo(futuro))).toBeNull();
  });

  it('diz até quando o vice substituído sem estar na presidência fica ausente', () => {
    const lida = composicao(BANCA_COM_SUPLENTES, [noLugarDoVice(emCurso)]);

    expect(semViceDisponivel(lida)).toEqual({ ate: new Date(FIM).toISOString() });
  });

  it('só dá o vice por de volta depois das substituições que emendam uma na outra', () => {
    const lida = composicao(BANCA_COM_SUPLENTES, [
      noLugarDoVice({ ...emCurso, encerradaEm: MEIO }),
      noLugarDoVice({ iniciadaEm: MEIO }, 'sofia'),
    ]);

    expect(semViceDisponivel(lida)).toEqual({ ate: new Date(FIM).toISOString() });
  });

  it('não promete a volta do vice cuja designação termina antes', () => {
    const lida = composicao(
      [...semODiogo, designacao({ designacaoId: 'diogo', ...VICE, vigenteAte: MEIO })],
      [noLugarDoVice(emCurso)],
    );

    expect(semViceDisponivel(lida)).toEqual({ ate: null });
  });

  it('não acusa o vice substituído no próprio lugar enquanto preside', () => {
    const lida = composicao(BANCA_COM_SUPLENTES, [
      substituicao('p', 'marlene', 'diogo', emCurso),
      noLugarDoVice(emCurso),
    ]);

    expect(semViceDisponivel(lida)).toBeNull();
  });

  it('não acusa a banca que ainda não tem ninguém confirmado', () => {
    expect(semViceDisponivel(composicao())).toBeNull();
  });
});

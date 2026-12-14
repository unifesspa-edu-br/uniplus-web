import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import {
  etapaTemBancaOuRecurso,
  faseTemBancaOuRecurso,
  partesAMostrarNasBancas,
} from './partes-a-mostrar-nas-bancas';

type Fase = NonNullable<NonNullable<DocumentoDaConfiguracao['cronograma']>['fases']>[number];
type Etapa = NonNullable<DocumentoDaConfiguracao['etapas']>[number];

const fase: Fase = { chave: 'fase', tipoFaseCodigo: 'INSCRICAO', noMesmoMomentoDaAnterior: false };
const etapa: Etapa = { chave: 'etapa', faseChave: 'fase', nome: 'Prova' };
const banca = { chave: 'banca', tipoBancaCodigo: 'TIPO' };

describe('Partes a mostrar nas bancas', () => {
  it('mostra fase nova sem banca e continua mostrando após retirar a banca', () => {
    const comBanca = { ...fase, bancasRequeridas: [banca] };
    expect(partesAMostrarNasBancas([fase], [], faseTemBancaOuRecurso)).toEqual([fase]);
    expect(partesAMostrarNasBancas([comBanca], [], faseTemBancaOuRecurso)).toEqual([comBanca]);
    expect(partesAMostrarNasBancas([fase], [], faseTemBancaOuRecurso)).toEqual([fase]);
  });
  it('oculta fase antiga vazia e mantém a que tinha banca ou recurso', () => {
    expect(partesAMostrarNasBancas([fase], [fase], faseTemBancaOuRecurso)).toEqual([]);
    expect(
      partesAMostrarNasBancas(
        [fase],
        [{ ...fase, bancasRequeridas: [banca] }],
        faseTemBancaOuRecurso,
      ),
    ).toEqual([fase]);
    expect(
      partesAMostrarNasBancas(
        [fase],
        [{ ...fase, regraRecurso: { prazoValor: 2 } }],
        faseTemBancaOuRecurso,
      ),
    ).toEqual([fase]);
  });
  it('mostra etapa nova sem banca e continua mostrando após retirar a banca', () => {
    const comBanca = { ...etapa, bancas: [banca] };
    expect(partesAMostrarNasBancas([etapa], [], etapaTemBancaOuRecurso)).toEqual([etapa]);
    expect(partesAMostrarNasBancas([comBanca], [], etapaTemBancaOuRecurso)).toEqual([comBanca]);
    expect(partesAMostrarNasBancas([etapa], [], etapaTemBancaOuRecurso)).toEqual([etapa]);
  });
  it('oculta etapa antiga vazia e mantém a que tinha banca ou recurso', () => {
    expect(partesAMostrarNasBancas([etapa], [etapa], etapaTemBancaOuRecurso)).toEqual([]);
    expect(
      partesAMostrarNasBancas([etapa], [{ ...etapa, bancas: [banca] }], etapaTemBancaOuRecurso),
    ).toEqual([etapa]);
    expect(
      partesAMostrarNasBancas(
        [etapa],
        [{ ...etapa, recursos: [{ prazoValor: 2 }] }],
        etapaTemBancaOuRecurso,
      ),
    ).toEqual([etapa]);
  });
  it('mostra partes quando a base não está disponível', () => {
    expect(partesAMostrarNasBancas([fase], undefined, faseTemBancaOuRecurso)).toEqual([fase]);
    expect(partesAMostrarNasBancas([etapa], undefined, etapaTemBancaOuRecurso)).toEqual([etapa]);
  });
});

import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracaoPropriedadesDoRecurso } from '@uniplus/shared-data/selecao';
import type { AlteracaoDosParametros } from '../../wizard/shared/configuracao-do-recurso/parametros-do-recurso';
import { alterarRecurso, leitura } from './recurso-da-retificacao';

const alteracoes: readonly AlteracaoDosParametros[] = [
  { campo: 'prazoUnidade', valor: 'DIAS' },
  { campo: 'prazoSegundaInstanciaUnidade', valor: 'HORAS' },
  { campo: 'efeitoSuspensivo', valor: 'SEM_EFEITO_SUSPENSIVO' },
  { campo: 'quemPodeRecorrer', valor: 'TODOS_OS_PARTICIPANTES_DO_ATO' },
  { campo: 'guardaDaVaga', valor: 'ATE_O_RESULTADO_DEFINITIVO' },
];

describe('Rótulos dos parâmetros do recurso', () => {
  it.each(alteracoes.map((alteracao) => [alteracao] as const))(
    'retira o rótulo anterior de $campo quando o código muda',
    (alteracao) => {
      const rotulo = `${alteracao.campo}Rotulo`;
      const anterior: DocumentoDaConfiguracaoPropriedadesDoRecurso & { desconhecido: string } = {
        [alteracao.campo]: 'ANTIGO',
        [rotulo]: 'Nome antigo',
        desconhecido: 'guardado',
      };
      const resultado = alterarRecurso(anterior, alteracao);
      expect(resultado).toMatchObject({
        [alteracao.campo]: alteracao.valor,
        desconhecido: 'guardado',
      });
      expect(resultado).not.toHaveProperty(rotulo);
      expect(leitura(resultado).rotulos).toHaveProperty(alteracao.campo, undefined);
    },
  );
});

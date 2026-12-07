import { expect, test } from '@playwright/test';
import { verificarResultadoDoCenario } from '../cliente/assercoes-cenario';
import { registrarValorSensivel } from '../relatorio/mascarar-pii';

function resultado(avaliacao: string[], comprovante: string[]) {
  const itens = (codigos: string[]) => codigos.map((codigo) => ({ codigo }));
  return {
    envio: {
      status: 200,
      recibo: { inscricaoId: 'id', numeroInscricao: '1', numeroDoComprovante: 1 },
    },
    avaliacao: { modalidades: { itens: itens(avaliacao) } },
    comprovante: {
      inscricao: {
        vale: true,
        numero: 1,
        envio: { numeroInscricao: '1', hashIntegridade: 'a'.repeat(64) },
      },
      candidato: { cpfMascarado: '***.123.456-**' },
      escolhasDeCurso: { opcoesDeCurso: [{ ordem: 1, modalidades: itens(comprovante) }] },
    },
    termosAceitosGravados: [],
  };
}

function conferir(esperadas: string[], avaliacao: string[], comprovante: string[]): void {
  const cenario = {
    expectativa: { aceita: true, statusHttp: 200, modalidadesEsperadas: esperadas },
  };
  verificarResultadoDoCenario(cenario as never, resultado(avaliacao, comprovante) as never);
}

test('compara modalidades ordenadas elemento a elemento nas duas fontes', () => {
  const esperadas = ['AC', 'LI_EP'];
  expect(() => conferir(esperadas, ['LI_EP', 'AC'], ['AC', 'LI_EP'])).not.toThrow();
  expect(() => conferir(esperadas, ['AC\0LI_EP'], esperadas)).toThrow();
  expect(() => conferir(esperadas, esperadas, ['AC\0LI_EP'])).toThrow();
  expect(() => conferir(esperadas, ['AC', 'AC'], esperadas)).toThrow();
  expect(() => conferir(esperadas, esperadas, ['AC', 'AC'])).toThrow();
});

test('compara valores originais mesmo quando a higienização os torna iguais', () => {
  registrarValorSensivel('SEGREDO_UM');
  registrarValorSensivel('SEGREDO_DOIS');
  expect(() => conferir(['SEGREDO_UM'], ['SEGREDO_DOIS'], ['SEGREDO_UM'])).toThrow();
  expect(() => conferir(['SEGREDO_UM'], ['SEGREDO_UM'], ['SEGREDO_DOIS'])).toThrow();
});

test('reprova termo exibido e aceito quando o cenário exige sua ausência', () => {
  const cenario = {
    expectativa: { aceita: true, statusHttp: 200, termosAusentes: ['CONDICIONAL'] },
  };
  const execucao = { ...resultado(['AC'], ['AC']), termosAceitosGravados: ['CONDICIONAL'] };
  expect(() => verificarResultadoDoCenario(cenario as never, execucao as never)).toThrow(/termos/);
});

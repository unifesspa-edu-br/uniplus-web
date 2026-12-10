import { dadosDoGatilhoNaFase } from './gatilho-de-exigencia';
import { coletadoPelosFormularios } from './producao-dos-dados';
import { LAUDO_RECENTE, PCD, PERFIL, na, producao } from './producao-dos-dados.testing';

describe('dados coletados pelos formulários publicados', () => {
  it('mantém o dado coletado e exclui o que ainda não é coletado', () => {
    const oferta = { producao: producao(), dominiosDinamicos: new Map() };
    const dados = [PCD, LAUDO_RECENTE];
    expect(
      dadosDoGatilhoNaFase(dados, na('INSCRICAO'), oferta).map((item) => item.codigo),
    ).toContain('LAUDO_RECENTE');
    expect(
      dadosDoGatilhoNaFase(dados, na('INSCRICAO'), { ...oferta, somenteColetados: true }).map(
        (item) => item.codigo,
      ),
    ).toEqual(['PCD']);
  });

  it('exige que todas as dependências de um dado derivado sejam coletadas', () => {
    const dados = producao({ derivacoes: new Map([['PERFIL', ['PCD', 'LAUDO_RECENTE']]]) });
    expect(coletadoPelosFormularios(PCD.codigo, dados)).toBe(true);
    expect(coletadoPelosFormularios(PERFIL.codigo, dados)).toBe(false);
  });
});

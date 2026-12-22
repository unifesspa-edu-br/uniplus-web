import { TipoRegraCodigo, type RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import {
  avisoDaRegraDoMomento,
  blocoDoPreenchimento,
  refazerEscolhas,
  type PreenchimentoEscolhido,
} from './escolha-do-preenchimento';
import { opcoesDoPreenchimento } from './opcoes-do-preenchimento';

function regra(tipo: TipoRegraCodigo, codigo: string, aberta = false): RegraCatalogoDto {
  return {
    codigo,
    versao: '1',
    tipo: { codigo: tipo, rotulo: '' },
    declaracaoDaRegra: {},
    invariantes: {},
    baseLegal: '',
    hash: '',
    modalidadesAdmitidas: null,
    ramoDaDistribuicao: null,
    ordemDeOcupacao: aberta ? null : ['A', 'B'],
    quadroDeRemanejamento: aberta
      ? null
      : [
          { modalidadeCodigo: 'A', destinos: ['B'] },
          { modalidadeCodigo: 'B', destinos: [] },
        ],
  };
}
const vazia: PreenchimentoEscolhido = {
  regraDeOcupacao: null,
  regraDoQuadro: null,
  regraDoMomento: null,
  ordemDeOcupacao: [],
};
const ocupacao = regra(TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, 'ocupacao');
const quadro = regra(TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO, 'quadro');
const aberta = regra(TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, 'aberta', true);
const momento = regra(TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO, 'momento');
const opcoes = (regras: RegraCatalogoDto[]) =>
  opcoesDoPreenchimento({ regras, conjunto: ['A', 'B'], temOfertaAberta: true });

describe('escolhas do preenchimento', () => {
  it('preserva a ausência de momento com uma regra disponível', () => {
    const resultado = refazerEscolhas(vazia, opcoes([momento]));
    expect(resultado.escolha.regraDoMomento).toBeNull();
    expect(resultado.mudou).toBe(false);
  });
  it('preserva uma regra de momento escolhida e válida', () => {
    const atual = { ...vazia, regraDoMomento: { codigo: 'momento', versao: '1' } };
    expect(refazerEscolhas(atual, opcoes([momento])).escolha.regraDoMomento).toEqual(
      atual.regraDoMomento,
    );
  });
  it('aplica opções únicas e conserva escolhas válidas sem mudar a ordem fechada', () => {
    const primeira = refazerEscolhas(vazia, opcoes([ocupacao, quadro, momento]));
    expect(primeira.mudou).toBe(true);
    expect(primeira.escolha.regraDeOcupacao).toEqual({ codigo: 'ocupacao', versao: '1' });
    expect(primeira.escolha.regraDoQuadro).toEqual({ codigo: 'quadro', versao: '1' });
    expect(primeira.escolha.regraDoMomento).toBeNull();
    expect(primeira.escolha.ordemDeOcupacao).toEqual([]);
    expect(
      blocoDoPreenchimento(primeira.escolha, opcoes([ocupacao, quadro, momento]))?.ordemDeOcupacao,
    ).toEqual(['A', 'B']);
    expect(refazerEscolhas(primeira.escolha, opcoes([ocupacao, quadro, momento])).mudou).toBe(
      false,
    );
  });
  it('filtra e completa a ordem aberta e esvazia regra indisponível', () => {
    const atual = {
      ...vazia,
      regraDoQuadro: { codigo: 'antiga', versao: '1' },
      ordemDeOcupacao: ['B', 'C'],
    };
    const resultado = refazerEscolhas(atual, opcoes([aberta]));
    expect(resultado.escolha.ordemDeOcupacao).toEqual(['B', 'A']);
    expect(resultado.escolha.regraDoQuadro).toBeNull();
    expect(resultado.mudou).toBe(true);
  });
  it('não escolhe entre várias opções e distingue versões', () => {
    const atual = { ...vazia, regraDeOcupacao: { codigo: 'ocupacao', versao: '2' } };
    expect(refazerEscolhas(atual, opcoes([ocupacao, aberta])).escolha.regraDeOcupacao).toBeNull();
    expect(
      refazerEscolhas(vazia, opcoes([momento, { ...momento, versao: '2' }])).escolha.regraDoMomento,
    ).toBeNull();
  });
  it('copia o conteúdo fechado e omite o momento ausente', () => {
    const escolhas = refazerEscolhas(vazia, opcoes([ocupacao, quadro])).escolha;
    const bloco = blocoDoPreenchimento(escolhas, opcoes([ocupacao, quadro]));
    expect(bloco?.ordemDeOcupacao).toEqual(['A', 'B']);
    expect(bloco?.quadroDeRemanejamento).toEqual(quadro.quadroDeRemanejamento);
    expect(bloco?.quadroDeRemanejamento).not.toBe(quadro.quadroDeRemanejamento);
    expect(bloco).not.toHaveProperty('regraDoMomentoDoRemanejamento');
  });
  it('recusa bloco incompleto ou com regra aberta', () => {
    expect(blocoDoPreenchimento(vazia, opcoes([]))).toBeNull();
    const regras = [ocupacao, regra(TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO, 'aberto', true)];
    expect(
      blocoDoPreenchimento(refazerEscolhas(vazia, opcoes(regras)).escolha, opcoes(regras)),
    ).toBeNull();
  });
});

describe('aviso da regra do momento', () => {
  it('avisa quando há opção e falta uma versão disponível', () => {
    const aviso = 'Escolha a regra do momento do remanejamento. Ela é necessária para publicar.';
    expect(avisoDaRegraDoMomento(null, [momento])).toBe(aviso);
    expect(avisoDaRegraDoMomento(undefined, [momento])).toBe(aviso);
    expect(avisoDaRegraDoMomento({ codigo: 'momento', versao: '2' }, [momento])).toBe(aviso);
    expect(avisoDaRegraDoMomento({ codigo: 'momento', versao: '1' }, [momento])).toBeNull();
    expect(avisoDaRegraDoMomento(null, [])).toBeNull();
  });
});

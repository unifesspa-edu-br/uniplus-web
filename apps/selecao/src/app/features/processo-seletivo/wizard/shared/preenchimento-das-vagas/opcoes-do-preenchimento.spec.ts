import { TipoRegraCodigo, type RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { opcoesDoPreenchimento } from './opcoes-do-preenchimento';

function regra(
  tipo: TipoRegraCodigo,
  codigo: string,
  ordem: readonly string[] | null,
): RegraCatalogoDto {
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
    ordemDeOcupacao: ordem,
    quadroDeRemanejamento:
      ordem?.map((modalidadeCodigo) => ({ modalidadeCodigo, destinos: [] })) ?? null,
  };
}

describe('opções do preenchimento', () => {
  const ocupacao = TipoRegraCodigo.REGRA_OCUPACAO_VAGAS;
  const quadro = TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO;
  const momento = TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO;
  const regras = [
    regra(ocupacao, 'igual', ['B', 'A']),
    regra(ocupacao, 'outra', ['A']),
    regra(ocupacao, 'aberta', null),
    regra(quadro, 'quadro', ['A', 'B']),
    regra(quadro, 'aberto', null),
    regra(momento, 'momento', null),
  ];
  it('aceita regras fechadas com o mesmo conjunto e todos os momentos', () => {
    const opcoes = opcoesDoPreenchimento({ regras, conjunto: ['A', 'B'], temOfertaAberta: false });
    expect(opcoes.ocupacao.map((r) => r.codigo)).toEqual(['igual']);
    expect(opcoes.quadro.map((r) => r.codigo)).toEqual(['quadro']);
    expect(opcoes.momento.map((r) => r.codigo)).toEqual(['momento']);
  });
  it('inclui regras abertas quando há oferta aberta preservando a ordem', () => {
    const opcoes = opcoesDoPreenchimento({ regras, conjunto: ['A', 'B'], temOfertaAberta: true });
    expect(opcoes.ocupacao.map((r) => r.codigo)).toEqual(['igual', 'aberta']);
    expect(opcoes.quadro.map((r) => r.codigo)).toEqual(['quadro', 'aberto']);
  });
});

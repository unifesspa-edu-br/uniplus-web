import { describe, expect, it } from 'vitest';
import { ofertaComCitacoes } from './oferta-com-citacoes';
import type { DadoDoCatalogo } from './dados-escolhiveis';

const dado: DadoDoCatalogo = {
  codigo: 'MODALIDADE',
  nome: 'Modalidade',
  binding: 'REGRA_DE_CALCULO:MODALIDADE',
  dominio: { codigo: 'OPCAO', rotulo: 'Opção' },
  operadoresAdmitidos: [{ codigo: 'IGUAL', rotulo: 'é' }],
};
const citacoes = [
  { dado: dado.codigo, valores: ['AC', ''] },
  { dado: dado.codigo, valores: ['AC', 'LB'] },
];
const opcoes = {
  dominios: new Map<string, readonly string[]>(),
  omitidos: [],
  comMunicipios: false,
};

describe('oferta com citações', () => {
  it('preserva valores antigos sem oferecê-los em condições novas', () => {
    const [resultado] = ofertaComCitacoes([dado], new Set([dado.codigo]), citacoes, opcoes);
    expect(resultado.valores).toEqual(['AC', 'LB']);
    expect(resultado.soSeMantemOndeJaCitado).toBe('DOMINIO_DINAMICO_VAZIO');
  });
  it('usa a oferta atual e conserva o motivo de proteção', () => {
    const dominios = new Map([[dado.codigo, ['ATUAL']]]);
    const [resultado] = ofertaComCitacoes(
      [{ ...dado, protecaoAprovada: false }],
      new Set([dado.codigo]),
      citacoes,
      { ...opcoes, dominios },
    );
    expect(resultado.valores).toEqual(['ATUAL', 'AC', 'LB']);
    expect(resultado.soSeMantemOndeJaCitado).toBe('PROTECAO_PENDENTE');
  });
  it.each([false, true])(
    'preserva valor citado fora do alcance com domínio estático %s',
    (estatico) => {
      const catalogado = estatico ? { ...dado, valoresDominio: ['LB'] } : dado;
      const dominios = new Map([[dado.codigo, ['LB']]]);
      const [resultado] = ofertaComCitacoes([catalogado], new Set(), citacoes.slice(0, 1), {
        ...opcoes,
        dominios,
      });
      expect(resultado.valores).toEqual(['LB', 'AC']);
      expect(resultado.soSeMantemOndeJaCitado).toBe('FORA_DO_ALCANCE');
      expect(ofertaComCitacoes([catalogado], new Set(), [], { ...opcoes, dominios })).toEqual([]);
    },
  );
});

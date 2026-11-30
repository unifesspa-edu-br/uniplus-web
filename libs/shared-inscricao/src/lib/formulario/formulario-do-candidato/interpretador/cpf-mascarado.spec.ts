import { grupoDasRegras, itemDasRegras } from '../formularios-de-exemplo.testing';
import { interpretarFormulario } from './interpretador';
import type { RegrasDoFormulario, SimulacaoDoFormulario } from './regras-do-formulario';

const MASCARA = '***.999.999-**';
const REGRAS: RegrasDoFormulario = {
  paginas: [
    {
      codigo: 'DADOS',
      itens: [itemDasRegras('DOCUMENTO', { formato: 'CPF' })],
      grupos: [grupoDasRegras('FAMILIA', [itemDasRegras('DOCUMENTO_MEMBRO', { formato: 'CPF' })])],
    },
  ],
};
const respostas = (valor: string, id = 'membro'): SimulacaoDoFormulario => ({
  respostas: { DOCUMENTO: valor },
  grupos: { FAMILIA: [{ id, respostas: { DOCUMENTO_MEMBRO: valor } }] },
});

function violacoes(atual: SimulacaoDoFormulario, gravada: SimulacaoDoFormulario | null) {
  const resultado = interpretarFormulario(REGRAS, atual, new Set(), gravada);
  if (!resultado.valida) throw new Error('Regras inválidas');
  return [
    resultado.avaliacao.campos[0].regras.restricoesVioladas,
    resultado.avaliacao.grupos[0].ocorrencias.lista[0].campos[0].regras.restricoesVioladas,
  ];
}

const membro = (id: string, valor: string) => ({ id, respostas: { DOCUMENTO_MEMBRO: valor } });

function violacoesDosMembros(atual: SimulacaoDoFormulario, gravada: SimulacaoDoFormulario) {
  const resultado = interpretarFormulario(REGRAS, atual, new Set(), gravada);
  if (!resultado.valida) throw new Error('Regras inválidas');
  return resultado.avaliacao.grupos[0].ocorrencias.lista.map(
    (ocorrencia) => ocorrencia.campos[0].regras.restricoesVioladas,
  );
}

describe('CPF mascarado da inscrição gravada', () => {
  it('aceita a máscara original no campo e na ocorrência', () => {
    expect(violacoes(respostas(MASCARA), respostas(MASCARA))).toEqual([[], []]);
  });
  it('mantém outras restrições do campo ao preservar a máscara', () => {
    const item = itemDasRegras('DOCUMENTO', {
      formato: 'CPF',
      restricoes: [{ tipo: 'TAMANHO_TEXTO', maximo: 5 }],
    });
    const regras = { paginas: [{ codigo: 'DADOS', itens: [item], grupos: [] }] };
    const resultado = interpretarFormulario(
      regras,
      respostas(MASCARA),
      new Set(),
      respostas(MASCARA),
    );
    if (!resultado.valida) throw new Error('Regras inválidas');
    expect(resultado.avaliacao.campos[0].regras.restricoesVioladas).toEqual(['TAMANHO_TEXTO']);
  });
  it('valida o valor alterado normalmente', () => {
    expect(violacoes(respostas('123'), respostas(MASCARA))).toEqual([
      ['FORMATO_TEXTO'],
      ['FORMATO_TEXTO'],
    ]);
  });
  it('não aceita máscara de outra ocorrência nem uma máscara digitada', () => {
    expect(violacoes(respostas(MASCARA, 'nova'), respostas(MASCARA))).toEqual([
      [],
      ['FORMATO_TEXTO'],
    ]);
    expect(violacoes(respostas(MASCARA), null)).toEqual([['FORMATO_TEXTO'], ['FORMATO_TEXTO']]);
  });
  it('compara as máscaras pelo ID após reordenar e incluir', () => {
    const primeiro = membro('primeiro', '***.111.222-**');
    const segundo = membro('segundo', '***.333.444-**');
    const gravada = { grupos: { FAMILIA: [primeiro, segundo] } };
    const atual = {
      grupos: { FAMILIA: [segundo, primeiro, membro('novo', primeiro.respostas.DOCUMENTO_MEMBRO)] },
    };
    expect(violacoesDosMembros(atual, gravada)).toEqual([[], [], ['FORMATO_TEXTO']]);
  });
  it('compara as máscaras pelo ID após remover', () => {
    const primeiro = membro('primeiro', '***.111.222-**');
    const segundo = membro('segundo', '***.333.444-**');
    const gravada = { grupos: { FAMILIA: [primeiro, segundo] } };
    const atual = {
      grupos: { FAMILIA: [segundo, membro('novo', primeiro.respostas.DOCUMENTO_MEMBRO)] },
    };
    expect(violacoesDosMembros(atual, gravada)).toEqual([[], ['FORMATO_TEXTO']]);
  });
});

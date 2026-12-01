import { describe, expect, it } from 'vitest';

import { apresentacaoDasRegras } from './apresentacao-das-regras';
import type { ItemDasRegras, RegrasDoFormulario } from './interpretador/regras-do-formulario';

const SEMPRE = { obrigatoriedade: { tipo: 'SEMPRE' } };

const item = (dadoCodigo: string, extra: Partial<ItemDasRegras> = {}): ItemDasRegras => ({
  dadoCodigo,
  regras: SEMPRE,
  ...extra,
});

const regrasCom = (itens: readonly ItemDasRegras[]): RegrasDoFormulario => ({
  paginas: [{ codigo: 'DADOS', itens }],
  termos: [{ codigo: 'VERACIDADE', regras: SEMPRE }],
});

const campo = (dado: string, itens: readonly ItemDasRegras[]) =>
  apresentacaoDasRegras(regrasCom(itens), null).coleta.itens.find((c) => c.dadoCodigo === dado);

const campoEsperado = (codigo: string, formato: { codigo: string } | null) => ({
  dadoCodigo: codigo,
  ordem: 0,
  apresentacao: {
    rotulo: codigo,
    tipoDeCampo: { codigo: 'TEXTO' },
    ajuda: null,
    pedirConfirmacao: false,
  },
  valoresSelecionaveis: null,
  formato,
});

const PAGINAS_ESPERADAS = [
  {
    codigo: 'DADOS',
    codigoNasRegras: 'DADOS',
    ordem: 0,
    tipo: { codigo: 'SECAO' },
    apresentacao: { titulo: 'DADOS', descricao: null, aviso: null },
  },
  {
    codigo: 'REVISAO_E_ACEITE',
    codigoNasRegras: null,
    ordem: 1,
    tipo: { codigo: 'BLOCO' },
    bloco: { codigo: 'REVISAO_E_ACEITE' },
    apresentacao: { titulo: 'Revisão e aceite', descricao: null, aviso: null },
  },
];

describe('apresentacaoDasRegras', () => {
  it('monta o tipo do campo e o formato só com o código, sem rótulo', () => {
    const telefone = campo('CELULAR', [item('CELULAR', { formato: 'TELEFONE' })]);

    expect(telefone).toEqual(campoEsperado('CELULAR', { codigo: 'TELEFONE' }));
  });

  it('o campo sem formato fica sem formato', () => {
    expect(campo('NOME', [item('NOME')])).toEqual(campoEsperado('NOME', null));
  });

  it('as seções saem com o tipo e o bloco só com o código', () => {
    const { paginas } = apresentacaoDasRegras(regrasCom([]), null);

    expect(paginas).toEqual(PAGINAS_ESPERADAS);
  });
});

import { anuncioDaMudancaDeCampos, type CamposDoPasso } from './anuncios-do-formulario';

function passo(chave: string, campos: [string, string][]): CamposDoPasso {
  return { chave, campos: new Map(campos), obrigatorios: new Set() };
}

describe('anuncioDaMudancaDeCampos', () => {
  const dados = passo('DADOS', [['NOME', 'Nome']]);

  it('não diz nada na primeira montagem do passo', () => {
    expect(anuncioDaMudancaDeCampos(dados, undefined).texto).toBe('');
  });

  it('mantém o texto já dito quando o passo é recalculado sem mudar os campos', () => {
    const anterior = { source: dados, value: { texto: 'Apareceu: Nome.', ocorrencia: 1 } };

    expect(anuncioDaMudancaDeCampos(passo('DADOS', [['NOME', 'Nome']]), anterior)).toBe(
      anterior.value,
    );
  });

  it('diz o que apareceu e o que saiu quando os campos mudam', () => {
    const anterior = { source: dados, value: { texto: 'texto velho', ocorrencia: 1 } };

    expect(anuncioDaMudancaDeCampos(passo('DADOS', [['CPF', 'CPF']]), anterior).texto).toBe(
      'Apareceu: CPF. Saiu: Nome.',
    );
  });

  it('esvazia o texto ao trocar de passo', () => {
    const anterior = { source: dados, value: { texto: 'Apareceu: Nome.', ocorrencia: 1 } };

    expect(anuncioDaMudancaDeCampos(passo('ENDERECO', [['CEP', 'CEP']]), anterior).texto).toBe('');
  });
});

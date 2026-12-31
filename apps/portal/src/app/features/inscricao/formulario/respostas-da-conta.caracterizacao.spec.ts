import { describe, expect, it } from 'vitest';
import {
  type FormularioApresentadoDoProcessoDto,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';

import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  campoColetado,
  comFormulario,
} from './inscricao-do-candidato.testing';
import { avisosDoNomeSocialDaConta, respostasFixasDaConta } from './respostas-da-conta';

/** Fernanda Drumond, persona fictícia do portal de documentação. */
const CPF_DA_PERSONA = '69959836371';
const NOME_DA_PERSONA = 'Fernanda Laura Nicole Drumond';

const formularioQueColeta = (...dados: string[]): FormularioApresentadoDoProcessoDto =>
  comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
    coleta: {
      itens: dados.map((dado, ordem) =>
        campoColetado(dado, dado, TipoDeCampoCodigo.TEXTO, { ordem }),
      ),
      grupos: [],
    },
  });

describe('respostasFixasDaConta: o que a conta fixa e o que o formulário coleta', () => {
  const todos = formularioQueColeta('NOME', 'NOME_SOCIAL', 'CPF');

  it('sem formulário carregado, nada é fixado', () => {
    expect(respostasFixasDaConta({ cpf: CPF_DA_PERSONA }, null)).toEqual({});
  });

  it('sem conta, nada é fixado além do nome social vazio e travado', () => {
    expect(respostasFixasDaConta(null, todos)).toEqual({
      NOME_SOCIAL: { valor: null, exibicao: '' },
    });
  });

  it('fixa o nome civil sem os espaços das pontas', () => {
    const fixas = respostasFixasDaConta({ cpf: '', nomeCivil: `  ${NOME_DA_PERSONA}  ` }, todos);

    expect(fixas['NOME']).toEqual({ valor: NOME_DA_PERSONA, exibicao: NOME_DA_PERSONA });
  });

  it('não fixa o nome civil em branco', () => {
    const fixas = respostasFixasDaConta({ cpf: CPF_DA_PERSONA, nomeCivil: '   ' }, todos);

    expect(fixas).not.toHaveProperty('NOME');
  });

  it('fixa o nome social da conta sem os espaços das pontas', () => {
    const fixas = respostasFixasDaConta({ cpf: '', nomeSocial: ' Fernanda ' }, todos);

    expect(fixas['NOME_SOCIAL']).toEqual({ valor: 'Fernanda', exibicao: 'Fernanda' });
  });

  it('a conta sem nome social fixa o campo vazio, com valor nulo', () => {
    const fixas = respostasFixasDaConta({ cpf: '', nomeSocial: '  ' }, todos);

    expect(fixas['NOME_SOCIAL']).toEqual({ valor: null, exibicao: '' });
  });

  it('fixa o CPF só com dígitos, mascarado e revelável a quem o titulariza', () => {
    const fixas = respostasFixasDaConta({ cpf: '699.598.363-71' }, todos);

    expect(fixas['CPF']).toMatchObject({ valor: CPF_DA_PERSONA, exibicao: '***.598.363-**' });
    expect(fixas['CPF']?.revelavel?.visivel).toBe('598.363');
  });

  it('não fixa o CPF que não é válido', () => {
    expect(respostasFixasDaConta({ cpf: '11111111111' }, todos)).not.toHaveProperty('CPF');
    expect(respostasFixasDaConta({ cpf: '' }, todos)).not.toHaveProperty('CPF');
  });

  it('fixa o número da CIN com o mesmo CPF da conta, quando coletado', () => {
    const fixas = respostasFixasDaConta(
      { cpf: CPF_DA_PERSONA },
      formularioQueColeta('CPF', 'CIN_NUMERO'),
    );
    expect(fixas['CIN_NUMERO']).toEqual(fixas['CPF']);
    expect(respostasFixasDaConta({ cpf: '' }, formularioQueColeta('CIN_NUMERO'))).toEqual({
      CIN_NUMERO: { valor: null, exibicao: '' },
    });
    expect(
      respostasFixasDaConta({ cpf: '11111111111' }, formularioQueColeta('CIN_NUMERO')),
    ).toEqual({ CIN_NUMERO: { valor: null, exibicao: '' } });
  });

  it('só entram as respostas dos dados que o formulário coleta', () => {
    const conta = { cpf: CPF_DA_PERSONA, nomeCivil: NOME_DA_PERSONA, nomeSocial: 'Fernanda' };

    expect(Object.keys(respostasFixasDaConta(conta, formularioQueColeta('CPF')))).toEqual(['CPF']);
    expect(Object.keys(respostasFixasDaConta(conta, formularioQueColeta('NOME')))).toEqual([
      'NOME',
    ]);
    expect(respostasFixasDaConta(conta, formularioQueColeta('DATA_NASCIMENTO'))).toEqual({});
  });
});

/** Os motivos que a API recusa do nome social, com os mesmos textos dela (UNI-REQ-0153). */
const MOTIVO_UMA_SO_PALAVRA =
  'O nome social tem de ter pelo menos duas palavras separadas por espaço. Corrija o nome social em Meu perfil ou responda «Não» à pergunta sobre usar nome social.';
const MOTIVO_IGUAL_AO_CIVIL =
  'O nome social não pode ser igual ao nome civil. Corrija o nome social em Meu perfil ou responda «Não» à pergunta sobre usar nome social.';

describe('avisosDoNomeSocialDaConta: o motivo que a conta dá ao nome social escolhido', () => {
  /** A conta como o portal a lê: o nome social e o civil, com o que importa ao cenário. */
  const contaCom = (nomeSocial: string, nomeCivil?: string) => ({
    cpf: CPF_DA_PERSONA,
    nomeCivil,
    nomeSocial,
  });

  it('o nome social de uma só palavra dá o motivo, com as duas saídas', () => {
    expect(avisosDoNomeSocialDaConta(contaCom('Dandara'), true)).toEqual([MOTIVO_UMA_SO_PALAVRA]);
  });

  it('o hífen não separa palavras: «Ana-Clara» é uma palavra só', () => {
    expect(avisosDoNomeSocialDaConta(contaCom('Ana-Clara'), true)).toEqual([MOTIVO_UMA_SO_PALAVRA]);
  });

  it('espaços repetidos contam como um: dois espaços não enganam a contagem de palavras', () => {
    expect(avisosDoNomeSocialDaConta(contaCom('Dandara  Plans'), true)).toEqual([]);
  });

  it('espaços repetidos não enganam a comparação com o nome civil', () => {
    expect(avisosDoNomeSocialDaConta(contaCom('Ana  Silva', 'Ana Silva'), true)).toEqual([
      MOTIVO_IGUAL_AO_CIVIL,
    ]);
  });

  it('maiúsculas e minúsculas não diferenciam o nome social do civil', () => {
    expect(
      avisosDoNomeSocialDaConta(contaCom('FERNANDA DRUMOND', 'fernanda drumond'), true),
    ).toEqual([MOTIVO_IGUAL_AO_CIVIL]);
  });

  it('a diferença só de acento vale: o nome social não é igual ao civil', () => {
    expect(avisosDoNomeSocialDaConta(contaCom('João Silva', 'Joao Silva'), true)).toEqual([]);
  });

  it('os dois motivos valem ao mesmo tempo, na ordem da API', () => {
    expect(avisosDoNomeSocialDaConta(contaCom('Ana-Clara', 'Ana-Clara'), true)).toEqual([
      MOTIVO_UMA_SO_PALAVRA,
      MOTIVO_IGUAL_AO_CIVIL,
    ]);
  });

  it('com a resposta «Não», nenhum motivo', () => {
    expect(avisosDoNomeSocialDaConta(contaCom('Dandara'), false)).toEqual([]);
  });

  it('sem resposta à pergunta, nenhum motivo', () => {
    expect(avisosDoNomeSocialDaConta(contaCom('Dandara'), undefined)).toEqual([]);
  });

  it('sem nome social na conta, nenhum motivo: a orientação já está no campo', () => {
    expect(avisosDoNomeSocialDaConta(contaCom(''), true)).toEqual([]);
    expect(avisosDoNomeSocialDaConta(null, true)).toEqual([]);
  });

  it('o nome social de duas palavras que não é o civil não tem motivo', () => {
    expect(avisosDoNomeSocialDaConta(contaCom('Ariel Drumond', 'Fernanda Drumond'), true)).toEqual(
      [],
    );
  });
});

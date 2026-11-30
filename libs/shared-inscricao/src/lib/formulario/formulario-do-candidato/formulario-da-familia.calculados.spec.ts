import { interpretarFormulario } from './interpretador/interpretador';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_COM_GRUPO_DA_FAMILIA,
  campoApresentado,
  grupoDasRegras,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

const NASCIMENTO = 'DATA_NASCIMENTO_MEMBRO_FAMILIA';
const MAIORIDADE = 'MAIOR_IDADE_MEMBRO_FAMILIA';
const GRUPO = FORMULARIO_COM_GRUPO_DA_FAMILIA.coleta.grupos[0];
const FORMULARIO = {
  ...FORMULARIO_COM_GRUPO_DA_FAMILIA,
  coleta: {
    itens: [],
    grupos: [
      {
        ...GRUPO,
        subitens: [
          campoApresentado(NASCIMENTO, 'Data de nascimento', 'DATA'),
          campoApresentado('RENDA', 'Renda', 'NUMERO'),
        ],
      },
    ],
  },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        grupos: [
          grupoDasRegras('FAMILIA', [
            itemDasRegras(NASCIMENTO),
            itemDasRegras('RENDA', {
              exibicao: [[{ dado: MAIORIDADE, operador: 'IGUAL', valor: 'true' }]],
            }),
          ]),
        ],
      },
    ],
  },
};

describe('composição familiar', () => {
  it('maioridade é calculada, não perguntada', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(FORMULARIO);
    cenario.clicar(cenario.botao('Acrescentar'));

    expect(tela.textContent).toContain('Data de nascimento');
    expect(tela.textContent).not.toMatch(/maior de idade|maioridade|idade/i);
    expect(tela.querySelector('[name="IDADE_MEMBRO_FAMILIA"]')).toBeNull();
    expect(tela.querySelector('[name="MAIOR_IDADE_MEMBRO_FAMILIA"]')).toBeNull();
  });
});

const PARENTESCO = 'PARENTESCO_MEMBRO_FAMILIA';
const OCORRENCIAS = { minimo: 1, maximo: 2, incluiCandidato: true };
const FORMULARIO_DA_CANDIDATA = {
  ...FORMULARIO,
  pressupostos: {
    dados: [],
    datasDeReferenciaDosDados: [{ dado: MAIORIDADE, data: '2027-03-10' }],
  },
  coleta: {
    itens: [],
    grupos: [
      {
        ...GRUPO,
        ocorrencias: OCORRENCIAS,
        subitens: [
          campoApresentado(PARENTESCO, 'Parentesco', 'ESCOLHA_UNICA'),
          campoApresentado(NASCIMENTO, 'Data de nascimento', 'DATA'),
          campoApresentado('RENDA', 'Renda', 'NUMERO'),
        ],
      },
    ],
  },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        grupos: [
          grupoDasRegras(
            'FAMILIA',
            [
              itemDasRegras(PARENTESCO),
              itemDasRegras(NASCIMENTO),
              itemDasRegras('RENDA', {
                exibicao: [[{ dado: MAIORIDADE, operador: 'IGUAL', valor: true }]],
              }),
            ],
            { ocorrencias: OCORRENCIAS },
          ),
        ],
      },
    ],
  },
};

it('usa o nascimento da candidata sem pedi-lo de novo nem deixar pendência', () => {
  const cenario = CenarioDoFormularioDoCandidato.preparar();
  const inicial = {
    grupos: { FAMILIA: [{ id: 'f1', respostas: { [PARENTESCO]: 'PROPRIO_CANDIDATO', RENDA: 1 } }] },
  };
  const tela = cenario.montar(FORMULARIO_DA_CANDIDATA, {
    inicial,
    pressupostos: { DATA_NASCIMENTO: '2009-03-10' },
    exigirSecaoValida: true,
  });
  expect(tela.textContent).not.toContain('Data de nascimento');
  expect(tela.textContent).toContain('Renda');
  cenario.clicar(cenario.botao('Concluir'));
  expect(tela.textContent).not.toMatch(/a corrigir/i);
});

it('resolve a ocorrência da candidata sem resposta de nascimento do membro', () => {
  const resultado = interpretarFormulario(FORMULARIO_DA_CANDIDATA.regras, {
    pressupostos: { DATA_NASCIMENTO: '2009-03-10' },
    datasDeReferenciaDosDados: FORMULARIO_DA_CANDIDATA.pressupostos.datasDeReferenciaDosDados,
    grupos: { FAMILIA: [{ id: 'f1', respostas: { [PARENTESCO]: 'PROPRIO_CANDIDATO', RENDA: 1 } }] },
  });
  if (!resultado.valida) throw new Error(resultado.erro.mensagem);
  expect(resultado.avaliacao.grupos[0].ocorrencias.lista[0].estado).toBe('RESOLVIDO');
});

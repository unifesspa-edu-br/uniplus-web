import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_COM_GRUPO_DA_FAMILIA,
  campoApresentado,
  grupoDasRegras,
  itemDasRegras,
} from './formularios-de-exemplo.testing';
import { PermissaoDeEdicao } from './permissao-de-edicao';

const NASCIMENTO = 'DATA_NASCIMENTO_MEMBRO_FAMILIA';
const MAIORIDADE = 'MAIOR_IDADE_MEMBRO_FAMILIA';
const FORMULARIO = {
  ...FORMULARIO_COM_GRUPO_DA_FAMILIA,
  pressupostos: {
    dados: [],
    datasDeReferenciaDosDados: [{ dado: MAIORIDADE, data: '2027-03-10' }],
  },
  coleta: {
    itens: [],
    grupos: [
      {
        ...FORMULARIO_COM_GRUPO_DA_FAMILIA.coleta.grupos[0],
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
              exibicao: [[{ dado: MAIORIDADE, operador: 'IGUAL', valor: true }]],
            }),
          ]),
        ],
      },
    ],
  },
};

it('mostra e oculta a renda conforme a maioridade ao alterar o nascimento', () => {
  const cenario = CenarioDoFormularioDoCandidato.preparar();
  const tela = cenario.montar(FORMULARIO);
  cenario.clicar(cenario.botao('Acrescentar'));
  const nascimento = tela.querySelector<HTMLInputElement>('input[type="date"]');
  if (!nascimento) throw new Error('Campo de nascimento não encontrado');
  const renda = () =>
    [...tela.querySelectorAll('label')].some((label) => label.textContent?.trim() === 'Renda');
  cenario.digitar(nascimento, '2009-03-11');
  expect(renda()).toBe(false);
  cenario.digitar(nascimento, '2009-03-10');
  expect(renda()).toBe(true);
  cenario.digitar(nascimento, '2009-03-11');
  expect(renda()).toBe(false);
});

it('a data de amanhã continua recusada no campo', () => {
  const cenario = CenarioDoFormularioDoCandidato.preparar();
  const comLimite = {
    ...FORMULARIO,
    regras: {
      paginas: [
        {
          codigo: CODIGO_DA_SECAO_DE_DADOS,
          grupos: [
            grupoDasRegras('FAMILIA', [
              itemDasRegras(NASCIMENTO, {
                restricoes: [
                  {
                    tipo: 'FAIXA_DE_DATA',
                    dataMinima: { ancora: 'ENVIO', anos: -120, dias: 0 },
                    dataMaxima: { ancora: 'ENVIO', anos: 0, dias: 0 },
                  },
                ],
              }),
              itemDasRegras('RENDA', {
                exibicao: [[{ dado: MAIORIDADE, operador: 'IGUAL', valor: true }]],
              }),
            ]),
          ],
        },
      ],
    },
  };
  const tela = cenario.montar(comLimite, {
    envio: { instante: '2027-04-01T15:00:00Z', fuso: 'America/Belem' },
  });
  cenario.clicar(cenario.botao('Acrescentar'));
  const nascimento = tela.querySelector<HTMLInputElement>('input[type="date"]');
  if (!nascimento) throw new Error('Campo de nascimento não encontrado');

  cenario.digitar(nascimento, '2027-04-02');
  cenario.clicar(cenario.botao('Concluir a seção'));

  expect(tela.querySelector('.field__error')?.textContent).toContain('01/04/2027');
  expect(tela.textContent).not.toContain('Renda');
});

function formularioSemReferencia(opcionais: readonly string[]) {
  const grupo = FORMULARIO.coleta.grupos[0];
  const subitens = [
    ...grupo.subitens,
    ...opcionais.map((codigo) => campoApresentado(codigo, 'Apelido', 'TEXTO')),
  ];
  const itens = [
    itemDasRegras(NASCIMENTO),
    itemDasRegras('RENDA', { exibicao: [[{ dado: MAIORIDADE, operador: 'IGUAL', valor: true }]] }),
    ...opcionais.map((codigo) => itemDasRegras(codigo, { obrigatoriedade: { tipo: 'NUNCA' } })),
  ];
  return {
    ...FORMULARIO,
    pressupostos: { dados: [], datasDeReferenciaDosDados: [] },
    coleta: { itens: [], grupos: [{ ...grupo, subitens }] },
    regras: {
      paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, grupos: [grupoDasRegras('FAMILIA', itens)] }],
    },
  };
}

it.each([
  { caso: 'sem outra pergunta', opcionais: [] },
  { caso: 'com um opcional em branco', opcionais: ['APELIDO'] },
])('sem pergunta que explique a pendência, o grupo diz de quem é: $caso', ({ opcionais }) => {
  const cenario = CenarioDoFormularioDoCandidato.preparar();
  const tela = cenario.montar(formularioSemReferencia(opcionais));
  cenario.clicar(cenario.botao('Acrescentar'));
  const nascimento = tela.querySelector<HTMLInputElement>('input[type="date"]');
  if (!nascimento) throw new Error('Campo de nascimento não encontrado');

  cenario.digitar(nascimento, '2009-03-10');
  cenario.clicar(cenario.botao('Concluir a seção'));

  expect(tela.querySelector('.field__error')?.textContent).toContain(
    'Integrante 1: não foi possível avaliar os dados.',
  );
});

it('com um dado pedido dentro do grupo só para leitura, ainda diz de quem é a pendência', () => {
  const cenario = CenarioDoFormularioDoCandidato.preparar();
  const tela = cenario.montar(formularioSemReferencia([]), {
    inicial: { grupos: { FAMILIA: [{ id: 'f1', respostas: { [NASCIMENTO]: '2009-03-10' } }] } },
    permissao: new PermissaoDeEdicao(
      new Set(['FAMILIA.f1.RENDA']),
      'Seu cadastro está em análise.',
    ),
  });

  cenario.clicar(cenario.botao('Concluir a seção'));

  expect(tela.querySelector('.field__error')?.textContent).toContain(
    'Integrante 1: não foi possível avaliar os dados.',
  );
});

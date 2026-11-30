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

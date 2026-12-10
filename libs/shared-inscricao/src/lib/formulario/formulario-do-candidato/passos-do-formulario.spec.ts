import { interpretarFormulario } from './interpretador/interpretador';
import { passosDo } from './passos-do-formulario';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  apresentacaoDaPagina,
  campoApresentado,
  FORMULARIO_DE_DUAS_SECOES,
  grupoDasRegras,
  itemDasRegras,
} from './formularios-de-exemplo.testing';
import type { FormularioDoCandidato } from './formulario-do-candidato.model';

const FORMULARIO_COM_PASSO_CONDICIONAL: FormularioDoCandidato = {
  ...FORMULARIO_DE_DUAS_SECOES,
  paginas: [
    FORMULARIO_DE_DUAS_SECOES.paginas[0],
    FORMULARIO_DE_DUAS_SECOES.paginas[1],
    {
      codigo: 'FIM',
      codigoNasRegras: 'Inscricao:FIM',
      ordem: 2,
      tipo: { codigo: 'SECAO' },
      apresentacao: apresentacaoDaPagina('Fim'),
    },
  ],
  coleta: {
    itens: [
      campoApresentado('TIPO', 'Tipo', 'ESCOLHA_UNICA', {
        valoresSelecionaveis: [
          { codigo: 'SIM', descricao: 'Sim', ordem: 0 },
          { codigo: 'NAO', descricao: 'Não', ordem: 1 },
          { codigo: 'NENHUM', descricao: 'Nenhum', ordem: 2 },
        ],
      }),
      campoApresentado('LAUDO', 'Laudo', 'TEXTO', { ordem: 1 }),
      campoApresentado('DETALHE', 'Detalhe', 'TEXTO', { ordem: 2 }),
      campoApresentado('FIM_DADO', 'Último dado', 'TEXTO', { ordem: 3 }),
    ],
    grupos: [],
  },
  regras: {
    paginas: [
      {
        codigo: 'Inscricao:CONTATO',
        itens: [itemDasRegras('TIPO')],
      },
      {
        codigo: 'Inscricao:NOME',
        itens: [
          itemDasRegras('LAUDO', {
            exibicao: [[{ dado: 'TIPO', operador: 'IGUAL', valor: 'SIM' }]],
          }),
          itemDasRegras('DETALHE', {
            exibicao: [[{ dado: 'TIPO', operador: 'IGUAL', valor: 'NAO' }]],
          }),
        ],
      },
      { codigo: 'Inscricao:FIM', itens: [itemDasRegras('FIM_DADO')] },
    ],
  },
};

function paginaDasRegras(indice: number) {
  const pagina = FORMULARIO_COM_PASSO_CONDICIONAL.regras.paginas?.[indice];
  if (!pagina) throw new Error(`Página de regras ${indice} ausente no cenário de teste`);
  return pagina;
}

function passos(respostas: Readonly<Record<string, string>>) {
  const resultado = interpretarFormulario(FORMULARIO_COM_PASSO_CONDICIONAL.regras, { respostas });
  if (!resultado.valida) throw new Error('Regras de teste inválidas');
  return passosDo(FORMULARIO_COM_PASSO_CONDICIONAL, resultado.avaliacao);
}

describe('passosDo', () => {
  it('omite um passo cujas perguntas estão todas ocultas e recoloca na posição original quando voltam', () => {
    expect(passos({ TIPO: 'NENHUM' }).map((passo) => passo.titulo)).toEqual(['Contato', 'Fim']);
    expect(passos({ TIPO: 'SIM' }).map((passo) => passo.titulo)).toEqual([
      'Contato',
      'Nome',
      'Fim',
    ]);
  });

  it('mantém o passo quando ao menos uma pergunta está visível', () => {
    expect(passos({ TIPO: 'NAO' }).find((passo) => passo.titulo === 'Nome')?.campos).toHaveLength(
      1,
    );
  });

  it('omite e restaura um passo que contém somente um grupo condicionado', () => {
    const formulario: FormularioDoCandidato = {
      ...FORMULARIO_COM_PASSO_CONDICIONAL,
      coleta: {
        itens: [
          FORMULARIO_COM_PASSO_CONDICIONAL.coleta.itens[0],
          FORMULARIO_COM_PASSO_CONDICIONAL.coleta.itens[3],
        ],
        grupos: [
          {
            codigo: 'FAMILIA',
            ordem: 0,
            rotulo: 'Integrante',
            ocorrencias: { minimo: 1, maximo: 2, incluiCandidato: false },
            subitens: [campoApresentado('MEMBRO', 'Nome', 'TEXTO')],
          },
        ],
      },
      regras: {
        paginas: [
          paginaDasRegras(0),
          {
            codigo: 'Inscricao:NOME',
            grupos: [
              grupoDasRegras('FAMILIA', [itemDasRegras('MEMBRO')], {
                regras: {
                  obrigatoriedade: { tipo: 'SEMPRE' },
                  exibicao: [[{ dado: 'TIPO', operador: 'IGUAL', valor: 'SIM' }]],
                },
              }),
            ],
          },
          paginaDasRegras(2),
        ],
      },
    };
    const avaliar = (tipo: string) => {
      const resultado = interpretarFormulario(formulario.regras, { respostas: { TIPO: tipo } });
      if (!resultado.valida) throw new Error('Regras de teste inválidas');
      return passosDo(formulario, resultado.avaliacao).map((passo) => passo.titulo);
    };

    expect(avaliar('NAO')).toEqual(['Contato', 'Fim']);
    expect(avaliar('SIM')).toEqual(['Contato', 'Nome', 'Fim']);
  });

  it('mantém blocos do sistema mesmo sem perguntas', () => {
    const formulario: FormularioDoCandidato = {
      ...FORMULARIO_COM_PASSO_CONDICIONAL,
      paginas: [
        ...FORMULARIO_COM_PASSO_CONDICIONAL.paginas,
        {
          codigo: 'ACEITE',
          codigoNasRegras: null,
          ordem: 3,
          tipo: { codigo: 'BLOCO' },
          bloco: { codigo: 'ACEITE' },
          apresentacao: apresentacaoDaPagina('Aceite'),
        },
      ],
    };
    const resultado = interpretarFormulario(formulario.regras, { respostas: { TIPO: 'NENHUM' } });
    if (!resultado.valida) throw new Error('Regras de teste inválidas');
    expect(passosDo(formulario, resultado.avaliacao).map((passo) => passo.titulo)).toContain(
      'Aceite',
    );
  });
});

describe('navegação com passos condicionais', () => {
  let cenario: CenarioDoFormularioDoCandidato;

  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  it('conta e navega apenas pelos passos com conteúdo visível, atualizando quando a resposta muda', () => {
    const tela = cenario.montar(FORMULARIO_COM_PASSO_CONDICIONAL);
    cenario.clicar(cenario.opcao('Não'));

    expect(tela.querySelector('nav')?.textContent).toContain('Nome');
    expect(tela.querySelector('h3')?.textContent).toContain('seção 1 de 3');
    cenario.clicar(cenario.botao('Avançar para'));
    expect(tela.querySelector('h3')?.textContent).toContain('seção 2 de 3');
    expect(tela.textContent).toContain('Detalhe');

    cenario.clicar(cenario.botao('Voltar para'));
    cenario.clicar(cenario.opcao('Nenhum'));
    expect(tela.querySelector('nav')?.textContent).not.toContain('Nome');
    cenario.clicar(cenario.botao('Avançar para'));
    expect(tela.querySelector('h3')?.textContent).toContain('seção 2 de 2');
    expect(tela.textContent).toContain('Último dado');

    cenario.clicar(cenario.botao('Voltar para'));
    cenario.clicar(cenario.opcao('Sim'));
    expect(tela.querySelector('nav')?.textContent).toContain('Nome');
    cenario.clicar(cenario.botao('Avançar para'));
    expect(tela.querySelector('h3')?.textContent).toContain('seção 2 de 3');
    expect(tela.textContent).toContain('Laudo');
  });
});

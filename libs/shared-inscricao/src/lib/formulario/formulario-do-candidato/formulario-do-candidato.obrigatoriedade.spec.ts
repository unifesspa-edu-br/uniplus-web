import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

const opcoes = Array.from({ length: 7 }, (_, ordem) => ({
  codigo: `OPCAO_${ordem}`,
  descricao: `Opção ${ordem}`,
  ordem,
}));

function formulario(tipo: string, obrigatorio: boolean, confirmacao = false, lista = false) {
  const campo = campoApresentado('CAMPO', 'Campo', tipo, {
    pedirConfirmacao: confirmacao,
    valoresSelecionaveis: lista ? opcoes : [],
  });
  const regra = itemDasRegras('CAMPO', {
    obrigatoriedade: { tipo: obrigatorio ? 'SEMPRE' : 'NUNCA' },
  });
  return {
    ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
    coleta: { itens: [campo], grupos: [] },
    regras: { paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [regra] }] },
  };
}

const base = formulario('TEXTO', false);
const formularioCondicional = {
  ...base,
  coleta: {
    ...base.coleta,
    itens: [campoApresentado('DECISAO', 'Decisão', 'SIM_OU_NAO'), ...base.coleta.itens],
  },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        itens: [
          itemDasRegras('DECISAO'),
          itemDasRegras('CAMPO', {
            obrigatoriedade: {
              tipo: 'QUANDO',
              predicado: [[{ dado: 'DECISAO', operador: 'IGUAL', valor: true }]],
            },
          }),
        ],
      },
    ],
  },
};

function conferir(controle: Element, obrigatorio: boolean, nativo = true): void {
  expect(controle.getAttribute('aria-required')).toBe(obrigatorio ? 'true' : null);
  if (nativo) expect(controle.hasAttribute('required')).toBe(obrigatorio);
}

describe('Obrigatoriedade anunciada no formulário', () => {
  let cenario: CenarioDoFormularioDoCandidato;
  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  it.each(['TEXTO', 'NUMERO', 'DATA', 'ESCOLHA_UNICA'])(
    'anuncia o controle %s somente quando obrigatório',
    (tipo) => {
      const obrigatorio = cenario.montar(formulario(tipo, true));
      conferir(obrigatorio.querySelector('input') as HTMLInputElement, true);
      cenario.fixture.destroy();
      const opcional = cenario.montar(formulario(tipo, false));
      conferir(opcional.querySelector('input') as HTMLInputElement, false);
    },
  );

  it('anuncia a lista suspensa somente quando obrigatória', () => {
    const obrigatorio = cenario.montar(formulario('ESCOLHA_UNICA', true, false, true));
    conferir(obrigatorio.querySelector('select') as HTMLSelectElement, true);
    cenario.fixture.destroy();
    const opcional = cenario.montar(formulario('ESCOLHA_UNICA', false, false, true));
    conferir(opcional.querySelector('select') as HTMLSelectElement, false);
  });

  it('anuncia o município somente quando obrigatório', () => {
    const obrigatorio = cenario.montar(formulario('MUNICIPIO', true));
    conferir(
      obrigatorio.querySelector('ui-valor-de-municipio input') as HTMLInputElement,
      true,
      false,
    );
    cenario.fixture.destroy();
    const opcional = cenario.montar(formulario('MUNICIPIO', false));
    conferir(
      opcional.querySelector('ui-valor-de-municipio input') as HTMLInputElement,
      false,
      false,
    );
  });

  it('exige confirmação quando o campo é obrigatório ou tem resposta', () => {
    const tela = cenario.montar(formulario('TEXTO', false, true));
    const principal = tela.querySelector('input:not([id$="-confirmacao"])') as HTMLInputElement;
    const confirmacao = tela.querySelector('input[id$="-confirmacao"]') as HTMLInputElement;
    conferir(confirmacao, false);
    cenario.digitar(principal, 'Resposta fictícia');
    conferir(confirmacao, true);
    cenario.digitar(principal, '');
    conferir(confirmacao, false);
    cenario.fixture.destroy();
    const obrigatorio = cenario.montar(formulario('TEXTO', true, true));
    conferir(obrigatorio.querySelector('input[id$="-confirmacao"]') as HTMLInputElement, true);
  });

  it('acompanha a resposta anterior que altera a obrigatoriedade', () => {
    const tela = cenario.montar(formularioCondicional);
    const campo = tela.querySelector('[data-campo="CAMPO"] input') as HTMLInputElement;
    conferir(campo, false);
    cenario.clicar(cenario.opcao('Sim'));
    conferir(campo, true);
    cenario.clicar(cenario.opcao('Não'));
    conferir(campo, false);
  });
});

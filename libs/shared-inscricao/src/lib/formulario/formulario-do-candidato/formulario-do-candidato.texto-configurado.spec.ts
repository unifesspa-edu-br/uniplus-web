import { beforeEach, describe, expect, it } from 'vitest';

import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  FORMULARIO_DE_DUAS_SECOES,
  apresentacaoDaPagina,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

const DESCRICAO = 'Primeiro parágrafo.\n\nSegundo parágrafo.';
const AVISO = 'Atenção:\n<b>leia</b> o edital.';

const [contato, ...demais] = FORMULARIO_DE_DUAS_SECOES.paginas;
const COM_TEXTO_EM_PARAGRAFOS = {
  ...FORMULARIO_DE_DUAS_SECOES,
  paginas: [
    {
      ...contato,
      apresentacao: {
        ...apresentacaoDaPagina('Contato'),
        descricao: DESCRICAO,
        aviso: AVISO,
      },
    },
    ...demais,
  ],
};

const AJUDA = 'Critérios:\n- o primeiro;\n- o segundo.';
const AJUDA_DO_SIM = 'Ao marcar:\ndeclare a condição.';
const COM_AJUDA_EM_PARAGRAFOS = {
  ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  coleta: {
    itens: [
      campoApresentado('CONCORRER', 'Deseja concorrer?', 'SIM_OU_NAO', {
        ajuda: AJUDA,
        ajudaDaOpcaoSim: AJUDA_DO_SIM,
      }),
    ],
    grupos: [],
  },
  regras: {
    paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [itemDasRegras('CONCORRER')] }],
  },
};

describe('texto configurado em parágrafos no formulário', () => {
  let cenario: CenarioDoFormularioDoCandidato;

  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  const texto = (classe: string): HTMLElement =>
    cenario.tela.querySelector(`.formulario-candidato__${classe}`) as HTMLElement;

  it('entrega a descrição e o aviso com as quebras de linha do texto configurado', () => {
    cenario.montar(COM_TEXTO_EM_PARAGRAFOS);

    expect(texto('descricao').textContent).toBe(DESCRICAO);
    expect(texto('aviso').textContent).toBe(AVISO);
  });

  it('entrega a ajuda da pergunta e a da opção Sim com as quebras de linha', () => {
    cenario.montar(COM_AJUDA_EM_PARAGRAFOS);

    expect(texto('ajuda').textContent).toBe(AJUDA);
    expect(texto('orientacao').textContent).toBe(AJUDA_DO_SIM);
  });

  it('mostra a marcação como texto, sem a interpretar', () => {
    cenario.montar(COM_TEXTO_EM_PARAGRAFOS);

    expect(texto('aviso').querySelector('b')).toBeNull();
  });
});

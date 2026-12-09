import type { FormularioDoCandidato } from './formulario-do-candidato.model';
import type { GrupoDasRegras, PaginaDasRegras } from './interpretador/regras-do-formulario';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

function paginaDeDados(formulario: FormularioDoCandidato): PaginaDasRegras {
  const pagina = formulario.regras.paginas?.[0];
  if (!pagina) throw new Error('O formulário de exemplo precisa ter a seção de dados.');
  return pagina;
}

function grupoDeDados(formulario: FormularioDoCandidato): GrupoDasRegras {
  const grupo = paginaDeDados(formulario).grupos?.[0];
  if (!grupo) throw new Error('O formulário de exemplo precisa ter um grupo na seção de dados.');
  return grupo;
}

const ocorrencias = { minimo: 1, maximo: 3, incluiCandidato: false };
const FAMILIA_COM_TRES_OCORRENCIAS: FormularioDoCandidato = {
  ...FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS,
  coleta: {
    itens: [],
    grupos: [{ ...FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS.coleta.grupos[0], ocorrencias }],
  },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        grupos: [{ ...grupoDeDados(FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS), ocorrencias }],
      },
    ],
  },
};

const ENDERECO_COM_PERGUNTAS_ALTERNADAS: FormularioDoCandidato = {
  ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  coleta: {
    itens: [
      ...FORMULARIO_DE_ENDERECO_COM_ALDEIA.coleta.itens,
      campoApresentado('RUA', 'Nome da rua', 'TEXTO', { ordem: 2 }),
    ],
    grupos: [],
  },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        itens: [
          ...(paginaDeDados(FORMULARIO_DE_ENDERECO_COM_ALDEIA).itens ?? []),
          itemDasRegras('RUA', {
            exibicao: [[{ dado: 'TIPO_ENDERECO', operador: 'IGUAL', valor: 'URBANO' }]],
          }),
        ],
      },
    ],
  },
};

function acrescentarIntegrantes(
  cenario: CenarioDoFormularioDoCandidato,
  escritas: MutationObserver,
  quantidade: number,
): string[][] {
  return Array.from({ length: quantidade }, () => {
    expect(cenario.botao('Acrescentar').disabled).toBe(false);
    cenario.clicar(cenario.botao('Acrescentar'));
    return escritas
      .takeRecords()
      .flatMap((registro) => [...registro.addedNodes].map((no) => no.textContent ?? ''));
  });
}

describe('aviso de perguntas que aparecem novamente', () => {
  let cenario: CenarioDoFormularioDoCandidato;

  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  it.each([1, 2, 3])('acrescenta um nó com o mesmo aviso na ocorrência %i', (quantidade) => {
    cenario.montar(FAMILIA_COM_TRES_OCORRENCIAS);
    const regiao = cenario.tela.querySelector('[aria-live="polite"]') as Element;
    const escritas = new MutationObserver(() => undefined);
    escritas.observe(regiao, { childList: true, characterData: true, subtree: true });
    const nosAcrescentados = acrescentarIntegrantes(cenario, escritas, quantidade);
    expect(cenario.tela.querySelectorAll('insc-grupo-do-candidato input')).toHaveLength(
      quantidade * 2,
    );
    expect(regiao.textContent).toBe(
      'Apareceu: Renda, Profissão. Pergunta nova de resposta obrigatória.',
    );
    expect(nosAcrescentados[quantidade - 1]).toContain(regiao.textContent);
    escritas.disconnect();
  });

  it('não altera o aviso ao responder um subcampo do grupo existente', () => {
    cenario.montar(FAMILIA_COM_TRES_OCORRENCIAS);
    cenario.clicar(cenario.botao('Acrescentar'));
    const regiao = cenario.tela.querySelector('[aria-live="polite"]') as Element;
    const escritas = new MutationObserver(() => undefined);
    escritas.observe(regiao, { childList: true, characterData: true, subtree: true });
    const profissao = cenario.tela.querySelector(
      'insc-grupo-do-candidato input[type="text"]',
    ) as HTMLInputElement;

    cenario.digitar(profissao, 'Professora');

    expect(profissao.value).toBe('Professora');
    expect(escritas.takeRecords()).toHaveLength(0);
    expect(regiao.textContent).toBe(
      'Apareceu: Renda, Profissão. Pergunta nova de resposta obrigatória.',
    );
    escritas.disconnect();
  });

  it('anuncia as perguntas que aparecem e saem na mesma resposta', () => {
    cenario.montar(ENDERECO_COM_PERGUNTAS_ALTERNADAS);
    cenario.clicar(cenario.opcao('Aldeia'));

    cenario.clicar(cenario.opcao('Urbano'));

    expect(cenario.tela.querySelector('[aria-live="polite"]')?.textContent).toBe(
      'Apareceu: Nome da rua. Pergunta nova de resposta obrigatória. Saiu: Nome da aldeia.',
    );
  });
});

import { describe, expect, it } from 'vitest';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

describe('descrições do campo do candidato', () => {
  function montarCampo(ajuda?: string, entradas: Readonly<Record<string, unknown>> = {}) {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(
      {
        ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
        coleta: {
          itens: [campoApresentado('NOME_SOCIAL', 'Nome social', 'TEXTO', { ajuda })],
          grupos: [],
        },
        regras: {
          paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [itemDasRegras('NOME_SOCIAL')] }],
        },
      },
      entradas,
    );
    return { cenario, tela };
  }

  it('não associa descrição ao campo sem mensagens', () => {
    const { tela } = montarCampo();
    const campo = tela.querySelector('insc-campo-do-candidato input');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBeNull();
  });

  it('associa somente a ajuda ao campo', () => {
    const { tela } = montarCampo('Ajuda');
    const campo = tela.querySelector<HTMLInputElement>('insc-campo-do-candidato input');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(`${campo?.id}-ajuda`);
  });

  it('associa ajuda e erro nessa ordem', () => {
    const { tela } = montarCampo('Ajuda', {
      errosDoServidor: [{ campo: 'NOME_SOCIAL', mensagem: 'Erro' }],
    });
    const campo = tela.querySelector<HTMLInputElement>('insc-campo-do-candidato input');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(`${campo?.id}-ajuda ${campo?.id}-erro`);
  });

  it('associa a dica da quantidade de escolhas', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar({
      ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
      coleta: {
        itens: [
          campoApresentado('COR_RACA', 'Cor ou raça', 'ESCOLHA_MULTIPLA', {
            quantidadeMinimaDeEscolhas: 1,
            valoresSelecionaveis: [{ codigo: 'A', descricao: 'Primeira', ordem: 0 }],
          }),
        ],
        grupos: [],
      },
      regras: {
        paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [itemDasRegras('COR_RACA')] }],
      },
    });
    const campo = tela.querySelector('insc-campo-do-candidato fieldset');
    const dica = tela.querySelector('[id$="-escolhas"]');
    expect(campo).not.toBeNull();
    expect(dica).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(dica?.id);
  });

  it('associa a orientação de UF ao município que aguarda resposta', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar({
      ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
      coleta: {
        itens: [campoApresentado('MUNICIPIO_RESIDENCIA', 'Município', 'MUNICIPIO')],
        grupos: [],
      },
      regras: {
        paginas: [
          {
            codigo: CODIGO_DA_SECAO_DE_DADOS,
            itens: [
              itemDasRegras('MUNICIPIO_RESIDENCIA', {
                restricoes: [{ tipo: 'MUNICIPIOS_DA_UF', dados: ['UF_RESIDENCIA'] }],
              }),
            ],
          },
        ],
      },
    });
    const campo = tela.querySelector('ui-valor-de-municipio input');
    const dica = tela.querySelector('[id$="-uf"]');
    const contagem = tela.querySelector('[id^="ui-combobox-contagem-"]');
    expect(campo).not.toBeNull();
    expect(dica).not.toBeNull();
    expect(contagem).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(`${contagem?.id} ${dica?.id}`);
  });

  it('associa a orientação e o valor ao nome social fixo', () => {
    const { tela } = montarCampo(undefined, {
      respostasFixas: { NOME_SOCIAL: { valor: null, exibicao: '' } },
    });
    const campo = tela.querySelector('insc-campo-do-candidato');
    const valor = campo?.querySelector('p');
    expect(campo).not.toBeNull();
    expect(valor).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(`${valor?.id}-fixa ${valor?.id}`);
  });

  it('associa ajuda, orientação e valor ao nome social fixo', () => {
    const { tela } = montarCampo('Ajuda', {
      respostasFixas: { NOME_SOCIAL: { valor: null, exibicao: '' } },
    });
    const campo = tela.querySelector('insc-campo-do-candidato');
    const valor = campo?.querySelector('p');
    expect(campo).not.toBeNull();
    expect(valor).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      `${valor?.id}-ajuda ${valor?.id}-fixa ${valor?.id}`,
    );
  });

  it('não associa descrição ao elemento do componente quando o nome social não é fixo', () => {
    const { tela } = montarCampo('Ajuda');
    const campo = tela.querySelector('insc-campo-do-candidato');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBeNull();
  });
  it('preserva ajuda e orientação na ordem e omite a descrição da opção sem orientação', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar({
      ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
      coleta: {
        itens: [
          campoApresentado('COR_RACA', 'Cor ou raça', 'ESCOLHA_UNICA', {
            ajuda: 'Ajuda',
            valoresSelecionaveis: [
              { codigo: 'A', descricao: 'Primeira', ordem: 0, orientacao: 'Orientação' },
              { codigo: 'B', descricao: 'Segunda', ordem: 1 },
            ],
          }),
        ],
        grupos: [],
      },
      regras: {
        paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [itemDasRegras('COR_RACA')] }],
      },
    });
    const primeira = cenario.opcao('Primeira');
    const segunda = cenario.opcao('Segunda');
    expect(primeira).not.toBeNull();
    expect(segunda).not.toBeNull();
    const ajuda = tela.querySelector('[id$="-ajuda"]');
    const orientacao = tela.querySelector('[id$="-A-orientacao"]');
    expect(ajuda).not.toBeNull();
    expect(orientacao).not.toBeNull();
    expect(primeira.getAttribute('aria-describedby')).toBe(`${ajuda?.id} ${orientacao?.id}`);
    expect(segunda.getAttribute('aria-describedby')).toBe(ajuda?.id);
  });
});

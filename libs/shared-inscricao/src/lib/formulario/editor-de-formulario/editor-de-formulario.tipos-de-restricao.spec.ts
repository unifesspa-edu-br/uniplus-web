import { beforeEach, describe, expect, it } from 'vitest';

import { CenarioDoEditorDeFormulario, conteudo, item } from './editor-de-formulario.testing';
import type { ItemDoFormulario } from './modelo/tipos';
import { SEM_TIPOS_DE_RESTRICAO, type TiposDeRestricaoDoEditor } from './modelo/tipos-de-restricao';
import { FAIXA, TIPOS_DE_RESTRICAO_DA_API } from './modelo/tipos-de-restricao.testing';

const AVISO = 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.';

const idade = (restricoes?: ItemDoFormulario['regras']['restricoes']): ItemDoFormulario =>
  item('IDADE', 0, { apresentacao: { tipoDeCampo: 'NUMERO' }, regras: { restricoes } });

describe('EditorDeFormularioComponent: tipos de restrição que a API oferece', () => {
  let cenario: CenarioDoEditorDeFormulario;

  beforeEach(() => {
    cenario = CenarioDoEditorDeFormulario.preparar();
    cenario.montar();
  });

  const comItem = (campo: ItemDoFormulario): void => {
    cenario.entrada('conteudo', { ...conteudo, itens: [campo] });
    cenario.detectar();
  };
  const comTipos = (tipos: TiposDeRestricaoDoEditor): void => {
    cenario.entrada('tiposDeRestricao', tipos);
    cenario.detectar();
  };
  const legendas = (): string[] =>
    [...cenario.tela.querySelectorAll('.editor-formulario__restricao > legend')].map(
      (legenda) => legenda.textContent?.trim() ?? '',
    );
  const opcoes = (): string[] =>
    [...cenario.tela.querySelectorAll('select[id$="-restricao"] option')].map(
      (opcao) => opcao.textContent?.trim() ?? '',
    );

  it('oferece a restrição com o nome que a API deu, e não um texto da tela', () => {
    comItem(idade());

    expect(opcoes()).toEqual(['Escolha a restrição', FAIXA.rotulo]);
  });

  it('chama a restrição já gravada pelo nome da API', () => {
    comItem(idade([{ tipo: 'FAIXA_NUMERICA', minimo: 1 }]));

    expect(legendas()).toEqual([FAIXA.rotulo]);
  });

  it('mostra só o que a API oferece ao tipo do campo: o filtro por tipo é dela', () => {
    comItem(item('IDADE', 0, { apresentacao: { tipoDeCampo: 'TEXTO' } }));
    comTipos({
      ...TIPOS_DE_RESTRICAO_DA_API,
      porTipoDeCampo: { ...TIPOS_DE_RESTRICAO_DA_API.porTipoDeCampo, TEXTO: [FAIXA] },
    });

    expect(opcoes()).toEqual(['Escolha a restrição', FAIXA.rotulo]);
  });

  const estadosSemLista = [
    { ...SEM_TIPOS_DE_RESTRICAO, carregando: true },
    { ...SEM_TIPOS_DE_RESTRICAO, erro: AVISO },
    { ...TIPOS_DE_RESTRICAO_DA_API, carregando: true },
    { ...TIPOS_DE_RESTRICAO_DA_API, erro: AVISO },
  ];
  const restricoesGravadas: ItemDoFormulario['regras']['restricoes'] = [
    { tipo: 'FAIXA_NUMERICA', minimo: 1 },
    { tipo: 'TAMANHO_TEXTO', minimo: 1 },
  ];
  const textosDosBotoes = (): string[] =>
    [...cenario.tela.querySelectorAll('.editor-formulario__restricao > button')].map(
      (botao) => botao.textContent?.trim() ?? '',
    );

  it.each(estadosSemLista)('identifica cada restrição pela posição', (tipos) => {
    comItem(idade(restricoesGravadas));
    comTipos(tipos);

    expect(legendas()).toEqual(['Restrição 1', 'Restrição 2']);
    expect(textosDosBotoes()).toEqual(['Remover a restrição 1', 'Remover a restrição 2']);
    expect(cenario.tela.querySelector('#f-item-IDADE-restricao')).toBeNull();
  });

  it('mantém o alerta de falha', () => {
    comTipos({ ...SEM_TIPOS_DE_RESTRICAO, erro: AVISO });

    expect(cenario.tela.querySelector('[role="alert"]')?.textContent?.trim()).toBe(AVISO);
  });

  it('identifica o tipo oferecido somente a outro campo como ausente', () => {
    comItem(
      item('NOME', 0, {
        apresentacao: { tipoDeCampo: 'TEXTO' },
        regras: { restricoes: [{ tipo: 'FAIXA_NUMERICA', minimo: 1 }] },
      }),
    );

    expect(legendas()).toEqual(['Restrição fora da lista atual de tipos']);
  });

  it('orienta a retirada do tipo ausente e associa a orientação ao grupo', () => {
    comItem(idade([{ tipo: 'FAIXA_NUMERICA', minimo: 1 }]));
    comTipos(SEM_TIPOS_DE_RESTRICAO);
    const grupo = cenario.tela.querySelector('.editor-formulario__restricao');
    const id = grupo?.getAttribute('aria-describedby');

    expect(legendas()).toEqual(['Restrição fora da lista atual de tipos']);
    expect(id).toBe('f-item-IDADE-FAIXA_NUMERICA-fora-da-lista');
    expect(cenario.tela.querySelector(`[id="${id}"]`)?.textContent?.trim()).toBe(
      'Retire esta restrição.',
    );
    expect(grupo?.getAttribute('aria-invalid')).toBeNull();
  });

  it('identifica município ausente sem orientar sua remoção', () => {
    comItem(
      item('CIDADE', 0, {
        apresentacao: { tipoDeCampo: 'MUNICIPIO' },
        regras: { restricoes: [{ tipo: 'MUNICIPIOS_DA_UF', fatos: ['UF'] }] },
      }),
    );
    comTipos(SEM_TIPOS_DE_RESTRICAO);
    const grupo = cenario.tela.querySelector('.editor-formulario__restricao');

    expect(legendas()).toEqual(['Restrição fora da lista atual de tipos']);
    expect(grupo?.getAttribute('aria-describedby')).toBeNull();
    expect(grupo?.querySelector('.field__hint')).toBeNull();
    expect(grupo?.querySelector('button')).toBeNull();
  });

  it('mantém o aviso de carregamento no DOM e esvazia seu texto ao terminar', () => {
    comTipos({ ...SEM_TIPOS_DE_RESTRICAO, carregando: true });
    const aviso = cenario.tela.querySelectorAll('[role="status"]')[1];

    expect(aviso?.textContent?.trim()).toBe('Carregando os tipos de restrição.');
    comTipos(TIPOS_DE_RESTRICAO_DA_API);
    expect(cenario.tela.querySelectorAll('[role="status"]')[1]).toBe(aviso);
    expect(aviso?.textContent?.trim()).toBe('');
  });

  const grupoComIdade = {
    codigo: 'FAMILIA',
    ordem: 0,
    rotulo: 'Família',
    paginaCodigo: 'S1',
    ocorrencias: { minimo: 0, maximo: null, incluiCandidato: false },
    regras: { exibicao: null, obrigatoriedade: { tipo: 'SEMPRE', predicado: null } },
    subitens: [idade()],
  };

  it('o campo do grupo usa a mesma lista da API', () => {
    cenario.entrada('conteudo', { ...conteudo, itens: [], grupos: [grupoComIdade] });
    cenario.detectar();

    expect(opcoes()).toEqual(['Escolha a restrição', FAIXA.rotulo]);
  });
});

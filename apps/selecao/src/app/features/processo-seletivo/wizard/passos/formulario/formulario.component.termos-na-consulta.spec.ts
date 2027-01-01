import {
  SituacaoDoProcessoSeletivoCodigo,
  TipoObrigatoriedadeCodigo,
  type FormularioDto,
} from '@uniplus/shared-data/selecao';
import {
  conteudoInicial,
  REGRAS_INICIAIS,
  type ConteudoDoFormulario,
  type TermoDisponivel,
  type TermoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { CatalogoDeDados } from '../cronograma/catalogos/catalogo-de-dados.service';
import { conteudoDoFormulario } from './formulario-do-processo';
import { formularioDoRascunho } from './formulario-de-inscricao.testing';
import { GRAVADO, usarPasso, type ContextoDoPasso } from './formulario-passo.testing';
import { CatalogosDoFormulario } from './servicos/catalogos-do-formulario.service';
import { formularioDoServidor } from '../../shared/formulario-do-servidor.testing';

const VERSAO_1 = { versaoId: 'v1', rotulo: 'Versão de 01/03/2027 10:00' };
const VERSAO_2 = { versaoId: 'v2', rotulo: 'Versão de 01/09/2027 10:00' };

function termo(
  codigo: string,
  ordem: number,
  extra: Partial<TermoDoFormulario> = {},
): TermoDoFormulario {
  return {
    codigo,
    ordem,
    termo: { termoId: `id-${codigo}`, versaoId: `v1-${codigo}` },
    regras: REGRAS_INICIAIS,
    ...extra,
  };
}

function conteudoCom(...termos: readonly TermoDoFormulario[]): ConteudoDoFormulario {
  return { ...conteudoInicial(), termos };
}

function cadastro(codigo: string, ...versoes: TermoDisponivel['versoes'][number][]) {
  return { termoId: `id-${codigo}`, nome: `Termo ${codigo}`, versoes } as TermoDisponivel;
}

type TermoLido = FormularioDto['termos'][number];

/** O termo como o processo publicado o devolve, com o nome e o número da versão copiados do cadastro. */
function termoFixado(codigo: string, ordem: number): TermoLido {
  const conteudo = { nome: `Termo ${codigo}`, texto: 'Texto', baseLegal: 'Lei', hashVersao: 'h' };
  const sempre = { codigo: TipoObrigatoriedadeCodigo.SEMPRE, rotulo: 'Obrigatório' };
  return {
    codigo,
    ordem,
    termo: {
      termoId: `id-${codigo}`,
      versaoId: `v1-${codigo}`,
      termoCodigo: codigo,
      versaoNumero: 1,
      conteudo,
    },
    regras: { exibicao: null, obrigatoriedade: { tipo: sempre, predicado: null } },
  };
}

function processoQueFixou(...codigos: readonly string[]) {
  return {
    situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
    formularios: [formularioDoServidor({ termos: codigos.map(termoFixado) })],
    cronogramaFases: [],
  } as never;
}

describe('FormularioPassoComponent: termos de consentimento na consulta', () => {
  let ctx: ContextoDoPasso;
  let catalogos: CatalogosDoFormulario;

  usarPasso((contexto) => {
    ctx = contexto;
  });

  beforeEach(() => {
    ctx.store.remoteSnapshot.set(processoQueFixou('A', 'B', 'C', 'D', 'E'));
    catalogos = ctx.fixture.debugElement.injector.get(CatalogosDoFormulario);
  });

  function consultar(conteudo: ConteudoDoFormulario, ...outros: ConteudoDoFormulario[]): void {
    const habilitacao = { codigo: 'HABILITACAO', faseCodigo: 'HABILITACAO', gravado: true };
    ctx.store.projetarSecao('formulario', {
      formularios: [
        formularioDoRascunho(conteudo, { gravado: true }),
        ...outros.map((outro) => formularioDoRascunho(outro, habilitacao)),
      ],
    });
    ctx.fixture.detectChanges();
  }

  const itens = () =>
    Array.from(ctx.host.querySelectorAll('sel-termos-na-consulta li')).map((li) =>
      li.textContent?.replace(/\s+/g, ' ').trim(),
    );

  it('lista cinco termos na ordem gravada, com nome, versão fixada e se o aceite é obrigatório', () => {
    const codigos = ['A', 'B', 'C', 'D', 'E'];
    const opcional = { ...REGRAS_INICIAIS, obrigatoriedade: { tipo: 'NUNCA', predicado: null } };
    const gravados = [...codigos].reverse().map((codigo) => {
      const regras = codigo === 'B' ? opcional : REGRAS_INICIAIS;
      return termo(codigo, codigos.indexOf(codigo), { regras });
    });
    consultar(conteudoCom(...gravados));

    expect(itens()).toEqual(
      codigos.map(
        (codigo) => `Termo ${codigo} Versão 1, ${codigo === 'B' ? 'opcional' : 'obrigatório'}`,
      ),
    );
  });

  it('mantém o nome e a versão do processo quando o cadastro tem outros mais novos', () => {
    catalogos.termosDisponiveis.set([{ ...cadastro('A', VERSAO_2, VERSAO_1), nome: 'Nome novo' }]);
    consultar(conteudoCom(termo('A', 0)));

    expect(itens()).toEqual(['Termo A Versão 1, obrigatório']);
  });

  it('diz a condição de exibição e a condição do aceite pelos nomes dos dados', () => {
    const condicoes = [[{ dado: 'PCD', operador: 'IGUAL', valor: true }]];
    const obrigatoriedade = { tipo: 'QUANDO', predicado: condicoes };
    consultar(conteudoCom(termo('A', 0, { regras: { exibicao: condicoes, obrigatoriedade } })));

    expect(itens()[0]).toContain('obrigatório quando Pessoa com deficiência');
    expect(itens()[0]).toContain('Exibido só quando Pessoa com deficiência');
  });

  it('diz a condição em frase completa sem o catálogo de dados', () => {
    TestBed.inject(CatalogoDeDados).erro.set('Falha ao ler.');
    const exibicao = [[{ dado: 'PCD', operador: 'IGUAL', valor: true }]];
    consultar(conteudoCom(termo('A', 0, { regras: { ...REGRAS_INICIAIS, exibicao } })));

    expect(itens()[0]).toContain('Exibido só quando as condições da regra forem atendidas.');
  });

  it('diz em cada formulário os termos dele, ou que nenhum é exigido', () => {
    consultar(conteudoCom(termo('A', 0)), conteudoCom());

    const secoes = Array.from(ctx.host.querySelectorAll('sel-termos-na-consulta'));
    expect(secoes[0]?.textContent).toContain('Termo A');
    expect(secoes[1]?.textContent).toContain('Nenhum termo exigido.');
  });

  it('mantém as páginas, os campos e os termos se o cadastro de termos falhou', () => {
    catalogos.termosDisponiveis.set([]);
    catalogos.termosErro.set('Falha ao ler.');
    consultar({ ...conteudoDoFormulario(GRAVADO), termos: [termo('A', 0)] });

    expect(ctx.host.textContent).toContain('Título do formulário');
    expect(ctx.host.querySelectorAll('.doc-item__name').length).toBeGreaterThan(1);
    expect(itens()).toEqual(['Termo A Versão 1, obrigatório']);
  });

  it('usa o código do termo quando o processo lido ainda não o traz', () => {
    consultar(conteudoCom(termo('NOVO', 0)));

    expect(itens()).toEqual(['NOVO Versão ainda não lida do processo, obrigatório']);
  });
});

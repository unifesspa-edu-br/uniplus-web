import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import {
  conteudoInicial,
  REGRAS_INICIAIS,
  type ConteudoDoFormulario,
  type TermoDisponivel,
  type TermoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { describe, expect, it } from 'vitest';

import { formularioDoRascunho } from './formulario-de-inscricao.testing';
import { usarPasso, type ContextoDoPasso } from './formulario-passo.testing';
import { CatalogosDoFormulario } from './servicos/catalogos-do-formulario.service';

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
    termo: { termoId: `id-${codigo}`, versaoId: 'v1' },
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

describe('FormularioPassoComponent: termos de consentimento na consulta', () => {
  let ctx: ContextoDoPasso;
  let catalogos: CatalogosDoFormulario;

  usarPasso((contexto) => {
    ctx = contexto;
  });

  beforeEach(() => {
    ctx.store.remoteSnapshot.set({
      situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
      formularios: [],
      cronogramaFases: [],
    } as never);
    catalogos = ctx.fixture.debugElement.injector.get(CatalogosDoFormulario);
  });

  function consultar(conteudo: ConteudoDoFormulario): void {
    ctx.store.projetarSecao('formulario', {
      formularios: [formularioDoRascunho(conteudo, { gravado: true })],
    });
    ctx.fixture.detectChanges();
  }

  const itens = () =>
    Array.from(ctx.host.querySelectorAll('sel-termos-na-consulta li')).map((li) =>
      li.textContent?.replace(/\s+/g, ' ').trim(),
    );

  it('lista cinco termos na ordem gravada, com nome, versão fixada e se o aceite é obrigatório', () => {
    const codigos = ['A', 'B', 'C', 'D', 'E'];
    catalogos.termosDisponiveis.set(codigos.map((codigo) => cadastro(codigo, VERSAO_1)));
    const opcional = { ...REGRAS_INICIAIS, obrigatoriedade: { tipo: 'NUNCA', predicado: null } };
    const gravados = [...codigos].reverse().map((codigo) => {
      const regras = codigo === 'B' ? opcional : REGRAS_INICIAIS;
      return termo(codigo, codigos.indexOf(codigo), { regras });
    });
    consultar(conteudoCom(...gravados));

    expect(itens()).toEqual(
      codigos.map(
        (codigo) =>
          `Termo ${codigo} Versão de 01/03/2027 10:00, ${codigo === 'B' ? 'opcional' : 'obrigatório'}`,
      ),
    );
  });

  it('mostra a versão que o processo fixou, mesmo com versão mais nova no cadastro', () => {
    catalogos.termosDisponiveis.set([cadastro('A', VERSAO_2, VERSAO_1)]);
    consultar(conteudoCom(termo('A', 0)));

    expect(itens()).toEqual(['Termo A Versão de 01/03/2027 10:00, obrigatório']);
  });

  it('diz a condição de exibição do termo', () => {
    catalogos.termosDisponiveis.set([cadastro('A', VERSAO_1)]);
    const exibicao = [[{ dado: 'PCD', operador: 'IGUAL', valor: true }]];
    consultar(conteudoCom(termo('A', 0, { regras: { ...REGRAS_INICIAIS, exibicao } })));

    expect(itens()[0]).toContain('Exibido só quando Pessoa com deficiência');
  });

  it('diz quando o formulário não exige termo', () => {
    consultar(conteudoCom());

    expect(ctx.host.querySelector('sel-termos-na-consulta')?.textContent).toContain(
      'Nenhum termo exigido.',
    );
  });

  it('mantém o formulário e os termos, com o código no lugar do nome, se o cadastro falhou', () => {
    catalogos.termosDisponiveis.set([]);
    catalogos.termosErro.set('Falha ao ler.');
    consultar(conteudoCom(termo('A', 0)));

    expect(ctx.host.textContent).toContain('Título do formulário');
    expect(itens()[0]).toMatch(/^A .*, obrigatório$/);
  });
});

import { beforeEach, describe, expect, it } from 'vitest';

import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_DA_FAMILIA_COM_CONFIRMACAO,
  FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS,
  grupoDasRegras,
  itemDasRegras,
} from './formularios-de-exemplo.testing';
import { PermissaoDeEdicao } from './permissao-de-edicao';

const permissao = (...pedidos: string[]): PermissaoDeEdicao =>
  new PermissaoDeEdicao(new Set(pedidos), 'Seu cadastro está em análise.');

const FAMILIA = [
  { id: 'p1', respostas: { RENDA: 1000, PROFISSAO: 'Pescadora' } },
  { id: 'p2', respostas: { RENDA: 500, PROFISSAO: 'Agricultor' } },
];

/** O grupo que se pode declarar vazio. */
function formularioSemMinimo() {
  const base = FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS;
  const grupo = base.coleta.grupos[0];
  const ocorrencias = { ...grupo.ocorrencias, minimo: 0 };
  const itens = [itemDasRegras('RENDA'), itemDasRegras('PROFISSAO')];
  const regra = grupoDasRegras('FAMILIA', itens, { ocorrencias });
  return {
    ...base,
    coleta: { ...base.coleta, grupos: [{ ...grupo, ocorrencias }] },
    regras: { paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, grupos: [regra] }] },
  };
}

describe('grupo com permissão de edição', () => {
  let cenario: CenarioDoFormularioDoCandidato;

  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  const montar = (entradas: Readonly<Record<string, unknown>> = {}) =>
    cenario.montar(FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS, {
      inicial: { grupos: { FAMILIA } },
      ...entradas,
    });
  const botoes = () =>
    [...cenario.tela.querySelectorAll('insc-grupo-do-candidato button')].map((b) =>
      b.textContent?.trim(),
    );
  const subcampo = (caminho: string) =>
    cenario.tela.querySelector(`[data-campo="FAMILIA.${caminho}"]`) as HTMLElement;

  it('sem a permissão, dá para incluir e retirar pessoas', () => {
    montar();

    expect(botoes()).toEqual([
      'Remover Integrante 1',
      'Remover Integrante 2',
      'Acrescentar a integrante',
    ]);
  });

  it('ninguém entra nem sai, e o grupo diz que só se lê', () => {
    const tela = montar({ permissao: permissao() });
    const conjunto = tela.querySelector('insc-grupo-do-candidato fieldset') as HTMLElement;
    const dica = tela.querySelector(`[id="${conjunto.getAttribute('aria-describedby')}"]`);

    expect(botoes()).toEqual([]);
    expect(dica?.textContent?.trim()).toBe('Só para leitura.');
    expect(conjunto.querySelector('legend')?.textContent?.trim()).toBe('Integrante');
  });

  it('a pendência do grupo sem resposta e só para leitura leva o foco ao título dele', () => {
    const tela = cenario.montar(FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS, {
      permissao: permissao(),
    });

    cenario.fixture.componentInstance.conferencia.irAPrimeiraPendencia();
    cenario.fixture.detectChanges();

    expect(document.activeElement).toBe(tela.querySelector('insc-grupo-do-candidato legend'));
  });

  it('com um dado pedido dentro, o grupo não se diz só para leitura', () => {
    const tela = montar({ permissao: permissao('FAMILIA.p2.RENDA') });
    const conjunto = tela.querySelector('insc-grupo-do-candidato fieldset') as HTMLElement;

    expect(tela.querySelector('[id$="FAMILIA-leitura"]')).toBeNull();
    expect(conjunto.getAttribute('aria-describedby')).toBeNull();
    expect(botoes()).toEqual([]);
  });

  it('o grupo sem resposta e só para leitura não manda responder', () => {
    const tela = cenario.montar(FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS, {
      permissao: permissao(),
    });

    cenario.fixture.componentInstance.conferencia.irAPrimeiraPendencia();
    cenario.fixture.detectChanges();

    expect(tela.textContent).not.toContain('Responda este grupo.');
    expect(tela.textContent).not.toContain('Informe ao menos');
  });

  it('só o dado pedido daquela pessoa se edita', () => {
    const tela = montar({ permissao: permissao('FAMILIA.p2.RENDA') });

    expect(tela.querySelectorAll('insc-grupo-do-candidato input')).toHaveLength(1);
    expect(subcampo('p2.RENDA').querySelector('input')?.value).toBe('500');
    expect(subcampo('p2.RENDA').textContent).toContain('Correção pedida');
    expect(subcampo('p1.RENDA').querySelector('p')?.textContent).toBe('1.000');
    expect(subcampo('p2.PROFISSAO').querySelector('p')?.textContent).toBe('Agricultor');
    expect(subcampo('p1.RENDA').textContent).not.toContain('Correção pedida');
  });

  it('o grupo ainda sem resposta diz que não há resposta e não oferece ação', () => {
    const tela = cenario.montar(formularioSemMinimo(), { permissao: permissao() });

    expect(tela.querySelector('.formulario-candidato__declaracao')?.textContent?.trim()).toBe(
      'Sem resposta',
    );
    expect(botoes()).toEqual([]);
  });

  it('a declaração de que não há ninguém não se desfaz', () => {
    const tela = cenario.montar(formularioSemMinimo(), {
      permissao: permissao(),
      inicial: { grupos: { FAMILIA: [] } },
    });

    expect(tela.textContent).toContain('Declarado: não há integrante.');
    expect(botoes()).toEqual([]);
  });

  it.each([
    ['não é cobrada no dado só para leitura', [], []],
    ['continua cobrada no dado pedido', ['FAMILIA.p1.EMAIL'], ['Confirme E-mail (Integrante 1)']],
  ])('a confirmação da pessoa %s', (_, pedidos: string[], esperadas: string[]) => {
    cenario.montar(FORMULARIO_DA_FAMILIA_COM_CONFIRMACAO, {
      permissao: permissao(...pedidos),
      inicial: { grupos: { FAMILIA: [{ id: 'p1', respostas: { EMAIL: 'mae@exemplo.test' } }] } },
    });

    const secoes = cenario.fixture.componentInstance.pendenciasPorSecao();

    expect(secoes.flatMap((s) => s.itens.map((i) => i.rotulo))).toEqual(esperadas);
  });
});

import { expect, it } from 'vitest';
import {
  CATALOGO_COM_CALCULADOS,
  conteudo,
  contextoComNomes,
  contextoDaRemocao,
  exibidoQuando,
  grupoDeExemplo,
  item,
  secao,
} from './conteudos-de-exemplo.testing';
import { moverEntrada } from './itens';
import { moverPagina } from './secoes';
import type { ConteudoDoFormulario, ResultadoDaEdicao } from './tipos';

const contexto = contextoComNomes();
const contextoComCalculados = contextoDaRemocao(CATALOGO_COM_CALCULADOS);
const campo = (codigo: string) => ({ tipo: 'item' as const, dadoCodigo: codigo });
const citante = (codigo: string, ordem: number, citado: string) =>
  item(codigo, ordem, 'S1', { regras: { exibicao: exibidoQuando(citado) } });

function duasCitacoes() {
  return conteudo({
    paginas: [secao('S1', 0)],
    itens: [citante('B', 0, 'A'), item('A', 1, 'S1'), citante('D', 2, 'C'), item('C', 3, 'S1')],
  });
}

function conteudoAceito(resultado: ResultadoDaEdicao): ConteudoDoFormulario {
  expect(resultado.ok).toBe(true);
  if (!resultado.ok) throw new Error(resultado.recusa);
  return resultado.conteudo;
}

function aplicarDoisMovimentos(
  atual: ConteudoDoFormulario,
  primeiro: (conteudo: ConteudoDoFormulario) => ResultadoDaEdicao,
  segundo: (conteudo: ConteudoDoFormulario) => ResultadoDaEdicao,
): ConteudoDoFormulario {
  const passo = conteudoAceito(primeiro(atual));
  return conteudoAceito(segundo(passo));
}

function posicaoDoCampo(conteudo: ConteudoDoFormulario, codigo: string): number {
  const ordem = conteudo.itens?.find((entrada) => entrada.dadoCodigo === codigo)?.ordem;
  if (ordem === undefined) throw new Error(`Campo ${codigo} não encontrado`);
  return ordem;
}

function secoesComDuasCitacoes(): ConteudoDoFormulario {
  const exibicao = [
    [
      { dado: 'A', operador: 'IGUAL', valor: true },
      { dado: 'C', operador: 'IGUAL', valor: true },
    ],
  ];
  return conteudo({
    paginas: [secao('S1', 0, exibicao), secao('S2', 1), secao('S3', 2)],
    itens: [item('B', 0, 'S1'), item('A', 1, 'S2'), item('C', 2, 'S3')],
  });
}

function grupoComCitacao(): ConteudoDoFormulario {
  return conteudo({
    paginas: [secao('S1', 0)],
    itens: [citante('D', 0, 'C'), item('C', 1, 'S1'), item('A', 3, 'S1')],
    grupos: [grupoDeExemplo({ ordem: 2, subitens: [citante('MEMBRO', 0, 'A')] })],
  });
}

it.each([
  ['A', 'C'],
  ['C', 'A'],
])('corrige as citações de %s e %s em passos separados', (primeiro, segundo) => {
  const final = aplicarDoisMovimentos(
    duasCitacoes(),
    (atual) => moverEntrada(atual, campo(primeiro), -1, contexto),
    (atual) => moverEntrada(atual, campo(segundo), -1, contexto),
  );
  expect(posicaoDoCampo(final, 'A')).toBeLessThan(posicaoDoCampo(final, 'B'));
  expect(posicaoDoCampo(final, 'C')).toBeLessThan(posicaoDoCampo(final, 'D'));
});

it('permite colocar antes as duas seções citadas, uma de cada vez', () => {
  const final = aplicarDoisMovimentos(
    secoesComDuasCitacoes(),
    (atual) => moverPagina(atual, 'S2', -1, contexto),
    (atual) => moverPagina(atual, 'S3', -1, contexto),
  );
  expect(final.paginas?.map((pagina) => pagina.codigo)).toEqual(['S2', 'S3', 'S1']);
});

it('permite corrigir as seções na ordem inversa', () => {
  const intermediario = aplicarDoisMovimentos(
    secoesComDuasCitacoes(),
    (atual) => moverPagina(atual, 'S3', -1, contexto),
    (atual) => moverPagina(atual, 'S3', -1, contexto),
  );
  const final = conteudoAceito(moverPagina(intermediario, 'S2', -1, contexto));
  expect(final.paginas?.map((pagina) => pagina.codigo)).toEqual(['S3', 'S2', 'S1']);
});

function citacoesDiretaECalculada(ordemDosCodigos: readonly string[]): ConteudoDoFormulario {
  const citados: Record<string, string> = { B: 'A', OUTRO: 'IDADE' };
  return conteudo({
    paginas: [secao('S1', 0)],
    itens: ordemDosCodigos.map((codigo, ordem) =>
      citados[codigo] ? citante(codigo, ordem, citados[codigo]) : item(codigo, ordem, 'S1'),
    ),
  });
}

it('recusa nova falha calculada enquanto a falha direta permanece', () => {
  const atual = citacoesDiretaECalculada(['B', 'A', 'NASCIMENTO', 'OUTRO']);
  expect(moverEntrada(atual, campo('NASCIMENTO'), 1, contextoComCalculados)).toEqual({
    ok: false,
    recusa:
      'Não é possível mover para essa posição: “OUTRO” usa “Idade”, que é calculado a partir de “Data de nascimento”, e esse campo ficaria depois de quem o usa. Antes de mover, altere a regra que usa esse dado (condição ou restrição).',
  });
});

it('recusa nova falha direta enquanto a falha calculada permanece', () => {
  const atual = citacoesDiretaECalculada(['OUTRO', 'NASCIMENTO', 'A', 'B']);
  expect(moverEntrada(atual, campo('A'), 1, contextoComCalculados)).toEqual({
    ok: false,
    recusa: '“B” cita “A”, que ficaria depois. Mova primeiro o campo citado.',
  });
});

it.each(['A', 'NASCIMENTO'])(
  'permite corrigir a citação de %s enquanto a outra falha permanece',
  (codigo) => {
    const atual = citacoesDiretaECalculada(['B', 'A', 'OUTRO', 'NASCIMENTO']);
    expect(moverEntrada(atual, campo(codigo), -1, contextoComCalculados).ok).toBe(true);
  },
);

it('permite movimento sem alteração de citações apesar de falha anterior', () => {
  const atual = conteudo({
    ...duasCitacoes(),
    itens: [...(duasCitacoes().itens ?? []), item('E', 4, 'S1'), item('F', 5, 'S1')],
  });
  expect(moverEntrada(atual, campo('E'), 1, contexto).ok).toBe(true);
});

it('recusa apenas a nova citação quando outra falha permanece', () => {
  const atual = conteudo({
    paginas: [secao('S1', 0)],
    itens: [citante('D', 0, 'C'), item('C', 1, 'S1'), item('A', 2, 'S1'), citante('B', 3, 'A')],
  });
  expect(moverEntrada(atual, campo('A'), 1, contexto)).toEqual({
    ok: false,
    recusa: '“B” cita “Campo A”, que ficaria depois. Mova primeiro o campo citado.',
  });
});

it.each(['grupo', 'campo citado'])(
  'permite mover %s para corrigir citação de campo do grupo com falha antiga',
  (tipo) => {
    const chave = tipo === 'grupo' ? { tipo: 'grupo' as const, codigo: 'FAMILIA' } : campo('A');
    const final = conteudoAceito(
      moverEntrada(grupoComCitacao(), chave, tipo === 'grupo' ? 1 : -1, contexto),
    );
    const ordemDoGrupo = final.grupos?.[0].ordem;
    expect(ordemDoGrupo).toBeDefined();
    if (ordemDoGrupo === undefined) throw new Error('Grupo não encontrado');
    expect(posicaoDoCampo(final, 'A')).toBeLessThan(ordemDoGrupo);
  },
);

import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { RegraDoPreenchimentoComponent } from '../../wizard/shared/preenchimento-das-vagas/regra-do-preenchimento.component';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import {
  campos,
  montarTelaComPublicacao,
  novas,
  partes,
  type Estados,
  type Parte,
} from './inventario-do-preenchimento.testing';

const subconjuntos = Array.from({ length: 8 }, (_, n) => partes.filter((_, i) => n & (1 << i)));
function permutacoes(xs: Parte[]): Parte[][] {
  return xs.length
    ? xs.flatMap((x) => permutacoes(xs.filter((p) => p !== x)).map((r) => [x, ...r]))
    : [[]];
}
const casos = subconjuntos.flatMap((recusadas) =>
  subconjuntos.slice(1).flatMap((fora) =>
    permutacoes(fora).flatMap((ordem) =>
      (fora.includes('momento') ? [false, true] : [false]).map((semRegra) => ({
        recusadas,
        fora,
        ordem,
        semRegra,
        nome: `recusas ${recusadas.join(',') || 'nenhuma'}; fora ${fora.join(',')}; ordem ${ordem.join(',')}; momento ${semRegra ? 'sem regra' : 'catálogo'}`,
      })),
    ),
  ),
);

function estados(fora: Parte[]): Estados {
  return Object.fromEntries(
    partes.map((p) => [p, fora.includes(p) ? 'FORA_COM_SUBSTITUTA' : 'DISPONIVEL']),
  ) as Estados;
}
function recusa(parte: Parte, ordem: number): RecusaOrdenada & { identificadores: never[] } {
  return {
    campo: `/preenchimentoDasVagas/${campos[parte]}`,
    codigo: 'erro',
    mensagem: `Recusa ${parte}`,
    pagina: 'vagas',
    ordem,
    resposta: 1,
    origem: 'publicacao',
    aConferir: false,
    identificadores: [],
  };
}
type Contexto = ReturnType<typeof montarTelaComPublicacao>;
function preparar(fora: Parte[], recusadas: Parte[], extra?: Parte) {
  const c = montarTelaComPublicacao(estados(fora), extra);
  c.publicacao.recusas.set(recusadas.map(recusa));
  atualizar(c);
  return c;
}
function atualizar(c: Contexto) {
  c.fixture.componentRef.setInput('recusas', c.publicacao.recusas());
  c.fixture.detectChanges();
}
function trocar(c: Contexto, parte: Parte, semRegra = false, direta = false) {
  const filho = c.fixture.debugElement.query(By.css(`[data-grupo-foco="${parte}"]`));
  (filho.componentInstance as RegraDoPreenchimentoComponent).escolher.emit(
    semRegra ? null : direta ? { codigo: `EXTRA_${parte}`, versao: '1' } : novas[parte],
  );
  atualizar(c);
}
function conferirTela(c: Contexto, recusadas: Parte[]) {
  for (const parte of partes)
    expect(c.fixture.nativeElement.textContent.includes(`Recusa ${parte}`)).toBe(
      recusadas.includes(parte),
    );
}
function acompanhar(c: Contexto) {
  const emitidas: Parte[] = [];
  c.fixture.componentInstance.regraAlterada.subscribe((parte) => {
    emitidas.push(parte);
    c.publicacao.retirarRecusasDoPreenchimento(parte);
  });
  return emitidas;
}

function obrigatorio<T>(valor: T | null | undefined): T {
  if (valor == null) throw new Error('Valor ausente');
  return valor;
}

function conferirDocumento(
  c: Contexto,
  original: NonNullable<ReturnType<Contexto['edicao']['documento']>>,
  trocadas: Parte[],
  semRegra = false,
) {
  const antes = obrigatorio(original.preenchimentoDasVagas);
  const atual = obrigatorio(obrigatorio(c.edicao.documento()).preenchimentoDasVagas);
  for (const parte of partes) {
    expect(atual[campos[parte]]).toEqual(
      trocadas.includes(parte)
        ? parte === 'momento' && semRegra
          ? undefined
          : novas[parte]
        : antes[campos[parte]],
    );
  }
  conferirDetalhes(atual, antes, trocadas);
}
function conferirDetalhes(
  atual: NonNullable<
    NonNullable<ReturnType<Contexto['edicao']['documento']>>['preenchimentoDasVagas']
  >,
  antes: typeof atual,
  trocadas: Parte[],
) {
  expect(atual.ordemDeOcupacao).toEqual(
    trocadas.includes('ocupacao') ? ['A'] : antes.ordemDeOcupacao,
  );
  expect(atual.quadroDeRemanejamento).toEqual(
    trocadas.includes('quadro')
      ? [{ modalidadeCodigo: 'A', destinos: [] }]
      : antes.quadroDeRemanejamento,
  );
}

it.each(casos)('$nome', ({ recusadas, fora, ordem, semRegra }) => {
  const c = preparar(fora, recusadas);
  const original = structuredClone(obrigatorio(c.edicao.documento()));
  const emitidas = acompanhar(c);
  ordem.forEach((parte, i) => {
    trocar(c, parte, parte === 'momento' && semRegra);
    if (i < ordem.length - 1) {
      expect(emitidas).toEqual([]);
      expect(c.edicao.documento()).toEqual(original);
      conferirTela(c, recusadas);
    }
  });
  expect(emitidas.slice().sort()).toEqual(fora.slice().sort());
  conferirDocumento(c, original, fora, semRegra);
  conferirTela(
    c,
    recusadas.filter((p) => !fora.includes(p)),
  );
});

describe('mudanças durante a escolha', () => {
  it.each(['descartar', 'abrir'] as const)('%s abandona as escolhas anteriores', (acao) => {
    const c = preparar(['ocupacao', 'quadro'], partes);
    const emitidas = acompanhar(c);
    const original = structuredClone(obrigatorio(c.edicao.documento()));
    trocar(c, 'ocupacao');
    if (acao === 'descartar') c.edicao.descartar();
    else c.edicao.abrir(obrigatorio(c.edicao.base()));
    trocar(c, 'quadro');
    expect(emitidas).toEqual([]);
    expect(c.edicao.documento()).toEqual(original);
    conferirTela(c, partes);
    trocar(c, 'ocupacao');
    expect(emitidas.slice().sort()).toEqual(['ocupacao', 'quadro']);
    conferirTela(c, ['momento']);
    conferirDocumento(c, original, ['ocupacao', 'quadro']);
  });

  it('preserva recusas recebidas durante a escolha para as partes não alteradas', () => {
    const c = preparar(['ocupacao', 'quadro'], []);
    const emitidas = acompanhar(c);
    trocar(c, 'ocupacao');
    c.publicacao.recusas.set(partes.map(recusa));
    atualizar(c);
    trocar(c, 'quadro');
    expect(emitidas.slice().sort()).toEqual(['ocupacao', 'quadro']);
    conferirTela(c, ['momento']);
  });

  it.each(partes)('não altera nem emite ao escolher a regra gravada de %s', (parte) => {
    const c = preparar([], partes);
    const emitidas = acompanhar(c);
    const original = structuredClone(obrigatorio(c.edicao.documento()));
    const servico = c.fixture.debugElement.injector.get(PreenchimentoDasVagasDaRetificacao);
    expect(servico.escolher(parte, { codigo: `ANTIGA_${parte}`, versao: '1' })).toEqual([]);
    trocarMesma(c, parte);
    expect(emitidas).toEqual([]);
    expect(c.edicao.documento()).toEqual(original);
    conferirTela(c, partes);
  });

  it('usa a última regra escolhida para a mesma parte', () => {
    const c = preparar(['ocupacao', 'quadro'], partes, 'ocupacao');
    const emitidas = acompanhar(c);
    trocar(c, 'ocupacao');
    trocar(c, 'ocupacao', false, true);
    trocar(c, 'quadro');
    expect(emitidas.slice().sort()).toEqual(['ocupacao', 'quadro']);
    expect(
      obrigatorio(obrigatorio(c.edicao.documento()).preenchimentoDasVagas).regraDeOcupacao,
    ).toEqual({
      codigo: 'EXTRA_ocupacao',
      versao: '1',
    });
    conferirTela(c, ['momento']);
  });
});

function trocarMesma(c: Contexto, parte: Parte) {
  const filho = c.fixture.debugElement.query(By.css(`[data-grupo-foco="${parte}"]`));
  (filho.componentInstance as RegraDoPreenchimentoComponent).escolher.emit({
    codigo: `ANTIGA_${parte}`,
    versao: '1',
  });
  atualizar(c);
}

it.each(
  subconjuntos.flatMap((recusadas) =>
    partes.map((parte) => ({
      recusadas,
      parte,
      nome: `recusas ${recusadas.join(',') || 'nenhuma'}; troca direta ${parte}`,
    })),
  ),
)('$nome', ({ recusadas, parte }) => {
  const c = preparar([], recusadas, parte);
  const original = structuredClone(obrigatorio(c.edicao.documento()));
  const emitidas = acompanhar(c);
  trocar(c, parte, false, true);
  expect(emitidas).toEqual([parte]);
  const atual = obrigatorio(obrigatorio(c.edicao.documento()).preenchimentoDasVagas);
  const antes = obrigatorio(original.preenchimentoDasVagas);
  for (const item of partes)
    expect(atual[campos[item]]).toEqual(
      item === parte ? { codigo: `EXTRA_${parte}`, versao: '1' } : antes[campos[item]],
    );
  conferirDetalhes(atual, antes, [parte]);
  conferirTela(
    c,
    recusadas.filter((p) => p !== parte),
  );
});

it('mantém as recusas quando a escolha é recusada', () => {
  const c = preparar([], partes, 'ocupacao');
  const emitidas = acompanhar(c);
  const filho = c.fixture.debugElement.query(By.css('[data-grupo-foco="ocupacao"]'));
  (filho.componentInstance as RegraDoPreenchimentoComponent).escolher.emit({
    codigo: 'INVALIDA',
    versao: '1',
  });
  atualizar(c);
  expect(emitidas).toEqual([]);
  conferirTela(c, partes);
});

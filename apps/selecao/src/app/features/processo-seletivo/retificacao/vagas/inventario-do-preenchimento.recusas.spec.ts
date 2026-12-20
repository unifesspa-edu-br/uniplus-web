import { By } from '@angular/platform-browser';
import { expect, it } from 'vitest';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { RegraDoPreenchimentoComponent } from '../../wizard/shared/preenchimento-das-vagas/regra-do-preenchimento.component';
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

it.each(casos)('$nome', ({ recusadas, fora, ordem, semRegra }) => {
  const c = preparar(fora, recusadas);
  const emitidas = acompanhar(c);
  ordem.forEach((parte, i) => {
    trocar(c, parte, parte === 'momento' && semRegra);
    if (i < ordem.length - 1) {
      expect(emitidas).toEqual([]);
      conferirTela(c, recusadas);
    }
  });
  expect(emitidas.slice().sort()).toEqual(fora.slice().sort());
  conferirTela(
    c,
    recusadas.filter((p) => !fora.includes(p)),
  );
});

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
  const emitidas = acompanhar(c);
  trocar(c, parte, false, true);
  expect(emitidas).toEqual([parte]);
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

import { describe, expect, it } from 'vitest';

import { idade, maioridade, membro, nascimento } from './conteudos-de-exemplo.testing';
import {
  camposDeQueDepende,
  camposExigidosPelaCitacao,
  dependenciasColetadas,
} from './dependencias-de-membro';

describe('dependências de membro', () => {
  it('resolve cadeias e confere todos os campos exigidos', () => {
    const catalogo = new Map([nascimento, idade, maioridade].map((d) => [d.codigo, d]));
    expect(camposDeQueDepende(maioridade, catalogo, new Set())).toEqual([nascimento.codigo]);
    expect(
      dependenciasColetadas(maioridade, catalogo, new Set([nascimento.codigo]), new Set()),
    ).toBe(true);
    expect(dependenciasColetadas(maioridade, catalogo, new Set(), new Set())).toBe(false);
  });

  it('ignora calculado conhecido sem dependências e conserva os campos exigidos', () => {
    const conhecido = { ...idade, dependencias: [] };
    const calculado = { ...maioridade, dependencias: [nascimento.codigo, conhecido.codigo] };
    const catalogo = new Map([nascimento, conhecido, calculado].map((d) => [d.codigo, d]));
    expect(camposDeQueDepende(calculado, catalogo, new Set())).toBeNull();
    expect(camposDeQueDepende(calculado, catalogo, new Set([conhecido.codigo]))).toEqual([
      nascimento.codigo,
    ]);
  });

  it('não resolve ciclos, dados ausentes ou calculados sem dependência', () => {
    const ciclo = { ...idade, dependencias: [maioridade.codigo] };
    const vazio = { ...idade, dependencias: [] };
    const catalogo = new Map([ciclo, maioridade].map((d) => [d.codigo, d]));
    expect(camposDeQueDepende(ciclo, catalogo, new Set())).toBeNull();
    expect(camposExigidosPelaCitacao(ciclo.codigo, catalogo, new Set())).toEqual([ciclo.codigo]);
    expect(camposDeQueDepende(vazio, new Map([[vazio.codigo, vazio]]), new Set())).toBeNull();
    expect(camposDeQueDepende(membro('AUSENTE'), catalogo, new Set())).toEqual(['AUSENTE']);
    expect(camposExigidosPelaCitacao('AUSENTE', catalogo, new Set())).toEqual(['AUSENTE']);
    expect(
      camposDeQueDepende(maioridade, new Map([[maioridade.codigo, maioridade]]), new Set()),
    ).toBeNull();
  });
});

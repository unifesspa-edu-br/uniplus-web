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
    expect(camposDeQueDepende(maioridade, catalogo)).toEqual([nascimento.codigo]);
    expect(dependenciasColetadas(maioridade, catalogo, new Set([nascimento.codigo]))).toBe(true);
    expect(dependenciasColetadas(maioridade, catalogo, new Set())).toBe(false);
  });

  it('não resolve ciclos, dados ausentes ou calculados sem dependência', () => {
    const ciclo = { ...idade, dependencias: [maioridade.codigo] };
    const vazio = { ...idade, dependencias: [] };
    const catalogo = new Map([ciclo, maioridade].map((d) => [d.codigo, d]));
    expect(camposDeQueDepende(ciclo, catalogo)).toBeNull();
    expect(camposExigidosPelaCitacao(ciclo.codigo, catalogo)).toEqual([ciclo.codigo]);
    expect(camposDeQueDepende(vazio, new Map([[vazio.codigo, vazio]]))).toBeNull();
    expect(camposDeQueDepende(membro('AUSENTE'), catalogo)).toEqual(['AUSENTE']);
    expect(camposExigidosPelaCitacao('AUSENTE', catalogo)).toEqual(['AUSENTE']);
    expect(camposDeQueDepende(maioridade, new Map([[maioridade.codigo, maioridade]]))).toBeNull();
  });
});

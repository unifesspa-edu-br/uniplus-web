import { preparar } from './prova-presencial.testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { configurarPagina, idsRepetidos } from '../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';

describe('Identificadores da prova presencial na página', () => {
  beforeEach(configurarPagina);
  it('não repete ids do passo e resolve cada descrição na página', () => {
    const { pagina, passo } = preparar(true);
    expect(idsRepetidos(pagina)).toEqual([]);
    expect(passo.querySelector('[id$="recusa-1504208"]')).not.toBeNull();
    const ids = [...pagina.querySelectorAll('[id]')].map((elemento) => elemento.id);
    const locais = [...passo.querySelectorAll('[id]')].map((elemento) => elemento.id);
    const citados = [...passo.querySelectorAll('[aria-describedby]')].flatMap((elemento) =>
      (elemento.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean),
    );
    expect(citados).toContain(IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento);
    for (const id of [...locais, ...citados])
      expect(ids.filter((existente) => existente === id)).toHaveLength(1);
  });
});

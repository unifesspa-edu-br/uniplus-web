import { beforeEach, describe, expect, it } from 'vitest';
import { configurarPagina, idsRepetidos } from '../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
import { preparar } from './atendimento.component.testing';

describe('Identificadores do atendimento na página', () => {
  beforeEach(configurarPagina);
  it.each(['salvando', 'carregando', 'erro'])(
    'referências existem uma vez ao estar %s',
    (estado) => {
      const { pagina, passo } = preparar(estado);
      expect(idsRepetidos(pagina)).toEqual([]);
      const motivo =
        estado === 'salvando'
          ? IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento
          : estado === 'carregando'
            ? 'atend-aviso-carregando'
            : 'atend-aviso-erro-do-catalogo';
      const controles = [
        ...passo.querySelectorAll('input[type=checkbox], button[aria-disabled=true]'),
      ];
      expect(controles.length).toBeGreaterThan(0);
      for (const controle of controles)
        expect(controle.getAttribute('aria-describedby')?.split(' ')).toContain(motivo);
      const ids = [...pagina.querySelectorAll('[id]')].map((elemento) => elemento.id);
      const proprios = [...passo.querySelectorAll('[id]')].map((elemento) => elemento.id);
      const descricoes = [...passo.querySelectorAll('[aria-describedby]')].flatMap((elemento) =>
        (elemento.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean),
      );
      for (const id of [...proprios, ...descricoes])
        expect(ids.filter((existente) => existente === id)).toHaveLength(1);
      expect(ids.filter((id) => id === motivo)).toHaveLength(1);
    },
  );
});

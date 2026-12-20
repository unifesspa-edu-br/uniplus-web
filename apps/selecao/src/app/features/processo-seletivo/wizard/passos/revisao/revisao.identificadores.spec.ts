import { describe, expect, it } from 'vitest';
import { usarRevisao } from './revisao-publicacao.testing';
import {
  criarProcesso,
  flushProntidaoVerde,
  prepararCamposLocais,
  type CenarioDaRevisao,
} from './revisao.testing';

describe('Identificadores na revisão', () => {
  let cenario: CenarioDaRevisao;
  usarRevisao((montado) => {
    cenario = montado;
  });

  it('mantém identificadores únicos e descrições existentes com edição bloqueada', async () => {
    prepararCamposLocais(cenario);
    await criarProcesso(cenario);
    await flushProntidaoVerde(cenario);
    cenario.store.salvando.set(true);
    cenario.store.avisoDocumentos.set('Não foi possível ler os documentos.');
    cenario.fixture.detectChanges();
    const pagina = cenario.fixture.nativeElement as HTMLElement;
    const ids = Array.from(pagina.querySelectorAll('[id]'), (elemento) => elemento.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const seletor of ['sel-anexo-edital', 'sel-anexos-do-edital']) {
      const componente = pagina.querySelector(seletor);
      expect(componente).not.toBeNull();
      const controles = componente?.querySelectorAll(
        'button[aria-describedby], input[aria-describedby]',
      );
      expect(controles?.length).toBeGreaterThan(0);
      for (const controle of controles ?? []) {
        for (const id of (controle.getAttribute('aria-describedby') ?? '').trim().split(/\s+/)) {
          expect(
            ids.filter((valor) => valor === id),
            id,
          ).toHaveLength(1);
        }
      }
    }
  });
});

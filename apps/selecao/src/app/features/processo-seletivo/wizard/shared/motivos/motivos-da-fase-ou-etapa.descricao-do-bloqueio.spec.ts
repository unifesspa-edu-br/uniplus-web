import { describe, expect, it } from 'vitest';
import { atualizar, CATALOGO_DE_TESTE, montarMotivos } from './motivos-da-fase-ou-etapa.testing';

describe('descrição do bloqueio dos motivos', () => {
  it('descreve cada grupo bloqueado sem alterar a descrição da caixa', async () => {
    const fixture = await montarMotivos({
      modo: 'bloqueado',
      idDoAvisoDaIndisponibilidade: 'aviso',
      catalogo: [CATALOGO_DE_TESTE.semEnem, CATALOGO_DE_TESTE.renda],
    });
    const grupos = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('fieldset'));
    expect(grupos.length).toBeGreaterThan(0);
    expect(grupos.every((grupo) => grupo.getAttribute('aria-describedby') === 'aviso')).toBe(true);
    expect(grupos[0].querySelector('input')?.getAttribute('aria-describedby')).toBeNull();
    await atualizar(fixture, { modo: 'edicao' });
    expect(grupos.every((grupo) => !grupo.hasAttribute('aria-describedby'))).toBe(true);
    await atualizar(fixture, { modo: 'bloqueado', idDoAvisoDaIndisponibilidade: null });
    expect(grupos.every((grupo) => !grupo.hasAttribute('aria-describedby'))).toBe(true);
    await atualizar(fixture, { modo: 'consulta', idDoAvisoDaIndisponibilidade: 'aviso' });
    expect((fixture.nativeElement as HTMLElement).querySelector('fieldset')).toBeNull();
  });
});

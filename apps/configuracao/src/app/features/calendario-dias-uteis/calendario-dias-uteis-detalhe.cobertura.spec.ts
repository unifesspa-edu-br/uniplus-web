import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DIA_ESTADUAL,
  LEITURA,
  calendarioCom,
  montarDetalhe,
  type PaginaDoDetalhe,
} from './calendario-dias-uteis.testing';
import { ORIENTACAO_PARA_AMPLIAR, ORIENTACAO_SEM_COBERTURA } from './cobertura-do-calendario';

describe('cobertura no detalhe', () => {
  let pagina: PaginaDoDetalhe;
  beforeEach(async () => {
    ligarRelogioControlado();
    // Sem dias nem período coberto, a tela mostra os meses do ano corrente.
    vi.setSystemTime(new Date('2026-09-01T12:00:00Z'));
    pagina = await montarDetalhe([{ ...DIA_ESTADUAL, data: '2027-01-01' }]);
  });
  afterEach(() => {
    pagina.http.verify();
    vi.useRealTimers();
  });

  it('apresenta o período e a orientação para ampliá-lo', () => {
    const texto = pagina.fixture.nativeElement.textContent as string;
    expect(texto).toContain('01/01/2026');
    expect(texto).toContain('31/12/2026');
    expect(texto).toContain(ORIENTACAO_PARA_AMPLIAR);
  });

  it('explica o bloqueio fora do período e impede abrir o diálogo', async () => {
    await pagina.abrirCadastro('1 de janeiro de 2027');
    const botao = pagina.elemento<HTMLButtonElement>('cfg-ocorrencias-do-dia .btn--primary');
    expect(pagina.botaoDoDia('1 de janeiro de 2027').getAttribute('aria-label')).toContain(
      'fora do período coberto',
    );
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(pagina.elemento(`#${botao.getAttribute('aria-describedby')}`).textContent).toContain(
      'fora do período coberto',
    );
    expect(pagina.edicao.aberto()).toBe(false);
  });

  it('permite abrir o diálogo dentro do período', async () => {
    await pagina.abrirCadastro();
    expect(pagina.edicao.aberto()).toBe(true);
  });

  it('avisa e bloqueia a inclusão sem cobertura declarada', async () => {
    pagina.store.recarregar();
    await pagina.propagar();
    pagina.http.expectOne(LEITURA).flush(calendarioCom([], false, false));
    await pagina.propagar();
    expect(pagina.fixture.nativeElement.textContent).toContain(ORIENTACAO_SEM_COBERTURA);
    await pagina.abrirCadastro();
    expect(pagina.edicao.aberto()).toBe(false);
    expect(
      pagina.elemento('cfg-ocorrencias-do-dia .btn--primary').getAttribute('aria-disabled'),
    ).toBe('true');
  });
});

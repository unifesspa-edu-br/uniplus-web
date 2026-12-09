import { beforeEach, describe, expect, it } from 'vitest';
import { observarAvisos } from '@uniplus/shared-testing';
import { usarPasso, type ContextoDoPasso } from './formulario-passo.testing';
import { apoioDeRecusas } from './formulario-recusas.testing';

describe('recusas anunciadas uma vez', () => {
  let c: ContextoDoPasso;
  usarPasso((contexto) => {
    c = contexto;
  });
  let apoio: ReturnType<typeof apoioDeRecusas>;
  beforeEach(() => {
    c.comHabilitacao();
    apoio = apoioDeRecusas(c);
  });

  function textoVisivel(seletor: string): string {
    const paragrafo = c.host.querySelector(seletor);
    expect(paragrafo).not.toBeNull();
    expect(paragrafo?.closest('[role="alert"], [role="status"], [aria-live]')).toBeNull();
    return paragrafo?.textContent?.trim() ?? '';
  }

  async function verificarDuas(
    acao: () => Promise<void>,
    seletor: string,
    esperado?: string,
  ): Promise<void> {
    const avisos = observarAvisos(c.host);
    await acao();
    const texto = textoVisivel(seletor);
    await acao();
    expect(textoVisivel(seletor)).toBe(texto);
    expect(avisos).toEqual([esperado ?? texto, esperado ?? texto]);
  }

  it('anuncia duas recusas de remoção uma vez cada', async () => {
    await verificarDuas(
      apoio.recusarRemocao,
      '#form-1-recusa-remocao',
      'O formulário HABILITACAO não foi removido. A remoção foi recusada.',
    );
  });

  it('anuncia duas recusas do servidor uma vez cada', async () => {
    c.comModelosCarregados();
    await verificarDuas(() => apoio.aplicarModelo(true), '#form-0-recusa-modelo');
  });

  it('anuncia duas recusas por cópia em andamento uma vez cada', async () => {
    c.comModelosCarregados();
    c.servicoDeModelos().escolher('HABILITACAO', 'hab');
    apoio.prepararCopiaEmAberto();
    c.fixture.componentInstance.selecionarAba('HABILITACAO');
    c.fixture.detectChanges();
    await verificarDuas(apoio.pedirModeloPeloBotao, '#form-1-recusa-modelo');
  });

  it('anuncia uma vez a recusa ao acrescentar com modelo', async () => {
    apoio.prepararAcrescimo();
    const avisos = observarAvisos(c.host);
    await apoio.acrescentarComModelo(true);
    const texto = textoVisivel('#form-1-recusa-modelo');
    expect(avisos.filter((aviso) => aviso === texto)).toHaveLength(1);
  });

  it('não anuncia ao trocar de aba', async () => {
    const avisos = observarAvisos(c.host);
    c.fixture.componentInstance.selecionarAba('HABILITACAO');
    await apoio.atualizar();
    c.fixture.componentInstance.selecionarAba('INSCRICAO');
    await apoio.atualizar();
    expect(avisos).toEqual([]);
  });
});

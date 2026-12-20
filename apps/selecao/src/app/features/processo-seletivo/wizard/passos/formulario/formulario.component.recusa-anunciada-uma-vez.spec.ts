import { describe, expect, it } from 'vitest';
import { observarAvisos } from '@uniplus/shared-testing';
import { type ContextoDoPasso } from './formulario-passo.testing';
import {
  iniciarAcrescimoComModelo,
  apoioDeRecusas,
  usarPassoComHabilitacao,
} from './formulario-recusas.testing';

const REMOCAO_RECUSADA =
  'O formulário "Inscrição — Medicina 2027" não foi removido. A remoção foi recusada.';
const modeloRecusado = (formulario: string) =>
  `O modelo não foi aplicado ao formulário ${formulario}. O servidor não está respondendo no momento. Tente de novo em alguns minutos.`;
const COPIA_EM_ANDAMENTO =
  'Não foi possível confirmar se o modelo “Inscrição” foi aplicado ao formulário INSCRICAO. Aplique o mesmo modelo de novo ou recarregue o processo antes de continuar, para não gravar por cima da cópia.';

describe('recusas anunciadas uma vez', () => {
  let c: ContextoDoPasso;
  let apoio: ReturnType<typeof apoioDeRecusas>;
  usarPassoComHabilitacao((contexto, suporte) => {
    c = contexto;
    apoio = suporte;
  });

  function textoVisivel(seletor: string): string {
    const paragrafo = c.host.querySelector(seletor);
    expect(paragrafo).not.toBeNull();
    expect(paragrafo?.closest('[role="alert"], [role="status"], [aria-live]')).toBeNull();
    return paragrafo?.textContent?.trim() ?? '';
  }

  async function verificarTres(
    acao: () => Promise<void>,
    seletor: string,
    texto: string,
  ): Promise<void> {
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) {
      await acao();
      expect(textoVisivel(seletor)).toBe(texto);
    }
    expect(avisos).toEqual(Array(3).fill(texto));
  }

  it('anuncia três recusas de remoção uma vez cada', async () => {
    await verificarTres(apoio.recusarRemocao, '#form-1-recusa-remocao', REMOCAO_RECUSADA);
  });

  it('anuncia três recusas do servidor uma vez cada', async () => {
    c.comModelosCarregados();
    await verificarTres(
      () => apoio.aplicarModelo(true),
      '#form-0-recusa-modelo',
      modeloRecusado('INSCRICAO'),
    );
  });

  it('anuncia três recusas por cópia em andamento uma vez cada', async () => {
    c.comModelosCarregados();
    c.servicoDeModelos().escolher('HABILITACAO', 'hab');
    apoio.prepararCopiaEmAberto();
    c.fixture.componentInstance.escolhaDaAba.selecionar('HABILITACAO');
    c.fixture.detectChanges();
    await verificarTres(apoio.pedirModeloPeloBotao, '#form-1-recusa-modelo', COPIA_EM_ANDAMENTO);
  });

  it('anuncia cada recusa ao acrescentar com modelo', async () => {
    apoio.prepararAcrescimo();
    const inicial = c.store.draft().formulario.formularios;
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) {
      await apoio.acrescentarComModelo(true);
      expect(textoVisivel('#form-1-recusa-modelo')).toBe(modeloRecusado('HABILITACAO'));
      c.store.patchObjectSection('formulario', { formularios: inicial });
    }
    const acrescentado = 'Formulário HABILITACAO acrescentado com o modelo escolhido.';
    expect(avisos).toEqual(
      Array(3)
        .fill([acrescentado, modeloRecusado('HABILITACAO')])
        .flat(),
    );
  });

  it('anuncia cada recusa ao acrescentar enquanto outra cópia está em andamento', async () => {
    apoio.prepararAcrescimo();
    apoio.prepararCopiaEmAberto();
    const inicial = c.store.draft().formulario.formularios;
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) {
      await iniciarAcrescimoComModelo(c);
      await apoio.atualizar();
      expect(textoVisivel('#form-1-recusa-modelo')).toBe(COPIA_EM_ANDAMENTO);
      expect(avisos).toEqual(Array(i + 1).fill(COPIA_EM_ANDAMENTO));
      c.controller.expectNone(() => true);
      c.store.patchObjectSection('formulario', { formularios: inicial });
    }
  });

  it('não anuncia ao trocar de aba ou atualizar sem ação', async () => {
    const avisos = observarAvisos(c.host);
    await apoio.recusarRemocao();
    const texto = textoVisivel('#form-1-recusa-remocao');
    expect(avisos).toEqual([texto]);
    c.fixture.componentInstance.escolhaDaAba.selecionar('HABILITACAO');
    await apoio.atualizar();
    c.fixture.componentInstance.escolhaDaAba.selecionar('INSCRICAO');
    await apoio.atualizar();
    c.store.patchObjectSection('formulario', { ...c.store.draft().formulario });
    await apoio.atualizar();
    expect(avisos).toEqual([texto]);
  });
});

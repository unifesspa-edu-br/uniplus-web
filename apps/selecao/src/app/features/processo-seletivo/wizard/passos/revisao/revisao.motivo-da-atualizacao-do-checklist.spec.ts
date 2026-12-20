import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CenarioDaRevisao,
  CONFORMIDADE_LEGAL_VERDE,
  PROCESSO_ID,
  CONFORMIDADE_VERDE,
  ROTA_CONFORMIDADE,
  ROTA_CONFORMIDADE_LEGAL,
  clicarEm,
  criarProcesso,
  flushProntidao,
  flushProntidaoVerde,
  montarOCenario,
} from './revisao.testing';

const idDoAviso = 'aviso-de-atualizacao-do-checklist';
const pendencias = {
  processoSeletivoId: PROCESSO_ID,
  avisos: [],
  itens: [{ codigo: 'x', dimensao: 'taxa_inscricao', mensagem: 'falta declarar', ok: false }],
};

describe('Atualização do checklist estrutural', () => {
  let cenario: CenarioDaRevisao;

  beforeEach(async () => {
    cenario = await montarOCenario();
    await criarProcesso(cenario);
  });

  afterEach(() => {
    cenario.controller
      .match(ROTA_CONFORMIDADE)
      .forEach((pedido) => pedido.flush(CONFORMIDADE_VERDE));
    cenario.controller
      .match(ROTA_CONFORMIDADE_LEGAL)
      .forEach((pedido) => pedido.flush(CONFORMIDADE_LEGAL_VERDE));
    cenario.controller.verify();
  });

  function tela(): HTMLElement {
    return cenario.fixture.nativeElement as HTMLElement;
  }

  function botao(): HTMLButtonElement {
    return tela().querySelector('sel-conformidade-estrutural button') as HTMLButtonElement;
  }

  async function atualizarComPendencias(): Promise<void> {
    await flushProntidao(cenario, pendencias, CONFORMIDADE_LEGAL_VERDE);
    cenario.fixture.detectChanges();
    clicarEm(cenario, 'Atualizar checklist');
    cenario.fixture.detectChanges();
  }

  it('descreve a atualização quando há pendências', async () => {
    await atualizarComPendencias();
    expect(tela().querySelector(`#${idDoAviso}`)?.textContent).toContain(
      'Atualizando o checklist…',
    );
    expect(botao().getAttribute('aria-describedby')).toBe(idDoAviso);
    await flushProntidaoVerde(cenario);
  });

  it('mostra atualização em vez de sucesso durante a leitura', async () => {
    await flushProntidaoVerde(cenario);
    cenario.fixture.detectChanges();
    clicarEm(cenario, 'Atualizar checklist');
    cenario.fixture.detectChanges();
    expect(tela().querySelector(`#${idDoAviso}`)?.textContent).toContain(
      'Atualizando o checklist…',
    );
    expect(tela().textContent).not.toContain('Nenhuma pendência estrutural.');
    await flushProntidaoVerde(cenario);
  });

  it('retira o aviso e a descrição quando a atualização termina', async () => {
    await atualizarComPendencias();
    expect(tela().querySelector(`#${idDoAviso}`)).not.toBeNull();
    expect(botao().getAttribute('aria-describedby')).toBe(idDoAviso);
    await flushProntidaoVerde(cenario);
    cenario.fixture.detectChanges();
    expect(tela().querySelector(`#${idDoAviso}`)).toBeNull();
    expect(botao().hasAttribute('aria-describedby')).toBe(false);
  });

  it('mantém o botão na ordem de foco durante a leitura', async () => {
    await atualizarComPendencias();
    expect(botao().disabled).toBe(false);
    expect(botao().tabIndex).toBe(0);
    expect(botao().getAttribute('aria-disabled')).toBe('true');
    await flushProntidaoVerde(cenario);
  });

  it('usa o id do aviso uma única vez na página', async () => {
    await atualizarComPendencias();
    expect(tela().querySelectorAll(`#${idDoAviso}`)).toHaveLength(1);
    await flushProntidaoVerde(cenario);
  });
});

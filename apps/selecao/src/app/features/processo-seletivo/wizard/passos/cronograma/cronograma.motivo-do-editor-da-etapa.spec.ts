import { describe, expect, it } from 'vitest';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Motivo no editor da etapa', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function abrirEtapa(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.edicao.escolherFormaDeAvaliacao(tela.cronograma.etapas.at(0), 'HUMANA');
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    tela.detectar();
  }

  function elemento(seletor: string): HTMLElement {
    const encontrado = tela.nativo.querySelector<HTMLElement>(seletor);
    if (!encontrado) throw new Error(`Elemento ausente: ${seletor}`);
    return encontrado;
  }

  function bloquear(): void {
    tela.motivoAtual.set('motivo-da-acao-em-andamento');
    tela.store.salvando.set(true);
    tela.detectar();
  }

  it('descreve o grupo de dados somente quando a edição está parada', () => {
    abrirEtapa();
    const grupo = elemento('#cr-etapa-corpo-0');
    expect(grupo.getAttribute('aria-describedby')).toBeNull();
    bloquear();
    expect(grupo.getAttribute('role')).toBe('group');
    expect(grupo.getAttribute('aria-label')).toBeTruthy();
    expect(grupo.getAttribute('aria-describedby')).toBe('motivo-da-acao-em-andamento');
  });

  it('não repete o motivo no grupo do período e mantém os campos desabilitados', () => {
    abrirEtapa();
    bloquear();
    const janela = elemento('sel-janela-da-etapa');
    const grupo = janela.querySelector('[role="group"]');
    const titulo = elemento('sel-janela-da-etapa h4');
    expect(grupo).not.toBeNull();
    expect(grupo?.getAttribute('aria-labelledby')).toBe(titulo.id);
    expect(titulo.id).toBeTruthy();
    expect(grupo?.getAttribute('aria-describedby')?.split(' ') ?? []).not.toContain(
      'motivo-da-acao-em-andamento',
    );
    for (const id of ['cr-etapa-ini-0', 'cr-etapa-fim-0']) {
      expect(tela.nativo.querySelector<HTMLInputElement>('#' + id)?.disabled).toBe(true);
    }
  });

  it('mantém as descrições dos selects sem repetir o motivo', () => {
    abrirEtapa();
    const selects = ['cr-etapa-tipo-0', 'cr-etapa-carater-0'].map((id) => elemento('#' + id));
    const descricoes = selects.map((select) => select.getAttribute('aria-describedby'));
    bloquear();
    expect(elemento('#cr-etapa-corpo-0').getAttribute('aria-describedby')).toBe(
      'motivo-da-acao-em-andamento',
    );
    selects.forEach((select, indice) => {
      expect((select as HTMLSelectElement).disabled).toBe(true);
      expect(select.getAttribute('aria-describedby')).toBe(descricoes[indice]);
      expect(select.getAttribute('aria-describedby')?.split(' ') ?? []).not.toContain(
        'motivo-da-acao-em-andamento',
      );
    });
  });

  it('mantém as descrições existentes da forma e da regra junto ao motivo', () => {
    abrirEtapa();
    const grupos = [...tela.nativo.querySelectorAll('fieldset')].filter((grupo) =>
      ['Forma de avaliação', 'Regra de consolidação das notas'].includes(
        grupo.querySelector('legend')?.textContent?.trim() ?? '',
      ),
    );
    expect(grupos).toHaveLength(2);
    const descricoes = grupos.map(
      (grupo) => grupo.getAttribute('aria-describedby')?.split(' ') ?? [],
    );
    bloquear();
    grupos.forEach((grupo, indice) => {
      const descricao = grupo.getAttribute('aria-describedby')?.split(' ') ?? [];
      expect(descricao).toContain('motivo-da-acao-em-andamento');
      for (const id of descricoes[indice]) expect(descricao).toContain(id);
    });
  });

  it('não repete ids no bloco da etapa aberta', () => {
    abrirEtapa();
    const bloco = elemento('#cr-etapa-corpo-0');
    const ids = [...bloco.querySelectorAll('[id]')].map((elemento) => elemento.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

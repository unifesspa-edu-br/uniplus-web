import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { CatalogoDeUnidadesDoCadastro } from './catalogos/catalogo-de-unidades-do-cadastro.service';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { ID_AVALIACAO, TIPOS_DE_FASE } from './cronograma.testing';

describe('Motivo da nova fase', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });
  afterEach(() => tela.nativo.remove());
  function botao(): HTMLButtonElement {
    return tela.nativo.querySelector('sel-nova-fase button') as HTMLButtonElement;
  }
  function escolher(): void {
    tela.cronograma.formulario.controls.faseAAcrescentar.setValue(ID_AVALIACAO);
    tela.detectar();
  }
  function conferirMotivo(id: string, texto: string): void {
    expect(botao().getAttribute('aria-disabled')).toBe('true');
    expect(botao().getAttribute('aria-describedby')).toBe(id);
    expect(tela.nativo.querySelector(`#${id}`)?.textContent?.trim()).toBe(texto);
  }
  function recusar(): void {
    const quantidade = tela.cronograma.linhaDoTempo().length;
    botao().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(tela.cronograma.linhaDoTempo()).toHaveLength(quantidade);
  }
  function bloquear(): void {
    tela.motivoAtual.set('motivo-da-acao-em-andamento');
    tela.store.salvando.set(true);
    tela.detectar();
  }
  it('explica a edição parada e mantém o campo desabilitado', () => {
    escolher();
    bloquear();
    expect(botao().getAttribute('aria-disabled')).toBe('true');
    expect(botao().hasAttribute('disabled')).toBe(false);
    expect(botao().getAttribute('aria-describedby')).toBe('motivo-da-acao-em-andamento');
    const select = tela.nativo.querySelector('#cr-nova-fase') as HTMLSelectElement;
    expect(select.disabled).toBe(true);
    expect(select.getAttribute('aria-describedby')).toBe('cr-nova-fase-ajuda');
    const grupo = select.closest('[role=group]');
    expect(grupo?.getAttribute('aria-labelledby')).toBe('cr-nova-fase-titulo');
    expect(grupo?.getAttribute('aria-describedby')).toBe('motivo-da-acao-em-andamento');
    expect(tela.nativo.querySelector('#cr-nova-fase-titulo')?.textContent?.trim()).toBe(
      'Acrescentar fase',
    );
    recusar();
  });
  it('explica a falta de escolha', () => {
    conferirMotivo('cr-nova-fase-sem-escolha', 'Escolha uma fase do catálogo para acrescentá-la.');
    recusar();
  });
  it('acrescenta a fase escolhida com unidades carregadas', () => {
    escolher();
    expect(botao().hasAttribute('aria-disabled')).toBe(false);
    botao().click();
    expect(tela.cronograma.linhaDoTempo()).toHaveLength(1);
  });
  it('explica e recusa durante a carga das unidades', () => {
    escolher();
    TestBed.inject(CatalogoDeUnidadesDoCadastro).carregando.set(true);
    tela.detectar();
    conferirMotivo('cr-nova-fase-carregando-unidades', 'Carregando unidades…');
    recusar();
  });
  it('explica e recusa a falha das unidades', () => {
    escolher();
    TestBed.inject(CatalogoDeUnidadesDoCadastro).erro.set('Falha');
    tela.detectar();
    conferirMotivo(
      'cr-nova-fase-sem-unidades',
      'As unidades não carregaram, e sem elas não é possível acrescentar fase.',
    );
    recusar();
  });
  it('explica quando todas as fases estão na linha do tempo', () => {
    tela.comFases(...TIPOS_DE_FASE.map((fase) => fase.id));
    conferirMotivo(
      'cr-nova-fase-sem-fases-disponiveis',
      'Todas as fases do catálogo já estão na linha do tempo.',
    );
  });
  it('prioriza o motivo da página diante da falta de escolha', () => {
    bloquear();
    expect(botao().getAttribute('aria-describedby')).toBe('motivo-da-acao-em-andamento');
  });
  it('mantém ids únicos no componente', () => {
    const ids = Array.from(
      tela.nativo.querySelectorAll('sel-nova-fase [id]'),
      (elemento) => elemento.id,
    );
    expect(new Set(ids).size).toBe(ids.length);
  });
});

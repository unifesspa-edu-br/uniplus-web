import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  CenarioDoEditorDeFormulario,
  conteudo,
  FAMILIA,
  item,
} from './editor-de-formulario.testing';
import { distribuirRecusas } from './modelo/recusas';

const MOTIVO = 'Uma exigência documental cita este campo.';

function observar(cenario: CenarioDoEditorDeFormulario): MutationObserver {
  const regiao = cenario.tela.querySelector('insc-regiao-de-aviso');
  if (!regiao) throw new Error('Região de aviso não encontrada');
  const observador = new MutationObserver(() => undefined);
  observador.observe(regiao, { childList: true, characterData: true, subtree: true });
  return observador;
}

function paragrafos(observador: MutationObserver): string[] {
  return observador
    .takeRecords()
    .flatMap((registro) =>
      [...registro.addedNodes]
        .filter((no): no is HTMLParagraphElement => no instanceof HTMLParagraphElement)
        .map((no) => no.textContent?.trim() ?? ''),
    );
}

function duasVezes(cenario: CenarioDoEditorDeFormulario, acao: () => void, texto: string): void {
  const observador = observar(cenario);
  acao();
  cenario.detectar();
  const primeira = paragrafos(observador);
  acao();
  cenario.detectar();
  const segunda = paragrafos(observador);
  expect(primeira).toEqual([texto]);
  expect(segunda).toEqual(primeira);
  observador.disconnect();
}

function emitirRemocao(cenario: CenarioDoEditorDeFormulario, seletor: string): void {
  const componente = cenario.fixture.debugElement.query(By.css(seletor));
  expect(componente).not.toBeNull();
  componente.triggerEventHandler('remover', undefined);
}

describe('EditorDeFormularioComponent: avisos repetidos', () => {
  let cenario: CenarioDoEditorDeFormulario;

  beforeEach(() => {
    cenario = CenarioDoEditorDeFormulario.preparar();
    cenario.montar();
  });

  it('repete a recusa de remoção de campo travado', () => {
    cenario.entrada('remocoesTravadas', new Map([['A', MOTIVO]]));
    cenario.detectar();
    duasVezes(
      cenario,
      () => emitirRemocao(cenario, 'insc-entradas-da-secao insc-item-do-formulario'),
      MOTIVO,
    );
  });

  it('repete a recusa de remoção de grupo travado', () => {
    const grupo = { ...FAMILIA, subitens: [item('RENDA', 0, { paginaCodigo: null })] };
    cenario.entrada('conteudo', { ...conteudo, grupos: [grupo] });
    cenario.entrada('remocoesTravadas', new Map([['RENDA', MOTIVO]]));
    cenario.detectar();
    duasVezes(
      cenario,
      () => emitirRemocao(cenario, 'insc-grupo-do-formulario'),
      `O grupo “Família” não pode ser removido: ${MOTIVO}`,
    );
    expect(cenario.tela.textContent).toContain(
      `O grupo “Família” não pode ser removido: ${MOTIVO}`,
    );
  });

  it('repete a recusa de edição', () => {
    duasVezes(
      cenario,
      () => cenario.clicar('f-item-B-subir'),
      '“Campo B” cita “A”, que ficaria depois. Mova primeiro o campo citado.',
    );
  });

  it('repete a recusa de remoção de campo travado dentro de grupo', () => {
    const grupo = { ...FAMILIA, subitens: [item('RENDA', 0, { paginaCodigo: null })] };
    cenario.entrada('conteudo', { ...conteudo, grupos: [grupo] });
    cenario.entrada('remocoesTravadas', new Map([['RENDA', MOTIVO]]));
    cenario.detectar();
    duasVezes(
      cenario,
      () => emitirRemocao(cenario, 'insc-campos-do-grupo insc-item-do-formulario'),
      MOTIVO,
    );
  });

  it('repete o acréscimo de seção no fim', () => {
    const botao = [...cenario.tela.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Acrescentar seção'),
    );
    expect(botao).toBeDefined();
    duasVezes(cenario, () => botao?.click(), 'Seção nova acrescentada antes da revisão e aceite.');
  });

  it('anuncia a retirada de pressuposto', () => {
    cenario.entrada('conteudo', { ...conteudo, pressupostos: ['C'] });
    cenario.detectar();
    const observador = observar(cenario);
    const botao = cenario.tela.querySelector(
      '[aria-label="Retirar o pressuposto C"]',
    ) as HTMLButtonElement;
    botao.click();
    cenario.detectar();
    expect(paragrafos(observador)).toEqual(['“C” deixou de ser pressuposto.']);
    observador.disconnect();
  });

  it('não altera a região sem ação nova', () => {
    const observador = observar(cenario);
    cenario.entrada('conteudo', { ...conteudo });
    cenario.entrada(
      'recusas',
      distribuirRecusas([{ field: 'itens[0]', message: 'Revise o campo.' }], conteudo),
    );
    cenario.entrada('disabled', true);
    cenario.detectar();
    cenario.detectar();
    cenario.detectar();
    expect(observador.takeRecords()).toEqual([]);
    observador.disconnect();
  });

  it('mostra o mesmo texto sem criar outra leitura', () => {
    cenario.clicar('f-item-B-subir');
    cenario.detectar();
    const visivel = cenario.tela.querySelector('.editor-formulario__anuncio');
    const regioes = cenario.tela.querySelectorAll('insc-regiao-de-aviso[aria-live]');
    expect(regioes).toHaveLength(1);
    expect(visivel?.getAttribute('aria-hidden')).toBe('true');
    expect(visivel?.textContent?.trim()).toBe(
      regioes[0].querySelector('p:last-child')?.textContent?.trim(),
    );
  });
});

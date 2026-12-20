import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { fase, ID_CPF } from '../fase.testing';

describe('motivo no editor da exigência', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((montada) => {
    tela = montada;
  });

  function preparar(): void {
    tela.comCronograma(fase({}));
    tela.documentos().escolherDocumento(ID_CPF);
    tela.documentos().acrescentarDocumento();
    tela.detectar();
    const escolha = tela.nativo.querySelector<HTMLSelectElement>('select[id*="doc-exigido-de-"]');
    if (!escolha) throw new Error('Seleção da exigência ausente');
    escolha.value = 'quem';
    escolha.dispatchEvent(new Event('change'));
  }

  it('liga o editor ao motivo quando a edição está parada', () => {
    preparar();
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
    expect(
      tela.nativo
        .querySelector('insc-editor-de-condicoes fieldset')
        ?.getAttribute('aria-describedby'),
    ).toBe('motivo-da-edicao');
    expect(tela.nativo.querySelectorAll('#motivo-da-edicao')).toHaveLength(1);
  });

  it('mantém o grupo sem descrição e a remoção disponível quando a edição está liberada', () => {
    preparar();
    const editor = tela.nativo.querySelector('sel-editor-da-exigencia');
    const grupo = editor?.querySelector('.doc-item__eixos');
    const botao = editor?.querySelector<HTMLButtonElement>('button');
    expect(grupo?.getAttribute('role')).toBe('group');
    expect(grupo?.getAttribute('aria-describedby')).toBeNull();
    expect(botao?.getAttribute('aria-disabled')).toBeNull();
    expect(botao?.disabled).toBe(false);
  });

  it('descreve os campos e impede a remoção quando a edição está parada', () => {
    preparar();
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
    const editor = tela.nativo.querySelector('sel-editor-da-exigencia');
    if (!editor) throw new Error('Editor ausente');
    const grupo = editor.querySelector('.doc-item__eixos');
    const botao = editor.querySelector<HTMLButtonElement>('button');
    if (!grupo || !botao) throw new Error('Grupo ou botão ausente');
    expect(grupo.getAttribute('role')).toBe('group');
    expect(grupo.getAttribute('aria-describedby')).toBe(aviso.id);
    expect(editor.querySelector('.doc-item__name')?.id).toBe(grupo.getAttribute('aria-labelledby'));
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe(aviso.id);
    expect(botao.disabled).toBe(false);
    botao.click();
    tela.detectar();
    expect(tela.nativo.querySelector('sel-editor-da-exigencia')).not.toBeNull();
    expect(editor.querySelector<HTMLSelectElement>('select[id*="doc-exigido-de-"]')?.disabled).toBe(
      true,
    );
    expect(
      editor.querySelector<HTMLSelectElement>('select[id*="doc-obrigatorio-"]')?.disabled,
    ).toBe(true);
  });
});

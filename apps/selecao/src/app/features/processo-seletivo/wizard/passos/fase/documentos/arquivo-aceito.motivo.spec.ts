import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { CatalogoDosFormatosPermitidos } from '../../cronograma/catalogos/catalogo-dos-formatos-permitidos.service';
import { ArquivoAceitoComponent } from './arquivo-aceito.component';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';

function montar(desabilitado: boolean, motivo: string | null = null, falhou = false) {
  const escrever = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ExigenciasDaFaseStore,
        useValue: {
          exigenciaDoDocumento: () => ({
            formatosPermitidos: {
              tipo: 'lista',
              itens: [{ formato: 'PDF', tamanhoMaximoBytes: null }],
            },
            formatosHerdados: true,
            tamanhoMaximoBytes: null,
          }),
          formatosForaDoContrato: () => ['DOCX'],
          escreverExigencia: escrever,
        },
      },
      {
        provide: CatalogoDosFormatosPermitidos,
        useValue: {
          carregar: vi.fn(),
          repetir: vi.fn(),
          erro: signal(falhou ? 'Falha na leitura.' : null),
          situacao: signal(falhou ? 'falhou' : 'pronto'),
          formatos: signal([{ codigo: 'PDF', rotulo: 'PDF' }]),
        },
      },
    ],
  });
  const tela = TestBed.createComponent(ArquivoAceitoComponent);
  tela.componentRef.setInput('documentoId', 'documento');
  tela.componentRef.setInput('idBase', 'arquivo');
  tela.componentRef.setInput('desabilitado', desabilitado);
  tela.componentRef.setInput('idDoMotivo', motivo);
  tela.detectChanges();
  return { tela, escrever, elemento: tela.nativeElement as HTMLElement };
}

describe('motivo nos formatos aceitos', () => {
  it('mantém a nova tentativa desabilitada e a confirmação no Tab com edição parada', () => {
    const { elemento } = montar(true, 'motivo', true);
    const tentativa = elemento.querySelector<HTMLButtonElement>(
      'ui-falha-de-leitura-do-campo button',
    );
    const confirmacao = elemento.querySelector<HTMLButtonElement>('button.btn');
    expect(tentativa).toBeTruthy();
    expect(tentativa?.closest('fieldset')?.getAttribute('role')).toBe('none');
    expect(tentativa?.matches(':disabled')).toBe(true);
    expect(confirmacao?.getAttribute('aria-disabled')).toBe('true');
    expect(confirmacao?.disabled).toBe(false);
  });
  it('mantém controles ativos sem motivo', () => {
    const { elemento } = montar(false);
    const botao = elemento.querySelector('button');
    expect(botao?.getAttribute('aria-disabled')).toBeNull();
    expect(botao?.getAttribute('aria-describedby')).toBeNull();
    expect([...elemento.querySelectorAll('input')].every((campo) => !campo.disabled)).toBe(true);
  });

  it('desabilita campos e descreve o botão sem bloquear seu foco ou ação protegida', () => {
    const { elemento, escrever } = montar(true, 'motivo');
    const aviso = document.createElement('p');
    aviso.id = 'motivo';
    elemento.append(aviso);
    const botao = elemento.querySelector('button');
    expect(elemento.querySelector('fieldset')?.disabled).toBe(false);
    expect([...elemento.querySelectorAll('input')].every((campo) => campo.disabled)).toBe(true);
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.disabled).toBe(false);
    expect(botao?.getAttribute('aria-describedby')).toBe(aviso.id);
    expect(elemento.querySelector('#motivo')).toBe(aviso);
    botao?.click();
    expect(escrever).not.toHaveBeenCalled();
  });

  it('mantém botão indisponível sem descrição quando não há id', () => {
    const { elemento } = montar(true);
    expect(elemento.querySelector('button')?.getAttribute('aria-disabled')).toBe('true');
    expect(elemento.querySelector('button')?.getAttribute('aria-describedby')).toBeNull();
  });
});

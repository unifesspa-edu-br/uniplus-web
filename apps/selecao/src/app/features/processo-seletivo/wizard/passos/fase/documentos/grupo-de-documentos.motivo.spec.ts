import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { regraDoRascunho } from '../../../shared/exigencias/exigencias.testing';
import { GrupoDeDocumentosComponent } from './grupo-de-documentos.component';

function montar() {
  const fixture = TestBed.createComponent(GrupoDeDocumentosComponent);
  fixture.componentRef.setInput(
    'grupo',
    regraDoRascunho({ forma: 'QUANTIDADE_MINIMA_DE_ITENS', quantidadeMinima: 1 }),
  );
  fixture.componentRef.setInput('itens', [
    { identificador: 'a', nome: 'A' },
    { identificador: 'b', nome: 'B' },
  ]);
  fixture.componentRef.setInput('disponiveis', [{ identificador: 'c', nome: 'C' }]);
  fixture.componentRef.setInput('formas', []);
  fixture.componentRef.setInput('situacao', 'pronto');
  fixture.detectChanges();
  return fixture;
}

describe('motivos do grupo de documentos', () => {
  it('descreve a edição parada e impede retirar e incluir', () => {
    const fixture = montar();
    const aviso = document.createElement('p');
    aviso.id = 'motivo';
    fixture.nativeElement.appendChild(aviso);
    const retirar = vi.fn();
    const incluir = vi.fn();
    fixture.componentInstance.retirar.subscribe(retirar);
    fixture.componentInstance.incluir.subscribe(incluir);
    fixture.componentInstance.documentoEscolhido.set('c');
    fixture.componentRef.setInput('desabilitado', true);
    fixture.componentRef.setInput('idDoMotivo', 'motivo');
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('fieldset')?.getAttribute('aria-describedby')).toBe('motivo');
    expect(tela.querySelector('#motivo')).toBeTruthy();
    for (const botao of tela.querySelectorAll<HTMLButtonElement>('button')) {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.disabled).toBe(false);
      expect(botao.getAttribute('aria-describedby')).toBe('motivo');
      botao.click();
    }
    expect(retirar).not.toHaveBeenCalled();
    expect(incluir).not.toHaveBeenCalled();
    expect(tela.querySelector<HTMLInputElement>('input[type=number]')?.disabled).toBe(true);
    expect(tela.querySelector('select')?.disabled).toBe(true);
  });

  it('explica por que o último documento não pode ser retirado', () => {
    const fixture = montar();
    fixture.componentRef.setInput('itens', [{ identificador: 'a', nome: 'A' }]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const botao = tela.querySelector<HTMLButtonElement>('[aria-label^="Retirar"]');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.disabled).toBe(false);
    const retirar = vi.fn();
    fixture.componentInstance.retirar.subscribe(retirar);
    botao?.click();
    expect(retirar).not.toHaveBeenCalled();
    expect(
      tela.querySelector(`[id="${botao?.getAttribute('aria-describedby')}"]`)?.textContent,
    ).toContain('Um grupo precisa manter pelo menos um documento.');
  });

  it('explica a ausência de escolha e de documentos disponíveis', () => {
    const fixture = montar();
    const tela = fixture.nativeElement as HTMLElement;
    const botao = tela.querySelector<HTMLButtonElement>('.btn--secondary');
    const incluir = vi.fn();
    fixture.componentInstance.incluir.subscribe(incluir);
    botao?.click();
    expect(incluir).not.toHaveBeenCalled();
    expect(
      tela.querySelector(`[id="${botao?.getAttribute('aria-describedby')}"]`)?.textContent,
    ).toContain('Escolha um documento antes de incluí-lo no grupo.');
    fixture.componentRef.setInput('disponiveis', []);
    fixture.detectChanges();
    expect(
      tela.querySelector(`[id="${botao?.getAttribute('aria-describedby')}"]`)?.textContent,
    ).toContain('Não há outro documento');
    botao?.click();
    expect(incluir).not.toHaveBeenCalled();
    const aviso = document.createElement('p');
    aviso.id = 'motivo';
    tela.appendChild(aviso);
    fixture.componentRef.setInput('desabilitado', true);
    fixture.componentRef.setInput('idDoMotivo', 'motivo');
    fixture.detectChanges();
    expect(botao?.getAttribute('aria-describedby')).toBe('motivo');
    expect(tela.querySelector('#motivo')).toBeTruthy();
    botao?.click();
    expect(incluir).not.toHaveBeenCalled();
  });

  it('permite retirar e incluir quando disponíveis', () => {
    const fixture = montar();
    const retirar = vi.fn();
    const incluir = vi.fn();
    fixture.componentInstance.retirar.subscribe(retirar);
    fixture.componentInstance.incluir.subscribe(incluir);
    fixture.componentInstance.documentoEscolhido.set('c');
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('fieldset')?.getAttribute('aria-describedby')).toBeNull();
    for (const botao of tela.querySelectorAll<HTMLButtonElement>('button')) {
      expect(botao.getAttribute('aria-disabled')).toBeNull();
      expect(botao.getAttribute('aria-describedby')).toBeNull();
    }
    tela.querySelector<HTMLButtonElement>('[aria-label^="Retirar"]')?.click();
    tela.querySelector<HTMLButtonElement>('.btn--secondary')?.click();
    expect(retirar).toHaveBeenCalledWith('a');
    expect(incluir).toHaveBeenCalledWith('c');
  });

  it('mantém ids distintos entre dois grupos', () => {
    const primeiro = montar();
    const segundo = montar();
    segundo.componentRef.setInput(
      'grupo',
      regraDoRascunho({
        identificadorNoRascunho: 'outro',
        forma: 'QUANTIDADE_MINIMA_DE_ITENS',
        quantidadeMinima: 1,
      }),
    );
    primeiro.componentRef.setInput('itens', [{ identificador: 'a', nome: 'A' }]);
    segundo.componentRef.setInput('itens', [{ identificador: 'b', nome: 'B' }]);
    primeiro.componentRef.setInput('disponiveis', []);
    segundo.componentRef.setInput('disponiveis', []);
    primeiro.detectChanges();
    segundo.detectChanges();
    const ids = [primeiro, segundo].flatMap((fixture) =>
      Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('[id]'),
        (elemento) => elemento.id,
      ),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('descreve o carregamento das formas', () => {
    const fixture = montar();
    fixture.componentRef.setInput('situacao', 'carregando');
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelectorAll('fieldset')[1].getAttribute('aria-describedby')).toBe(
      tela.querySelector('[role=status]')?.id,
    );
  });

  it.each(['carregando', 'falhou'] as const)(
    'prioriza a edição parada sobre a situação %s',
    (situacao) => {
      const fixture = montar();
      fixture.componentRef.setInput('situacao', situacao);
      fixture.componentRef.setInput('erro', situacao === 'falhou' ? 'Falha na leitura.' : null);
      fixture.detectChanges();
      const tela = fixture.nativeElement as HTMLElement;
      const grupo = tela.querySelectorAll('fieldset')[1];
      const descricao = grupo.getAttribute('aria-describedby');
      expect(descricao).toBeTruthy();
      expect(tela.querySelector(`[id="${descricao}"]`)).toBeTruthy();
      const aviso = document.createElement('p');
      aviso.id = 'motivo';
      tela.appendChild(aviso);
      fixture.componentRef.setInput('desabilitado', true);
      fixture.componentRef.setInput('idDoMotivo', aviso.id);
      fixture.detectChanges();
      expect(grupo.disabled).toBe(true);
      expect(tela.querySelector('fieldset')?.getAttribute('aria-describedby')).toBe(aviso.id);
      expect(grupo.getAttribute('aria-describedby')).toBeNull();
    },
  );
});

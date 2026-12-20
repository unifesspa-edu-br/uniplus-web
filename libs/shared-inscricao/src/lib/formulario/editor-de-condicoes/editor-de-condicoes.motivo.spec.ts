import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { EditorDeCondicoesComponent } from './editor-de-condicoes';

const DADO = {
  codigo: 'PCD',
  nome: 'Pessoa com deficiência',
  tipoDominio: 'BOOLEANO' as const,
  operadoresAdmitidos: [{ codigo: 'IGUAL', rotulo: 'é' }],
  valores: [],
  coletavel: true,
};
const CONDICOES = [1, 2].map((clausula) => ({
  clausula,
  dado: 'PCD',
  operador: 'IGUAL',
  valor: 'true',
}));

describe('motivo no editor de condições', () => {
  function montar(parado: boolean, motivo: string | null = 'motivo') {
    const fixture = TestBed.createComponent(EditorDeCondicoesComponent);
    fixture.componentRef.setInput('condicoes', []);
    fixture.componentRef.setInput('dados', []);
    fixture.componentRef.setInput('idBase', 'teste');
    fixture.componentRef.setInput('disabled', parado);
    if (motivo !== null) fixture.componentRef.setInput('idDoMotivo', motivo);
    fixture.detectChanges();
    return fixture;
  }

  function comCondicoes(parado: boolean, motivo: string | null = 'motivo') {
    const fixture = montar(parado, motivo);
    fixture.componentRef.setInput('dados', [DADO]);
    fixture.componentRef.setInput('condicoes', CONDICOES);
    fixture.detectChanges();
    return fixture;
  }

  function acoes(raiz: HTMLElement): HTMLButtonElement[] {
    return Array.from(raiz.querySelectorAll('button')).filter((botao) =>
      /Remover condição|Acrescentar condição|Remover esta alternativa|Acrescentar alternativa/u.test(
        botao.textContent ?? '',
      ),
    );
  }

  function conferirAcaoParada(botao: HTMLButtonElement): void {
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('motivo');
    botao.click();
  }

  function somenteDadoCitado() {
    const fixture = comCondicoes(true);
    fixture.componentRef.setInput('dados', [
      { ...DADO, soSeMantemOndeJaCitado: 'FORA_DO_ALCANCE' },
    ]);
    fixture.detectChanges();
    return fixture;
  }

  it('explica e recusa cada ação enquanto a edição está parada', () => {
    const fixture = comCondicoes(true);
    const emissao = vi.fn();
    fixture.componentInstance.condicoesChange.subscribe(emissao);
    const botoes = acoes(fixture.nativeElement as HTMLElement);
    expect(botoes).toHaveLength(7);
    for (const botao of botoes) conferirAcaoParada(botao);
    expect(emissao).not.toHaveBeenCalled();
    expect(
      (fixture.componentInstance as unknown as { remocoesFeitas: () => number }).remocoesFeitas(),
    ).toBe(0);
  });

  it('mantém o bloqueio nativo sem motivo e retira o motivo ao liberar', () => {
    const fixture = comCondicoes(true, null);
    const raiz = fixture.nativeElement as HTMLElement;
    for (const botao of acoes(raiz)) {
      expect(botao.disabled).toBe(true);
      expect(botao.getAttribute('aria-disabled')).toBeNull();
    }
    fixture.componentRef.setInput('idDoMotivo', 'motivo');
    fixture.componentRef.setInput('disabled', false);
    fixture.detectChanges();
    expect(raiz.querySelector('fieldset')?.getAttribute('aria-describedby')).toBeNull();
    expect(acoes(raiz).every((botao) => !botao.hasAttribute('aria-disabled'))).toBe(true);
  });

  it('explica quando os dados só podem ser mantidos onde já são citados', () => {
    const fixture = somenteDadoCitado();
    const raiz = fixture.nativeElement as HTMLElement;
    const aviso = raiz.querySelectorAll('#teste-sem-dado');
    expect(aviso).toHaveLength(1);
    expect(aviso[0].textContent).toContain(
      'Não há dado do candidato disponível para montar esta condição.',
    );
    for (const botao of acoes(raiz).filter((item) => item.textContent?.includes('Acrescentar'))) {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.getAttribute('aria-describedby')).toBe('motivo teste-sem-dado');
    }
  });

  it('liga o conjunto e a ação ao motivo quando a edição está parada', () => {
    const fixture = montar(true);
    const raiz = fixture.nativeElement as HTMLElement;
    const aviso = document.createElement('p');
    aviso.id = 'motivo';
    raiz.append(aviso);
    expect(raiz.querySelector('fieldset')?.getAttribute('aria-describedby')).toBe('motivo');
    const botao = raiz.querySelector<HTMLButtonElement>('button');
    expect(botao?.disabled).toBe(false);
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.getAttribute('aria-describedby')).toBe('motivo teste-sem-dado');
    expect(raiz.querySelectorAll('#motivo')).toHaveLength(1);
  });

  it('recusa a ação sem dados e mostra a explicação', () => {
    const fixture = montar(false);
    fixture.componentRef.setInput('textoSemDados', 'Sem dados neste teste.');
    fixture.detectChanges();
    const emissao = vi.fn();
    fixture.componentInstance.condicoesChange.subscribe(emissao);
    const raiz = fixture.nativeElement as HTMLElement;
    const botao = raiz.querySelector('button') as HTMLButtonElement;
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('teste-sem-dado');
    botao.click();
    expect(emissao).not.toHaveBeenCalled();
    expect(raiz.querySelector('#teste-sem-dado')?.textContent).toContain('Sem dados neste teste.');
  });
});

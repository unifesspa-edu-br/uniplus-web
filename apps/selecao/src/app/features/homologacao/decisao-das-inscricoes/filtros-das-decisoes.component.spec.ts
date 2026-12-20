import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { proverVocabulariosDaApuracao } from './vocabularios-da-apuracao.testing';
import { FiltrosDasDecisoesComponent } from './filtros-das-decisoes.component';
import { FILTRO_PADRAO_DAS_DECISOES } from './filtro-das-decisoes';

describe('FiltrosDasDecisoesComponent', () => {
  let fixture: ComponentFixture<FiltrosDasDecisoesComponent>;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [proverVocabulariosDaApuracao()] });
    fixture = TestBed.createComponent(FiltrosDasDecisoesComponent);
    fixture.componentRef.setInput('filtro', FILTRO_PADRAO_DAS_DECISOES);
    fixture.componentRef.setInput('erroDoNumero', '');
    fixture.detectChanges();
  });
  it('explica que os filtros estão no estado inicial e não emite ao limpar', () => {
    const emitir = vi.spyOn(fixture.componentInstance.filtroMudou, 'emit');
    const botao = fixture.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement;
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('sem-filtro-a-limpar');
    expect(fixture.nativeElement.querySelector('#sem-filtro-a-limpar').textContent).toBe(
      'Os filtros já estão no estado inicial; não há o que limpar.',
    );
    botao.click();
    expect(emitir).not.toHaveBeenCalled();
  });
  it('emite só o campo alterado', () => {
    const emitir = vi.spyOn(fixture.componentInstance.filtroMudou, 'emit');
    const selects = fixture.nativeElement.querySelectorAll(
      'select',
    ) as NodeListOf<HTMLSelectElement>;
    selects[0].value = 'DEFERIR';
    selects[0].dispatchEvent(new Event('change'));
    expect(emitir).toHaveBeenLastCalledWith({ sugestao: 'DEFERIR' });
    selects[1].value = 'COM_PARECER';
    selects[1].dispatchEvent(new Event('change'));
    expect(emitir).toHaveBeenLastCalledWith({
      situacaoDoParecer: 'COM_PARECER',
    });
  });
  it('emite apenas cada escolha feita em sequência', () => {
    const emitir = vi.spyOn(fixture.componentInstance.filtroMudou, 'emit');
    const selects = fixture.nativeElement.querySelectorAll(
      'select',
    ) as NodeListOf<HTMLSelectElement>;
    selects[0].value = 'DEFERIR';
    selects[0].dispatchEvent(new Event('change'));
    selects[1].value = 'COM_PARECER';
    selects[1].dispatchEvent(new Event('change'));
    expect(emitir.mock.calls).toEqual([
      [{ sugestao: 'DEFERIR' }],
      [{ situacaoDoParecer: 'COM_PARECER' }],
    ]);
  });
  it('só emite o número ao confirmar e limpa o filtro', () => {
    const emitir = vi.spyOn(fixture.componentInstance.filtroMudou, 'emit');
    const campo = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    campo.value = '123';
    campo.dispatchEvent(new Event('input'));
    expect(emitir).not.toHaveBeenCalled();
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(emitir).toHaveBeenCalledWith({
      numeroDaInscricao: '123',
    });
    fixture.componentRef.setInput('filtro', {
      ...FILTRO_PADRAO_DAS_DECISOES,
      numeroDaInscricao: '123',
    });
    fixture.detectChanges();
    const botao = fixture.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement;
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
    botao.click();
    expect(campo.value).toBe('');
    expect(emitir).toHaveBeenLastCalledWith(FILTRO_PADRAO_DAS_DECISOES);
  });
  it('associa o erro ao campo', () => {
    fixture.componentRef.setInput('erroDoNumero', 'Número inválido');
    fixture.detectChanges();
    const campo = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(
      fixture.nativeElement.querySelector(`#${campo.getAttribute('aria-describedby')}`).textContent,
    ).toContain('Número inválido');
  });
  it('usa os rótulos recebidos e emite null ao escolher Todas', () => {
    const emitir = vi.spyOn(fixture.componentInstance.filtroMudou, 'emit');
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    expect(
      Array.from(select.options).find((opcao) => opcao.value === 'DEFERIR')?.textContent,
    ).toContain('Sugere deferir');
    select.value = '';
    select.dispatchEvent(new Event('change'));
    expect(emitir).toHaveBeenLastCalledWith({ sugestao: null });
  });
});

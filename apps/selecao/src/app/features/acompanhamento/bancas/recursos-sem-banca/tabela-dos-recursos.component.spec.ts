import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import {
  SELECAO_BASE_PATH,
  QuemEscolheABancaDoRecursoCodigo,
  TipoMotivoDeDecisaoCodigo,
  type RecursoSemBancaDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { linhaDoRecurso } from './linha-do-recurso';
import { TabelaDosRecursosComponent } from './tabela-dos-recursos.component';

const recurso: RecursoSemBancaDto = {
  processoId: 'p',
  julgamentoId: 'j',
  numeroInscricao: '123',
  recebidoEm: '2027-01-01T00:00:00Z',
  contestado: {
    fase: { id: 'f', nome: 'Fase' },
    tipoDeDecisao: { codigo: TipoMotivoDeDecisaoCodigo.HETEROIDENTIFICACAO, rotulo: 'Resultado' },
  },
  acoes: [],
  bancas: [],
};

function mostrar(item: RecursoSemBancaDto): HTMLElement {
  const fixture = TestBed.createComponent(TabelaDosRecursosComponent);
  fixture.componentRef.setInput('linhas', [linhaDoRecurso(item)]);
  fixture.componentRef.setInput('faseId', 'f');
  fixture.componentRef.setInput('idDoImpedimento', null);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('Ações dos recursos', () => {
  it.each([
    [['ENCAMINHAR'], QuemEscolheABancaDoRecursoCodigo.SISTEMA, ['Encaminhar']],
    [['INDICAR_BANCA'], QuemEscolheABancaDoRecursoCodigo.SISTEMA, ['Indicar banca']],
    [['INDICAR_BANCA'], QuemEscolheABancaDoRecursoCodigo.UNIDADE, ['Indicar banca']],
    [
      ['ENCAMINHAR', 'INDICAR_BANCA'],
      QuemEscolheABancaDoRecursoCodigo.UNIDADE,
      ['Encaminhar', 'Indicar banca'],
    ],
    [[], QuemEscolheABancaDoRecursoCodigo.UNIDADE, []],
  ] as const)('mostra somente as ações recebidas: %s, %s', (acoes, codigo, esperados) => {
    const host = mostrar({ ...recurso, acoes, quemEscolheABanca: { codigo, rotulo: codigo } });
    expect(Array.from(host.querySelectorAll('button')).map((b) => b.textContent?.trim())).toEqual(
      esperados,
    );
  });

  it('informa recurso sem ação e campos opcionais ausentes', () => {
    const host = mostrar(recurso);
    expect(host.textContent).toContain('Este recurso ainda não tem banca definida.');
    expect(host.textContent).toContain('Não informada');
  });

  it('informa quando nenhuma banca pode receber o recurso', () => {
    const host = mostrar({ ...recurso, acoes: ['INDICAR_BANCA'] });
    expect(host.textContent).toContain('Nenhuma banca pode receber este recurso agora.');
  });

  it('reinicia a indicação ao trocar de recurso ou de página', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const fixture = TestBed.createComponent(TabelaDosRecursosComponent);
    const item = {
      ...recurso,
      acoes: ['INDICAR_BANCA'],
      bancas: [{ bancaId: 'b', nome: 'Banca', numero: 1, podeReceber: true }],
    };
    const linhas = [linhaDoRecurso(item), linhaDoRecurso({ ...item, julgamentoId: 'j2' })];
    fixture.componentRef.setInput('linhas', linhas);
    fixture.componentRef.setInput('faseId', 'f');
    fixture.componentRef.setInput('idDoImpedimento', null);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const botoes = () => Array.from(host.querySelectorAll('button'));
    botoes()[0].click();
    fixture.detectChanges();
    host.querySelector<HTMLInputElement>('input')?.click();
    fixture.detectChanges();
    botoes()
      .find((botao) => botao.textContent?.includes('Continuar'))
      ?.click();
    fixture.detectChanges();
    botoes()[1].click();
    fixture.detectChanges();
    expect(host.querySelector<HTMLInputElement>('input')?.checked).toBe(false);
    expect(host.textContent).not.toContain('Confirmar indicação');
    host.querySelector<HTMLInputElement>('input')?.click();
    fixture.detectChanges();
    botoes()[1].click();
    fixture.detectChanges();
    expect(host.querySelector('sel-indicacao-da-banca-do-recurso')).toBeNull();
    botoes()[1].click();
    fixture.detectChanges();
    expect(host.querySelector<HTMLInputElement>('input')?.checked).toBe(false);
    fixture.componentRef.setInput('linhas', [linhas[1]]);
    fixture.detectChanges();
    expect(host.querySelector('sel-indicacao-da-banca-do-recurso')).toBeNull();
  });

  it.each([true, false])(
    'ao reler, preserva o foco conforme esteja na indicação (%s)',
    (dentro) => {
      TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: SELECAO_BASE_PATH, useValue: '' },
        ],
      });
      const fixture = TestBed.createComponent(TabelaDosRecursosComponent);
      const linha = linhaDoRecurso({
        ...recurso,
        acoes: ['INDICAR_BANCA'],
        bancas: [{ bancaId: 'b', nome: 'Banca', numero: 1, podeReceber: true }],
      });
      fixture.componentRef.setInput('linhas', [linha]);
      fixture.componentRef.setInput('faseId', 'f');
      fixture.componentRef.setInput('idDoImpedimento', null);
      document.body.appendChild(fixture.nativeElement);
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;
      host.querySelector<HTMLButtonElement>('button')?.click();
      fixture.detectChanges();
      TestBed.tick();
      const externo = document.createElement('button');
      document.body.appendChild(externo);
      if (!dentro) externo.focus();
      fixture.componentRef.setInput('linhas', [
        linhaDoRecurso({ ...recurso, julgamentoId: 'outro' }),
      ]);
      fixture.detectChanges();
      TestBed.tick();
      expect(host.querySelector('sel-indicacao-da-banca-do-recurso')).toBeNull();
      expect(document.activeElement).toBe(dentro ? host.querySelector('[role=region]') : externo);
      fixture.destroy();
      host.remove();
      externo.remove();
    },
  );

  it('mantém o foco ao mudar de etapa e ao cancelar a indicação', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const fixture = TestBed.createComponent(TabelaDosRecursosComponent);
    fixture.componentRef.setInput('linhas', [
      linhaDoRecurso({
        ...recurso,
        acoes: ['INDICAR_BANCA'],
        bancas: [{ bancaId: 'b', nome: 'Banca', numero: 1, podeReceber: true }],
      }),
    ]);
    fixture.componentRef.setInput('faseId', 'f');
    fixture.componentRef.setInput('idDoImpedimento', null);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const botao = (texto: string) => {
      const encontrado = Array.from(host.querySelectorAll('button')).find(
        (item) => item.textContent?.trim() === texto,
      );
      if (!encontrado) throw new Error(`Botão não encontrado: ${texto}`);
      return encontrado;
    };
    const abertura = botao('Indicar banca');
    expect(abertura.getAttribute('aria-expanded')).toBe('false');
    abertura.click();
    fixture.detectChanges();
    TestBed.tick();
    expect(abertura.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(host.querySelector('h2'));
    expect(host.querySelector('h2')?.textContent).toContain('123');
    host.querySelector<HTMLInputElement>('input')?.click();
    fixture.detectChanges();
    botao('Continuar').click();
    fixture.detectChanges();
    TestBed.tick();
    expect(document.activeElement).toBe(host.querySelector('h2'));
    botao('Voltar').click();
    fixture.detectChanges();
    TestBed.tick();
    expect(document.activeElement).toBe(host.querySelector('h2'));
    botao('Cancelar').click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(abertura);
    expect(abertura.getAttribute('aria-expanded')).toBe('false');
    fixture.destroy();
    host.remove();
  });

  it('leva o foco ao título da fase quando a lista desaparece', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const fixture = TestBed.createComponent(TabelaDosRecursosComponent);
    fixture.componentRef.setInput('linhas', [
      linhaDoRecurso({
        ...recurso,
        acoes: ['INDICAR_BANCA'],
        bancas: [{ bancaId: 'b', nome: 'Banca', numero: 1, podeReceber: true }],
      }),
    ]);
    fixture.componentRef.setInput('faseId', 'f');
    fixture.componentRef.setInput('idDoImpedimento', null);
    const fase = document.createElement('section');
    fase.innerHTML = '<h2 tabindex="-1">Fase</h2>';
    fase.appendChild(fixture.nativeElement);
    document.body.appendChild(fase);
    fixture.detectChanges();
    fase.querySelector<HTMLButtonElement>('button')?.click();
    fixture.detectChanges();
    TestBed.tick();
    fixture.destroy();
    expect(document.activeElement).toBe(fase.querySelector('h2'));
    fase.remove();
  });
});

import type { WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { beforeEach, describe, expect, it } from 'vitest';
import { RegraDeDeliberacaoComponent } from './regra-de-deliberacao.component';
import { ATO_INDIVIDUAL, COLEGIADA } from './regra-de-deliberacao.testing';
import { fornecerVocabulariosDaRegra } from './vocabularios-da-regra.testing';
import { VocabulariosDaRegra } from './vocabularios-da-regra.service';

/** O estado dos vocabulários simulados deste teste, para o cenário trocar. */
const estadoDasListas = (nome: 'pronta' | 'indisponivel') =>
  TestBed.inject(VocabulariosDaRegra)[nome] as WritableSignal<boolean>;

describe('Acessibilidade da deliberação', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegraDeDeliberacaoComponent],
      providers: [fornecerVocabulariosDaRegra()],
    }).compileComponents();
  });

  it.each(
    [COLEGIADA, ATO_INDIVIDUAL].flatMap((regra) =>
      ['parado', 'carregando-opcoes', 'liberado'].map((estado) => [regra, estado] as const),
    ),
  )('não apresenta violações em %s, estado %s', async (regra, estado) => {
    const fixture = TestBed.createComponent(RegraDeDeliberacaoComponent);
    estadoDasListas('pronta').set(estado !== 'carregando-opcoes');
    estadoDasListas('indisponivel').set(false);
    fixture.componentRef.setInput('idBase', 'banca');
    fixture.componentRef.setInput('regra', regra);
    fixture.componentRef.setInput('desabilitada', estado === 'parado');
    fixture.componentRef.setInput(
      'idDoAvisoDaIndisponibilidade',
      estado === 'parado' ? 'aviso' : null,
    );
    const aviso = document.createElement('p');
    aviso.id = 'aviso';
    aviso.textContent = 'Edição indisponível.';
    document.body.append(aviso, fixture.nativeElement);
    fixture.detectChanges();
    const resultado = await axe.run(fixture.nativeElement, {
      rules: { region: { enabled: false } },
    });
    const botao = (fixture.nativeElement as HTMLElement).querySelector('button');
    if (regra === ATO_INDIVIDUAL) {
      expect(fixture.nativeElement.textContent).toContain(
        'Votação usada quando esta banca julga recurso',
      );
      expect(botao?.textContent).toContain('Retirar a votação do recurso');
      expect(botao?.disabled).toBe(false);
      expect(botao?.tabIndex).toBeGreaterThanOrEqual(0);
    }
    fixture.nativeElement.remove();
    aviso.remove();
    expect(resultado.violations).toEqual([]);
  });
});

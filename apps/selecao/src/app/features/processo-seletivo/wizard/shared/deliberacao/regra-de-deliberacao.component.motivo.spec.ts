import type { WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RegraDeDeliberacaoComponent } from './regra-de-deliberacao.component';
import { ATO_INDIVIDUAL, COLEGIADA, CRITERIOS } from './regra-de-deliberacao.testing';
import { fornecerVocabulariosDaRegra } from './vocabularios-da-regra.testing';
import { VocabulariosDaRegra } from './vocabularios-da-regra.service';

/** O estado dos vocabulários simulados deste teste, para o cenário trocar. */
const estadoDasListas = (nome: 'pronta' | 'indisponivel') =>
  TestBed.inject(VocabulariosDaRegra)[nome] as WritableSignal<boolean>;

describe('motivo de indisponibilidade da deliberação', () => {
  let fixture: ComponentFixture<RegraDeDeliberacaoComponent>;
  let aviso: HTMLElement;
  const raiz = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [fornecerVocabulariosDaRegra()],
      imports: [RegraDeDeliberacaoComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(RegraDeDeliberacaoComponent);
    fixture.componentRef.setInput('idBase', 'banca');
    fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', 'aviso');
    aviso = document.createElement('p');
    aviso.id = 'aviso';
    aviso.textContent = 'Edição indisponível.';
    document.body.append(aviso, raiz());
  });

  afterEach(() => {
    aviso.remove();
    raiz().remove();
  });

  it('descreve os campos da regra e da votação enquanto parada', () => {
    fixture.componentRef.setInput('regra', COLEGIADA);
    fixture.componentRef.setInput('desabilitada', true);
    fixture.detectChanges();
    expect(document.getElementById('aviso')).toBe(aviso);
    expect(raiz().querySelector('[role="group"]')?.getAttribute('aria-describedby')).toBe('aviso');
    expect(raiz().querySelector('[role="group"] label')?.textContent?.trim()).toBe(
      'Deliberação da banca',
    );
    for (const campo of [
      'modo',
      'integrantes',
      'suplentes',
      'encerramento',
      'quorum',
      'criterio',
      'desempate',
    ]) {
      const controle = raiz().querySelector<HTMLInputElement>(`#banca-${campo}`);
      expect(controle, campo).not.toBeNull();
      expect(controle?.disabled, campo).toBe(true);
      expect(controle?.getAttribute('aria-describedby') ?? '', campo).not.toContain('aviso');
    }
  });

  it('não descreve os campos pelo aviso quando liberada', () => {
    fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', null);
    fixture.componentRef.setInput('regra', COLEGIADA);
    fixture.detectChanges();
    expect(raiz().querySelector('[role="group"]')?.getAttribute('aria-describedby')).toBeNull();
    for (const controle of raiz().querySelectorAll('input, select')) {
      expect(controle.getAttribute('aria-describedby') ?? '').not.toContain('aviso');
    }
  });

  it('permite retirar a votação sem associar o aviso quando liberada', () => {
    fixture.componentRef.setInput('regra', { ...COLEGIADA, modo: ATO_INDIVIDUAL.modo });
    fixture.componentRef.setInput('desabilitada', false);
    fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', 'aviso');
    fixture.detectChanges();
    const botao = raiz().querySelector('button');
    if (!botao) throw new Error('Botão de retirada não encontrado');
    const emitir = vi.fn();
    fixture.componentInstance.regraChange.subscribe(emitir);
    expect(document.getElementById('aviso')).toBe(aviso);
    expect(botao.textContent?.trim()).toBe('Retirar a votação do recurso');
    expect(botao.getAttribute('aria-disabled')).toBeNull();
    expect(botao.getAttribute('aria-describedby')).toBeNull();
    botao.click();
    expect(emitir).toHaveBeenCalledOnce();
  });

  it('recusa a retirada da votação mantendo o foco', () => {
    fixture.componentRef.setInput('regra', ATO_INDIVIDUAL);
    fixture.componentRef.setInput('desabilitada', true);
    fixture.detectChanges();
    const botao = raiz().querySelector('button');
    if (!botao) throw new Error('Botão de retirada não encontrado');
    const emitir = vi.fn();
    fixture.componentInstance.regraChange.subscribe(emitir);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('aviso');
    expect(botao.disabled).toBe(false);
    expect(botao.tabIndex).toBeGreaterThanOrEqual(0);
    const anuncio = raiz().querySelector('[role="status"]');
    expect(anuncio).not.toBeNull();
    expect(anuncio?.textContent?.trim()).toBe('');
    botao.focus();
    botao.click();
    fixture.detectChanges();
    expect(anuncio?.textContent?.trim()).toBe('');
    expect(emitir).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(botao);
  });

  it('retira a votação e anuncia a alteração quando liberada', () => {
    fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', null);
    fixture.componentRef.setInput('regra', { ...COLEGIADA, modo: ATO_INDIVIDUAL.modo });
    fixture.detectChanges();
    const emitir = vi.fn();
    fixture.componentInstance.regraChange.subscribe(emitir);
    raiz().querySelector('button')?.click();
    fixture.detectChanges();
    expect(emitir).toHaveBeenCalledOnce();
    expect(emitir).toHaveBeenCalledWith({
      ...COLEGIADA,
      modo: ATO_INDIVIDUAL.modo,
      quorum: '',
      criterio: '',
      encerramento: '',
      desempate: '',
      semUnanimidade: '',
    });
    expect(raiz().textContent).toContain('Votação do recurso retirada.');
  });

  it.each([COLEGIADA, { ...COLEGIADA, modo: ATO_INDIVIDUAL.modo }])(
    'controla os campos da votação nos três estados',
    (modo) => {
      fixture.componentRef.setInput('regra', { ...modo, criterio: CRITERIOS.unanimidade.codigo });
      for (const estado of ['parada', 'carregando', 'liberada']) {
        fixture.componentRef.setInput('desabilitada', estado === 'parada');
        fixture.componentRef.setInput(
          'idDoAvisoDaIndisponibilidade',
          estado === 'parada' ? 'aviso' : null,
        );
        estadoDasListas('pronta').set(estado !== 'carregando');
        fixture.detectChanges();
        for (const nome of ['encerramento', 'quorum', 'criterio', 'semUnanimidade']) {
          const campo = raiz().querySelector<HTMLInputElement>(`#banca-${nome}`);
          expect(campo, nome).not.toBeNull();
          expect(campo?.disabled, `${estado}: ${nome}`).toBe(estado !== 'liberada');
        }
        fixture.componentRef.setInput('regra', {
          ...modo,
          criterio: CRITERIOS.maioriaSimples.codigo,
        });
        fixture.detectChanges();
        expect(raiz().querySelector<HTMLSelectElement>('#banca-desempate')?.disabled).toBe(
          estado !== 'liberada',
        );
        fixture.componentRef.setInput('regra', { ...modo, criterio: CRITERIOS.unanimidade.codigo });
      }
    },
  );

  it.each([false, true])('descreve as opções não prontas, indisponíveis: %s', (indisponivel) => {
    fixture.componentRef.setInput('regra', COLEGIADA);
    estadoDasListas('pronta').set(false);
    estadoDasListas('indisponivel').set(indisponivel);
    fixture.detectChanges();
    expect(raiz().querySelector('#banca-aviso-das-opcoes')).not.toBeNull();
    expect(raiz().querySelector('[role="group"]')?.getAttribute('aria-describedby')).toBe(
      'banca-aviso-das-opcoes',
    );
    for (const campo of ['integrantes', 'suplentes']) {
      expect(
        raiz().querySelector(`#banca-${campo}`)?.getAttribute('aria-describedby') ?? '',
      ).not.toContain('banca-aviso-das-opcoes');
      expect(raiz().querySelector<HTMLInputElement>(`#banca-${campo}`)?.disabled).toBe(false);
    }
    fixture.componentRef.setInput('desabilitada', true);
    fixture.detectChanges();
    expect(raiz().querySelector('[role="group"]')?.getAttribute('aria-describedby')).toBe('aviso');
    fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', null);
    fixture.detectChanges();
    expect(raiz().querySelector('[role="group"]')?.getAttribute('aria-describedby')).toBeNull();
  });
});

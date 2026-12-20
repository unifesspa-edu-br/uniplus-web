import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { provideTiposDeDecisaoDaApi } from './tipos-de-decisao-da-api.testing';
import { TiposDeDecisaoDaFaseOuEtapaComponent } from './tipos-de-decisao-da-fase-ou-etapa.component';

describe('motivo das decisões', () => {
  let fixture: ComponentFixture<TiposDeDecisaoDaFaseOuEtapaComponent>;
  const descricao = () =>
    (fixture.nativeElement as HTMLElement)
      .querySelector('fieldset')
      ?.getAttribute('aria-describedby');

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideTiposDeDecisaoDaApi()] });
    fixture = TestBed.createComponent(TiposDeDecisaoDaFaseOuEtapaComponent);
    fixture.componentRef.setInput('idDoGrupo', 'grupo');
    fixture.componentRef.setInput('legenda', 'Decisões');
  });

  it.each([
    [true, 'aviso', 'aviso grupo-ajuda'],
    [false, 'aviso', 'grupo-ajuda'],
    [true, null, 'grupo-ajuda'],
  ])('descreve o grupo conforme o bloqueio', (desabilitado, aviso, esperado) => {
    fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', aviso);
    fixture.componentInstance.setDisabledState(desabilitado);
    fixture.detectChanges();
    expect(descricao()).toBe(esperado);
  });

  it('acompanha a troca do aviso', () => {
    fixture.componentInstance.setDisabledState(true);
    fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', 'primeiro');
    fixture.detectChanges();
    fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', 'segundo');
    fixture.detectChanges();
    expect(descricao()).toBe('segundo grupo-ajuda');
  });
});

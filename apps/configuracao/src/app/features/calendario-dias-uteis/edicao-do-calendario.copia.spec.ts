import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import {
  CONFIGURACAO_BASE_PATH,
  type CalendarioDiasUteisDto,
} from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { EnvioPendente } from '../../shared/escrita';
import { BASE, DIA_ESTADUAL, calendarioCom } from './calendario-dias-uteis.testing';
import { EdicaoDoCalendario } from './edicao-do-calendario';

describe('cópia na edição do calendário', () => {
  const montar = () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideRouter([]),
        EdicaoDoCalendario,
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: of(convertToParamMap({ copiarDe: 'origem' })) },
        },
      ],
    });
    return TestBed.inject(EdicaoDoCalendario);
  };
  const origem = (cobertura = true): CalendarioDiasUteisDto =>
    calendarioCom([DIA_ESTADUAL], false, cobertura) as CalendarioDiasUteisDto;

  it('preenche período e dias e deixa a versão vazia', () => {
    const edicao = montar();
    edicao.copiarDe(origem());
    expect(edicao.form.controls.inicioDaCobertura.value).toBe('2026-01-01');
    expect(edicao.form.controls.fimDaCobertura.value).toBe('2026-12-31');
    expect(edicao.form.controls.versaoDoCalendario.value).toBe('');
    expect(edicao.form.controls.diasNaoUteis.length).toBe(1);
  });

  it('ignora uma segunda cópia', () => {
    const edicao = montar();
    edicao.copiarDe(origem());
    edicao.copiarDe(origem());
    expect(edicao.form.controls.diasNaoUteis.length).toBe(1);
  });

  it('não sobrescreve formulário preenchido', () => {
    const edicao = montar();
    edicao.form.controls.versaoDoCalendario.setValue('nova');
    edicao.copiarDe(origem());
    expect(edicao.form.controls.versaoDoCalendario.value).toBe('nova');
    expect(edicao.form.controls.diasNaoUteis.length).toBe(0);
  });

  it('deixa o período vazio quando a origem não declara cobertura', () => {
    const edicao = montar();
    edicao.copiarDe(origem(false));
    expect(edicao.form.controls.inicioDaCobertura.value).toBe('');
    expect(edicao.form.controls.fimDaCobertura.value).toBe('');
  });

  it('identifica a origem no envio pendente', () => {
    const abrir = vi.spyOn(EnvioPendente.prototype, 'abrir');
    montar();
    expect(abrir).toHaveBeenCalledWith('novo|origem');
    abrir.mockRestore();
  });
});

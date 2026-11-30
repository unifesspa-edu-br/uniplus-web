import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFailure } from '@uniplus/shared-core/http';
import { ConcessoesPage } from './concessoes.page';
import { RevogacaoDeConcessoes } from './revogacao-de-concessoes';
import {
  URL,
  ativa,
  atualizar,
  configurarConcessoes,
  dublesDeConcessoes,
} from './concessoes.page.testing';
import { recusasDoControle } from '../../shared/formulario';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  MENSAGENS_DO_CAMPO,
  duasCausasDoCampo,
  mensagensDoControle,
} from '../../shared/formulario/recusas.testing';
import { recusaComCausas } from './testes';

const CAUSA_GERAL = {
  code: 'uniplus.autorizacao.concessao.minimo_de_gestores',
  message: 'A revogação deixaria menos de dois gestores de acessos.',
};

function recusaComCausaGeral(code: string) {
  return apiFailure(
    {
      type: 'x',
      title: 'Recusado',
      status: 422,
      code,
      traceId: '',
      errors: [
        {
          field: 'Motivo',
          code: 'uniplus.autorizacao.concessao.motivo_invalido',
          message: 'Motivo recusado.',
        },
        CAUSA_GERAL,
      ],
    },
    422,
    new HttpHeaders(),
  );
}

describe('ConcessoesPage — causa geral na recusa da revogação', () => {
  let http: HttpTestingController;
  const dubles = dublesDeConcessoes();
  beforeEach(() => {
    vi.resetAllMocks();
    http = configurarConcessoes(dubles);
  });
  afterEach(() => http.verify());

  it('o motivo recusado fica no campo e a recusa sem tratamento próprio vai ao alerta, sem reler a lista', async () => {
    dubles.api.revogar.mockReturnValue(
      of(recusaComCausaGeral('uniplus.autorizacao.concessao.ja_revogada')),
    );
    const fixture = TestBed.createComponent(ConcessoesPage);
    fixture.detectChanges();
    http.expectOne((r) => r.url === URL).flush([ativa]);
    await atualizar();
    fixture.nativeElement.querySelector('button[aria-label^="Revogar a concessão"]').click();
    fixture.detectChanges();
    const pagina = fixture.debugElement.injector.get(RevogacaoDeConcessoes);

    await pagina.revogar('Saiu da função.', 'betina@uniplus-test.local');
    await atualizar();

    expect(recusasDoControle(pagina.motivo)).toHaveLength(1);
    expect(pagina.erroDaRevogacao()).toBe(
      'A revogação deixaria menos de dois gestores de acessos.',
    );
    http.expectNone((r) => r.url === URL);
  });

  it('marca nos campos todas as causas do motivo e do e-mail e leva as demais ao alerta', async () => {
    const doEmail = { field: 'confirmacaoEmail', code: 'email', message: 'E-mail divergente.' };
    const causas = [...duasCausasDoCampo('Motivo'), doEmail, ...CAUSAS_SEM_LUGAR_NA_TELA];
    dubles.api.revogar.mockReturnValue(of(recusaComCausas(causas)));
    const fixture = TestBed.createComponent(ConcessoesPage);
    fixture.detectChanges();
    http.expectOne((r) => r.url === URL).flush([ativa]);
    await atualizar();
    fixture.nativeElement.querySelector('button[aria-label^="Revogar a concessão"]').click();
    fixture.detectChanges();
    const pagina = fixture.debugElement.injector.get(RevogacaoDeConcessoes);

    await pagina.revogar('Saiu da função.', 'betina@uniplus-test.local');
    await atualizar();

    expect(mensagensDoControle(pagina.motivo)).toEqual(MENSAGENS_DO_CAMPO);
    expect(mensagensDoControle(pagina.email)).toEqual(['E-mail divergente.']);
    for (const causa of CAUSAS_SEM_LUGAR_NA_TELA) {
      expect(pagina.erroDaRevogacao()).toContain(causa.message);
    }
  });
});

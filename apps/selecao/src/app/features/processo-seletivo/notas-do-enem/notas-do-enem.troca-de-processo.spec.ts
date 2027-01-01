import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, type ParamMap } from '@angular/router';
import { esperarUmTurno, ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { botaoComTexto, textoDe } from '../../acompanhamento/bancas/dialogos.testing';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  BASE,
  ETAPA_ID,
  LEIAUTES_DE_ENVIO,
  LEIAUTES_DE_RETORNO,
  PROCESSO_ID,
  ROTA_LEIAUTES,
  ROTA_PROCESSO,
  TODAS_AS_CAPACIDADES,
  capacidadesDaTela,
  processo,
  providersDaTela,
  snapshotVigente,
} from './notas-do-enem.testing';

const OUTRO_PROCESSO = '01960000-0000-7000-0000-0000000005dd';
const ROTA_DO_OUTRO = `${BASE}/api/selecao/processos-seletivos/${OUTRO_PROCESSO}`;
const ERRO = [null, { status: 500, statusText: 'Internal Server Error' }] as const;

describe('NotasDoEnemPage — troca do processo durante a tentativa', () => {
  let fixture: ComponentFixture<NotasDoEnemPage>;
  let controller: HttpTestingController;
  const paramMap = new Subject<ParamMap>();

  const responderLeiautes = (): void => {
    controller
      .match((r) => r.url === ROTA_LEIAUTES && r.params.get('tipo') === 'ENVIO')
      .filter((r) => !r.cancelled)
      .forEach((r) => r.flush(LEIAUTES_DE_ENVIO));
    controller
      .match((r) => r.url === ROTA_LEIAUTES && r.params.get('tipo') === 'RETORNO')
      .filter((r) => !r.cancelled)
      .forEach((r) => r.flush(LEIAUTES_DE_RETORNO));
  };

  async function avancar(): Promise<void> {
    fixture.detectChanges();
    await passarOTempo(0);
    fixture.detectChanges();
  }

  const situacao = (): string =>
    (fixture.nativeElement as HTMLElement)
      .querySelector('ui-situacao-da-nova-tentativa')
      ?.textContent?.trim() ?? '';

  beforeEach(() => {
    ligarRelogioControlado();
    capacidadesDaTela.set(TODAS_AS_CAPACIDADES);
    const provedores = providersDaTela().filter(
      (p) =>
        !(typeof p === 'object' && p !== null && 'provide' in p && p.provide === ActivatedRoute),
    );
    TestBed.configureTestingModule({
      imports: [NotasDoEnemPage],
      providers: [...provedores, { provide: ActivatedRoute, useValue: { paramMap } }],
    });
    controller = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NotasDoEnemPage);
    fixture.detectChanges();
  });

  afterEach(() => {
    try {
      for (const req of controller.match(() => true).filter((r) => !r.cancelled)) {
        req.flush(...ERRO);
      }
      controller.verify();
    } finally {
      vi.useRealTimers();
    }
  });

  it('a primeira falha do processo novo não é anunciada como nova tentativa repetida', async () => {
    paramMap.next(convertToParamMap({ id: PROCESSO_ID }));
    await avancar();
    controller.expectOne(ROTA_PROCESSO).flush(...ERRO);
    responderLeiautes();
    await avancar();

    botaoComTexto(fixture, 'Tentar novamente').click();
    await avancar();
    const tentativaDoAntigo: TestRequest = controller.expectOne(ROTA_PROCESSO);
    expect(situacao()).toContain('Tentando novamente');

    paramMap.next(convertToParamMap({ id: OUTRO_PROCESSO }));
    await avancar();
    if (!tentativaDoAntigo.cancelled) tentativaDoAntigo.flush(...ERRO);
    controller.expectOne(ROTA_DO_OUTRO).flush(...ERRO);
    responderLeiautes();
    await avancar();

    expect(textoDe(fixture)).not.toContain('também falhou');
    expect(situacao()).toBe('');

    botaoComTexto(fixture, 'Tentar novamente').click();
    await avancar();
    const novaTentativa = controller.expectOne(ROTA_DO_OUTRO);
    expect(situacao()).toContain('Tentando novamente');
    novaTentativa.flush({ ...processo(), id: OUTRO_PROCESSO, nome: 'Processo novo' });
    await avancar();
    controller.expectOne(`${ROTA_DO_OUTRO}/snapshot-vigente`).flush(snapshotVigente());
    await avancar();
    controller.expectOne(`${ROTA_DO_OUTRO}/etapas/${ETAPA_ID}/edicoes-do-enem`).flush([]);
    await avancar();
    await esperarUmTurno();
    expect(textoDe(fixture)).toContain('Processo novo');
    expect(situacao()).toBe('');
  });
});

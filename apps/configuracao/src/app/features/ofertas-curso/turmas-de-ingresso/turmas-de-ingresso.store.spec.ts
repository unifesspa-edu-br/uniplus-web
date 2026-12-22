import { HttpTestingController } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Params, convertToParamMap } from '@angular/router';
import { ProblemI18nService, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { problema } from '../ofertas-curso.testing';
import { TurmasDeIngressoStore } from './turmas-de-ingresso.store';
import {
  MEDICINA,
  PROVEDORES_DA_API,
  TURMAS_DE_MEDICINA,
  URL_DA_OFERTA,
  URL_DAS_TURMAS,
} from './turmas-de-ingresso.testing';

const NAO_ENCONTRADA = 'uniplus.configuracao.oferta_curso.nao_encontrada';

describe('TurmasDeIngressoStore', () => {
  let store: TurmasDeIngressoStore;
  let http: HttpTestingController;
  let parametros: BehaviorSubject<Params>;

  async function propagar(): Promise<void> {
    await Promise.resolve();
    TestBed.inject(ApplicationRef).tick();
  }

  beforeEach(async () => {
    parametros = new BehaviorSubject<Params>({ ofertaId: MEDICINA.id });
    TestBed.configureTestingModule({
      providers: [
        ...PROVEDORES_DA_API,
        TurmasDeIngressoStore,
        {
          provide: ActivatedRoute,
          useValue: {
            params: parametros,
            snapshot: { paramMap: convertToParamMap({ ofertaId: MEDICINA.id }) },
          },
        },
      ],
    });
    store = TestBed.inject(TurmasDeIngressoStore);
    http = TestBed.inject(HttpTestingController);
    await propagar();
  });

  afterEach(() => http.verify());

  it('lê a oferta do endereço e as turmas dela nas versões do contrato', async () => {
    const oferta = http.expectOne(URL_DA_OFERTA);
    const turmas = http.expectOne(URL_DAS_TURMAS);
    expect(oferta.request.headers.get('Accept')).toBe(buildVendorMimeAccept('oferta-curso', 1));
    expect(turmas.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('turma-de-ingresso', 1),
    );
    expect(store.turmas()).toBeNull();
    expect(store.carregando()).toBe(true);

    oferta.flush(MEDICINA);
    turmas.flush(TURMAS_DE_MEDICINA);
    await propagar();

    expect(store.oferta()).toEqual(MEDICINA);
    expect(store.turmas()).toEqual(TURMAS_DE_MEDICINA);
    expect([store.carregando(), store.inexistente(), store.falha()]).toEqual([false, false, null]);
  });

  it('a oferta que não existe não é uma falha a repetir', async () => {
    http.expectOne(URL_DA_OFERTA).flush(...problema(404, { code: NAO_ENCONTRADA }));
    http.expectOne(URL_DAS_TURMAS).flush(...problema(404, { code: NAO_ENCONTRADA }));
    await propagar();

    expect(store.inexistente()).toBe(true);
    expect(store.falha()).toBeNull();
  });

  it('ao passar para outra oferta, lê a dela e as turmas dela', async () => {
    http.expectOne(URL_DA_OFERTA).flush(MEDICINA);
    http.expectOne(URL_DAS_TURMAS).flush(TURMAS_DE_MEDICINA);
    await propagar();

    parametros.next({ ofertaId: 'outra' });
    await propagar();

    const urlDaOutra = URL_DA_OFERTA.replace(MEDICINA.id, 'outra');
    expect(store.ofertaId()).toBe('outra');
    http.expectOne(urlDaOutra).flush({ ...MEDICINA, id: 'outra' });
    http.expectOne(`${urlDaOutra}/turmas`).flush([]);
  });

  it('o 404 só das turmas é falha a repetir, não oferta removida', async () => {
    http.expectOne(URL_DA_OFERTA).flush(MEDICINA);
    http.expectOne(URL_DAS_TURMAS).flush(...problema(404));
    await propagar();

    expect(store.inexistente()).toBe(false);
    expect(store.falha()).toEqual(expect.any(String));
  });

  it('a recusa da leitura das turmas vira a falha, sem lista vazia no lugar', async () => {
    http.expectOne(URL_DA_OFERTA).flush(MEDICINA);
    const recusa = { code: 'uniplus.contrato.versao_nao_aceita', title: 'Erro ao ler as turmas' };
    http.expectOne(URL_DAS_TURMAS).flush(...problema(406, recusa));
    await propagar();

    expect(store.falha()).toBe('Erro ao ler as turmas');
    expect(store.inexistente()).toBe(false);
    expect(store.turmas()).toBeNull();
  });

  it('sem resposta do servidor, diz que não houve resposta', async () => {
    http.expectOne(URL_DA_OFERTA).error(new ProgressEvent('error'));
    http.expectOne(URL_DAS_TURMAS).flush(TURMAS_DE_MEDICINA);
    await propagar();

    expect(store.falha()).toBe(TestBed.inject(ProblemI18nService).semResposta().title);
  });

  it('tentarNovamente() relê a oferta e as turmas, uma vez só enquanto carrega', async () => {
    http.expectOne(URL_DA_OFERTA).flush(MEDICINA);
    http.expectOne(URL_DAS_TURMAS).flush(...problema(500));
    await propagar();

    store.tentarNovamente();
    store.tentarNovamente();
    await propagar();

    http.expectOne(URL_DA_OFERTA).flush(MEDICINA);
    http.expectOne(URL_DAS_TURMAS).flush(TURMAS_DE_MEDICINA);
    await propagar();
    expect(store.falha()).toBeNull();
    expect(store.turmas()).toEqual(TURMAS_DE_MEDICINA);
  });
});

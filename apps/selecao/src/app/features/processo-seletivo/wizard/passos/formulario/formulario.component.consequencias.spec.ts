import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TIPOS_DE_CAMPO_SIMULADOS } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CatalogoDasConsequenciasDeIndeferimento } from '../cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { FormularioPassoComponent } from './formulario.component';
import { PCD_NO_CATALOGO, PROVEDORES_DO_PASSO } from './formulario-passo.testing';

const ROTA_CONSEQUENCIAS = 'consequencias-do-descumprimento';

function corpoDa(url: string): readonly unknown[] {
  if (url.includes('dados-candidato')) return [PCD_NO_CATALOGO];
  if (url.includes('vocabularios/tipos-campo')) return TIPOS_DE_CAMPO_SIMULADOS;
  return [];
}

describe('FormularioPassoComponent: consequências do indeferimento', () => {
  let controller: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormularioPassoComponent],
      providers: PROVEDORES_DO_PASSO,
    }).compileComponents();
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('usa o catálogo de consequências da página e faz um só GET', () => {
    TestBed.inject(CatalogoDasConsequenciasDeIndeferimento).carregar();
    const fixture = TestBed.createComponent(FormularioPassoComponent);
    fixture.detectChanges();

    const pedidos = controller.match((r) => r.url.includes(ROTA_CONSEQUENCIAS));
    expect(pedidos).toHaveLength(1);

    for (const pedido of controller.match(() => true)) {
      pedido.flush(corpoDa(pedido.request.url));
    }
  });
});

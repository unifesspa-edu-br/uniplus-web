import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ModalidadePage } from './modalidade.page';
import { AC, URL, URL_CATALOGO } from './modalidades-de-teste.testing';

export async function abrirModalidade(modalidade = AC) {
  const fixture = TestBed.createComponent(ModalidadePage);
  TestBed.tick();
  const servidor = TestBed.inject(HttpTestingController);
  servidor.expectOne(`${URL}/${modalidade.id}`).flush(modalidade);
  servidor.expectOne((pedido) => pedido.url === URL).flush([modalidade]);
  servidor.expectOne(URL_CATALOGO).flush([]);
  await fixture.whenStable();
  fixture.detectChanges();
  TestBed.tick();
  return fixture;
}

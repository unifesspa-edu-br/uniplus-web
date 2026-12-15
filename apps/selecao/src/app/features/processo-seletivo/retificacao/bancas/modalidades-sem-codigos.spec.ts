import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import { ModalidadesDaConvocacaoComponent } from './modalidades-da-convocacao.component';

const listar = () =>
  of({
    ok: true,
    data: [{ codigo: 'CHAVE_CRUA', nome: 'Ampla concorrência' }],
    status: 200,
    headers: new HttpHeaders(),
  });

it('apresenta os nomes das modalidades sem suas chaves', () => {
  TestBed.configureTestingModule({
    providers: [{ provide: ModalidadesApi, useValue: { listar } }],
  });
  const tela = TestBed.createComponent(ModalidadesDaConvocacaoComponent);
  tela.componentRef.setInput('idBase', 'modalidades');
  tela.componentRef.setInput('valor', ['CHAVE_CRUA']);
  tela.detectChanges();
  const texto = (tela.nativeElement as HTMLElement).textContent ?? '';
  expect(texto).toContain('Ampla concorrência');
  for (const codigo of ['CHAVE_CRUA', 'uniplus.', '/cronograma', '/etapas'])
    expect(texto).not.toContain(codigo);
});

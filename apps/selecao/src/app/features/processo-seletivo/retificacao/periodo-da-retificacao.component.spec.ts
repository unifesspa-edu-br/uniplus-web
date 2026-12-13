import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import { of } from 'rxjs';
import { expect, it } from 'vitest';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';
import { MotivoEAtoDaRetificacaoComponent } from './motivo-e-ato-da-retificacao.component';

function montar() {
  TestBed.configureTestingModule({
    imports: [MotivoEAtoDaRetificacaoComponent],
    providers: [
      AtoDaRetificacaoEmEdicao,
      {
        provide: TiposAtoApi,
        useValue: { listar: () => of(apiOk([], 200, new HttpHeaders())) },
      },
    ],
  });
  return TestBed.createComponent(MotivoEAtoDaRetificacaoComponent);
}

it('oculta o período quando não é necessário', () => {
  const pagina = montar();
  pagina.detectChanges();
  expect(pagina.nativeElement.querySelector('#retificacao-periodoInscricaoInicio')).toBeNull();
});

const recusa = {
  campo: '/periodoInscricaoInicio',
  mensagem: 'Data recusada',
  codigo: 'erro',
  pagina: null,
  ordem: 0,
  identificadores: [],
};

it('associa a recusa ao campo de período visível', () => {
  const pagina = montar();
  pagina.componentRef.setInput('mostrarPeriodo', true);
  pagina.componentRef.setInput('recusas', [recusa]);
  pagina.detectChanges();
  const campo = pagina.nativeElement.querySelector('#retificacao-periodoInscricaoInicio');
  expect(campo.getAttribute('aria-describedby')).toContain(
    'retificacao-periodoInscricaoInicio-recusas',
  );
  expect(
    pagina.nativeElement.querySelector('#retificacao-periodoInscricaoInicio-recusas').textContent,
  ).toContain('Data recusada');
});

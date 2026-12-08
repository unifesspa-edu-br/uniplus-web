import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { apiOk } from '@uniplus/shared-core/http';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';
import { MotivoEAtoDaRetificacaoComponent } from './motivo-e-ato-da-retificacao.component';

function montar() {
  TestBed.configureTestingModule({
    imports: [MotivoEAtoDaRetificacaoComponent],
    providers: [
      AtoDaRetificacaoEmEdicao,
      {
        provide: TiposAtoApi,
        useValue: {
          listar: () =>
            of(
              apiOk(
                [
                  { codigo: 'UM', nome: 'Primeiro', congelaConfiguracao: true },
                  { codigo: 'DOIS', nome: 'Segundo', congelaConfiguracao: false },
                ],
                200,
                new HttpHeaders(),
              ),
            ),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(MotivoEAtoDaRetificacaoComponent);
  fixture.detectChanges();
  return fixture;
}

describe('MotivoEAtoDaRetificacaoComponent', () => {
  it('oferece apenas tipos que congelam a configuração', () => {
    const tela = montar().nativeElement as HTMLElement;
    expect(tela.querySelector('select')?.textContent).toContain('Primeiro');
    expect(tela.querySelector('select')?.textContent).not.toContain('Segundo');
  });
  it('mostra cada recusa junto do campo indicado', () => {
    const fixture = montar();
    fixture.componentRef.setInput('recusas', [
      {
        campo: 'ato.orgao',
        mensagem: 'Órgão recusado',
        codigo: 'erro',
        pagina: null,
        ordem: 0,
        identificadores: [],
      },
      {
        campo: 'ato',
        mensagem: 'Ato recusado',
        codigo: 'erro',
        pagina: null,
        ordem: 1,
        identificadores: [],
      },
    ]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('#retificacao-orgao-recusas')?.textContent).toContain(
      'Órgão recusado',
    );
    expect(tela.querySelector('#retificacao-ato-recusas')?.textContent).toContain('Ato recusado');
    expect(tela.querySelector('#retificacao-serie-recusas')?.textContent).not.toContain(
      'Órgão recusado',
    );
  });
});

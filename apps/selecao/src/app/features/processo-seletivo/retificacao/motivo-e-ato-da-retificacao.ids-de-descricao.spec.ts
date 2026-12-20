import { HttpHeaders } from '@angular/common/http';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { apiOk, type RecusaDoProblema } from '@uniplus/shared-core/http';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';
import { MotivoEAtoDaRetificacaoComponent } from './motivo-e-ato-da-retificacao.component';

function montar(entradas: {
  mostrarFaltas?: boolean;
  mostrarPeriodo?: boolean;
  recusas?: readonly RecusaDoProblema[];
}): ComponentFixture<MotivoEAtoDaRetificacaoComponent> {
  TestBed.configureTestingModule({
    imports: [MotivoEAtoDaRetificacaoComponent],
    providers: [
      AtoDaRetificacaoEmEdicao,
      { provide: TiposAtoApi, useValue: { listar: () => of(apiOk([], 200, new HttpHeaders())) } },
    ],
  });
  const tela = TestBed.createComponent(MotivoEAtoDaRetificacaoComponent);
  for (const [nome, valor] of Object.entries(entradas)) tela.componentRef.setInput(nome, valor);
  tela.detectChanges();
  return tela;
}

function recusa(campo: string): RecusaDoProblema {
  return {
    campo,
    mensagem: 'Recusado pelo servidor.',
    codigo: 'erro',
    pagina: null,
    ordem: 0,
    identificadores: [],
  };
}

function descritoPor(tela: ComponentFixture<MotivoEAtoDaRetificacaoComponent>, id: string) {
  const campo = (tela.nativeElement as HTMLElement).querySelector(`#${id}`);
  expect(campo).not.toBeNull();
  return campo?.getAttribute('aria-describedby') ?? null;
}

describe('MotivoEAtoDaRetificacaoComponent: ids que descrevem os campos', () => {
  it('descreve o motivo só pelo contador quando não há falta nem recusa', () => {
    const tela = montar({});
    expect(descritoPor(tela, 'retificacao-motivo')).toBe('retificacao-motivo-contador');
  });

  it('descreve o motivo pelo contador e depois pelas faltas', () => {
    const tela = montar({ mostrarFaltas: true });
    expect(descritoPor(tela, 'retificacao-motivo')).toBe(
      'retificacao-motivo-contador retificacao-motivo-erros',
    );
  });

  it('descreve o motivo pelo contador e depois pelas recusas', () => {
    const tela = montar({ recusas: [recusa('motivo')] });
    expect(descritoPor(tela, 'retificacao-motivo')).toBe(
      'retificacao-motivo-contador retificacao-motivo-recusas',
    );
  });

  it('descreve o motivo pelo contador, pelas faltas e pelas recusas, nessa ordem', () => {
    const tela = montar({ mostrarFaltas: true, recusas: [recusa('motivo')] });
    expect(descritoPor(tela, 'retificacao-motivo')).toBe(
      'retificacao-motivo-contador retificacao-motivo-erros retificacao-motivo-recusas',
    );
  });

  it('não descreve o número quando não há falta nem recusa', () => {
    const tela = montar({});
    expect(descritoPor(tela, 'retificacao-numero')).toBeNull();
  });

  it('descreve o número pelas faltas e depois pelas recusas', () => {
    const tela = montar({ recusas: [recusa('numero')] });
    TestBed.inject(AtoDaRetificacaoEmEdicao).formulario.controls.numero.setValue('x'.repeat(61));
    tela.detectChanges();
    expect(descritoPor(tela, 'retificacao-numero')).toBe(
      'retificacao-numero-erros retificacao-numero-recusas',
    );
  });

  it('descreve cada data do período só pela ajuda do período quando não há falta nem recusa', () => {
    const tela = montar({ mostrarPeriodo: true });
    expect(descritoPor(tela, 'retificacao-periodoInscricaoInicio')).toBe(
      'retificacao-periodo-ajuda',
    );
    expect(descritoPor(tela, 'retificacao-periodoInscricaoFim')).toBe('retificacao-periodo-ajuda');
  });

  it('descreve a data do período pela ajuda e depois pelas recusas dela', () => {
    const tela = montar({ mostrarPeriodo: true, recusas: [recusa('periodoInscricaoFim')] });
    expect(descritoPor(tela, 'retificacao-periodoInscricaoFim')).toBe(
      'retificacao-periodo-ajuda retificacao-periodoInscricaoFim-recusas',
    );
    expect(descritoPor(tela, 'retificacao-periodoInscricaoInicio')).toBe(
      'retificacao-periodo-ajuda',
    );
  });
});

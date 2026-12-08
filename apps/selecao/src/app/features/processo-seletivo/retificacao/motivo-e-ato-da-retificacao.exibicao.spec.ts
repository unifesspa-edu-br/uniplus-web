import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { apiOk, type RecusaDoProblema } from '@uniplus/shared-core/http';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';
import { MotivoEAtoDaRetificacaoComponent } from './motivo-e-ato-da-retificacao.component';

const tipos = [{ codigo: 'UM', nome: 'Primeiro', congelaConfiguracao: true }];
const resposta = () => apiOk(tipos, 200, new HttpHeaders());

function montar(listar = () => of(resposta())) {
  TestBed.configureTestingModule({
    imports: [MotivoEAtoDaRetificacaoComponent],
    providers: [AtoDaRetificacaoEmEdicao, { provide: TiposAtoApi, useValue: { listar } }],
  });
  const fixture = TestBed.createComponent(MotivoEAtoDaRetificacaoComponent);
  fixture.detectChanges();
  return fixture;
}

function recusa(campo: string, mensagem: string): RecusaDoProblema {
  return { campo, mensagem, codigo: 'erro', pagina: null, ordem: 0, identificadores: [] };
}

describe('exibição do motivo e do ato', () => {
  it('mostra faltas somente após a tentativa, com os atributos acessíveis', () => {
    const fixture = montar();
    const tela = fixture.nativeElement as HTMLElement;
    const motivo = tela.querySelector('#retificacao-motivo') as HTMLTextAreaElement;
    expect(tela.textContent).not.toContain('Informe o motivo da retificação.');
    expect(motivo.hasAttribute('aria-invalid')).toBe(false);
    expect(motivo.getAttribute('aria-describedby')).not.toContain('-erros');
    fixture.componentRef.setInput('mostrarFaltas', true);
    fixture.detectChanges();
    expect(tela.textContent).toContain('Informe o motivo da retificação.');
    expect(motivo.getAttribute('aria-invalid')).toBe('true');
    expect(motivo.getAttribute('aria-describedby')).toContain('retificacao-motivo-erros');
  });

  it('mostra excesso e recusas junto aos campos antes da tentativa', () => {
    const fixture = montar();
    TestBed.inject(AtoDaRetificacaoEmEdicao).formulario.controls.numero.setValue('x'.repeat(61));
    fixture.componentRef.setInput('recusas', [
      recusa('motivo', 'Motivo recusado'),
      recusa('ato.tipoAtoCodigo', 'Tipo recusado'),
    ]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('#retificacao-numero-erros')?.textContent).toContain('60 caracteres');
    expect(tela.querySelector('#retificacao-motivo-recusas')?.textContent).toContain(
      'Motivo recusado',
    );
    expect(tela.querySelector('#retificacao-tipoAtoCodigo-recusas')?.textContent).toContain(
      'Tipo recusado',
    );
    expect(tela.querySelector('#retificacao-tipoAtoCodigo')?.getAttribute('aria-invalid')).toBe(
      'true',
    );
  });

  it('atualiza a edição ao digitar e limpa a tela', () => {
    const fixture = montar();
    const edicao = TestBed.inject(AtoDaRetificacaoEmEdicao);
    const motivo = fixture.nativeElement.querySelector(
      '#retificacao-motivo',
    ) as HTMLTextAreaElement;
    motivo.value = 'Correção do calendário';
    motivo.dispatchEvent(new Event('input'));
    expect(edicao.formulario.controls.motivo.value).toBe('Correção do calendário');
    fixture.detectChanges();
    edicao.limpar();
    fixture.detectChanges();
    expect(motivo.value).toBe('');
  });

  it('seleciona o tipo quando o catálogo chega depois do valor', () => {
    const catalogo = new Subject<ReturnType<typeof resposta>>();
    const fixture = montar(() => catalogo);
    TestBed.inject(
      AtoDaRetificacaoEmEdicao,
    ).formulario.controls.ato.controls.tipoAtoCodigo.setValue('UM');
    fixture.detectChanges();
    catalogo.next(resposta());
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('select') as HTMLSelectElement).value).toBe('UM');
  });

  it('oferece nova tentativa após falha ao carregar o catálogo', () => {
    const listar = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('Falha')))
      .mockReturnValueOnce(of(resposta()));
    const fixture = montar(listar);
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Não foi possível carregar os tipos de ato');
    tela.querySelector('button')?.click();
    fixture.detectChanges();
    expect(listar).toHaveBeenCalledTimes(2);
    expect(tela.querySelector('select')?.textContent).toContain('Primeiro');
  });
});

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

function prepararData() {
  const fixture = montar();
  const edicao = TestBed.inject(AtoDaRetificacaoEmEdicao);
  edicao.formulario.controls.ato.controls.dataDoAto.setValue({
    texto: '2027-01-15',
    incompleta: false,
  });
  fixture.detectChanges();
  const campo = fixture.nativeElement.querySelector('#retificacao-dataDoAto') as HTMLInputElement;
  return { fixture, edicao, campo };
}

/** Com a data incompleta o navegador entrega o valor vazio e marca a entrada como inválida. */
function informarData(campo: HTMLInputElement, incompleta: boolean, valor = ''): void {
  Object.defineProperty(campo, 'validity', { value: { badInput: incompleta }, configurable: true });
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
}

describe('MotivoEAtoDaRetificacaoComponent', () => {
  it('preserva a data e mostra a falta acessível durante a digitação incompleta', () => {
    const { fixture, edicao, campo } = prepararData();
    informarData(campo, true);
    fixture.detectChanges();
    expect(edicao.formulario.controls.ato.controls.dataDoAto.value.texto).toBe('2027-01-15');
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(campo.getAttribute('aria-describedby')).toContain('retificacao-dataDoAto-erros');
    expect(fixture.nativeElement.textContent).toContain('Complete a data do ato.');
  });

  it('retira a falta quando a data fica completa', () => {
    const { fixture, edicao, campo } = prepararData();
    informarData(campo, true);
    informarData(campo, false, '2027-01-16');
    fixture.detectChanges();
    expect(edicao.formulario.controls.ato.controls.dataDoAto.value.texto).toBe('2027-01-16');
    expect(edicao.formulario.controls.ato.controls.dataDoAto.value.incompleta).toBe(false);
    expect(fixture.nativeElement.textContent).not.toContain('Complete a data do ato.');
  });

  it('retira a marca quando o campo é esvaziado', () => {
    const { edicao, campo } = prepararData();
    informarData(campo, true);
    informarData(campo, false, '');
    expect(edicao.formulario.controls.ato.controls.dataDoAto.value.texto).toBe('');
    expect(edicao.formulario.controls.ato.controls.dataDoAto.value.incompleta).toBe(false);
  });

  it('limpa a data do ato digitada pela metade ao descartar', () => {
    const fixture = montar();
    const edicao = TestBed.inject(AtoDaRetificacaoEmEdicao);
    const campo = fixture.nativeElement.querySelector('#retificacao-dataDoAto') as HTMLInputElement;
    let incompleta = true;
    Object.defineProperty(campo, 'validity', {
      get: () => ({ badInput: incompleta }),
      configurable: true,
    });
    Object.defineProperty(campo, 'value', {
      get: () => '',
      set: (valor: string) => {
        if (valor === '') incompleta = false;
      },
      configurable: true,
    });
    campo.dispatchEvent(new Event('blur'));
    expect(edicao.formulario.controls.ato.controls.dataDoAto.value.incompleta).toBe(true);
    edicao.limpar();
    expect(campo.validity.badInput).toBe(false);
    expect(edicao.formulario.controls.ato.controls.dataDoAto.value.incompleta).toBe(false);
  });

  it('descarta a marca ao destruir o campo e recria com a data completa', () => {
    const { fixture, edicao, campo } = prepararData();
    informarData(campo, true);
    expect(edicao.formulario.controls.ato.controls.dataDoAto.value.incompleta).toBe(true);
    fixture.destroy();
    const recriado = TestBed.createComponent(MotivoEAtoDaRetificacaoComponent);
    recriado.detectChanges();
    expect(edicao.formulario.controls.ato.controls.dataDoAto.value.incompleta).toBe(false);
    expect(recriado.nativeElement.querySelector('#retificacao-dataDoAto').value).toBe('2027-01-15');
  });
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

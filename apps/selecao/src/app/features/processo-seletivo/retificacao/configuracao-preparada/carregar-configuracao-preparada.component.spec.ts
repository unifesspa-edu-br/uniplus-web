import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { EscolhaDeDocumentoComponent } from '../../importacao-de-documento/escolha-de-documento.component';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { CarregarConfiguracaoPreparadaComponent } from './carregar-configuracao-preparada.component';

describe('CarregarConfiguracaoPreparadaComponent', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [CarregarConfiguracaoPreparadaComponent],
      providers: [RetificacaoEmEdicao],
    }),
  );

  function montar() {
    const edicao = TestBed.inject(RetificacaoEmEdicao);
    const base = baseDaRetificacao();
    edicao.abrir(base);
    const fixture = TestBed.createComponent(CarregarConfiguracaoPreparadaComponent);
    fixture.detectChanges();
    const escolha = fixture.debugElement
      .queryAll(By.directive(EscolhaDeDocumentoComponent))
      .map((elemento) => elemento.componentInstance as EscolhaDeDocumentoComponent)
      .find((opcao) => opcao.rotulo() === 'Escolher arquivo que só acrescenta');
    if (!escolha) throw new Error('Escolha do arquivo que só acrescenta ausente');
    return { edicao, base, fixture, escolha };
  }

  it('aplica a carga e mostra as duas listas', () => {
    const { edicao, base, fixture, escolha } = montar();
    escolha.iniciada.emit();
    escolha.lido.emit(
      JSON.stringify({
        ...base.documento,
        identificacao: { nome: 'Outro' },
        etapas: [{ chave: 'nova' }],
      }),
    );
    fixture.detectChanges();
    expect(edicao.documento()?.etapas).toEqual([{ chave: 'nova' }]);
    expect(fixture.nativeElement.textContent).toContain('Etapas');
    expect(fixture.nativeElement.textContent).toContain('Identificação');
    expect(fixture.nativeElement.textContent).toContain('O que ficou de fora');
  });

  it('reúne recusas, preserva a edição e anuncia o resumo com foco', () => {
    const { edicao, base, fixture, escolha } = montar();
    edicao.aplicar((documento) => ({ ...documento, etapas: [{ chave: 'editada' }] }));
    const anterior = edicao.documento();
    escolha.iniciada.emit();
    escolha.lido.emit(
      JSON.stringify({
        ...base.documento,
        versaoFormato: 2,
        etapas: [{ chave: 'a' }, { chave: 'a' }],
      }),
    );
    fixture.detectChanges();
    const elemento = fixture.nativeElement as HTMLElement;
    expect(edicao.documento()).toBe(anterior);
    expect(elemento.textContent).toContain(
      'Não foi possível usar este arquivo. Escolha um arquivo de configuração compatível.',
    );
    expect(elemento.textContent).toContain('mesmo identificador interno');
    expect(elemento.querySelector('[aria-live="polite"]')?.contains(document.activeElement)).toBe(
      true,
    );
    expect(document.activeElement?.getAttribute('tabindex')).toBe('-1');
  });

  it('mostra recusa legível para JSON inválido', () => {
    const { edicao, fixture, escolha } = montar();
    const anterior = edicao.documento();
    escolha.iniciada.emit();
    escolha.arquivoRecusado.emit('O arquivo não é um documento JSON válido. Nada foi enviado.');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('JSON válido');
    expect(edicao.documento()).toBe(anterior);
  });
});

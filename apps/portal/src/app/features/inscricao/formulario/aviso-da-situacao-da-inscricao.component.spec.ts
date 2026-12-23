import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DescarteDasAlteracoesDeArquivosComponent } from './descarte-das-alteracoes-de-arquivos.component';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AvisoDaSituacaoDaInscricaoComponent } from './aviso-da-situacao-da-inscricao.component';
import type { FocoDoLink } from './abertura-por-ancora';

describe('aviso de arquivo alterado', () => {
  function montar(aberto: boolean | null) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: GravacaoDaInscricao, useValue: { bloqueada: signal(false) } },
        AnuncioDaInscricao,
      ],
    });
    const fixture = TestBed.createComponent(AvisoDaSituacaoDaInscricaoComponent);
    if (aberto !== null)
      fixture.componentRef.setInput('alteracaoNaoEnviada', {
        formulariosComArquivoAlterado: ['DOCUMENTOS', 'DADOS'],
      });
    fixture.componentRef.setInput('prazoDaAlteracaoEncerrado', aberto === false);
    fixture.componentRef.setInput('titulosDosFormularios', [
      { codigo: 'DOCUMENTOS', titulo: 'Documentos pessoais' },
      { codigo: 'DADOS', titulo: 'Dados pessoais' },
      { codigo: 'OUTRO', titulo: 'Outro formulário' },
    ]);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('anuncia os formulários com arquivo alterado', () => {
    const aviso = montar(true).querySelector('[role="status"]');
    expect(aviso?.textContent).toContain('Documentos pessoais');
    expect(aviso?.textContent).not.toContain('Prazo para reenviar');
    const paragrafos = Array.from(aviso?.querySelectorAll('p') ?? []);
    const texto = paragrafos.find((p) => p.textContent?.includes('Você alterou arquivos'));
    const corpo = texto?.textContent?.replace(/\s+/g, ' ').trim();
    expect(corpo).toBe(
      'Você alterou arquivos, mas ainda não reenviou a inscrição. Até reenviar, vale a versão do seu comprovante.',
    );
  });

  it('avisa quando o prazo terminou', () => {
    const aviso = montar(false).querySelector('[role="status"]');
    const paragrafos = Array.from(aviso?.querySelectorAll('p') ?? []);
    expect(paragrafos.map((p) => p.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Prazo de envio encerrado',
      'O prazo para reenviar terminou. Sua inscrição vale como está no seu comprovante; as alterações feitas depois não foram consideradas.',
      'Formulários com arquivo alterado:',
    ]);
  });

  it('destaca a alteração pendente sem criar outra região viva', () => {
    const status = montar(true).querySelector('[role="status"]');
    expect(status?.querySelector('.alert--warning')?.textContent).toContain(
      'Alteração ainda não enviada',
    );
    expect(status?.querySelectorAll('li')).toHaveLength(2);
    expect(
      Array.from(status?.querySelectorAll('li') ?? [], (item) => item.textContent?.trim()),
    ).toEqual(['Documentos pessoais', 'Dados pessoais']);
    expect(status?.querySelector('[role="alert"]')).toBeNull();
  });

  it('destaca o encerramento do prazo sem criar outra região viva', () => {
    const status = montar(false).querySelector('[role="status"]');
    expect(status?.querySelector('.alert--danger')?.textContent).toContain(
      'Prazo de envio encerrado',
    );
    expect(status?.querySelector('[role="alert"]')).toBeNull();
  });

  it('não mostra aviso sem alteração', () => {
    expect(montar(null).querySelector('[role="status"]')?.textContent?.trim()).toBe('');
  });

  it('mostra o prazo sem exigir alteração de arquivo', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: GravacaoDaInscricao, useValue: { bloqueada: signal(false) } },
        AnuncioDaInscricao,
      ],
    });
    const fixture = TestBed.createComponent(AvisoDaSituacaoDaInscricaoComponent);
    fixture.componentRef.setInput('prazoDaAlteracaoEncerrado', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('O prazo para reenviar terminou.');
    expect(fixture.nativeElement.textContent).not.toContain('Você alterou arquivos');
  });
  it('oferece descarte somente com alteração e prazo aberto', () => {
    expect(montar(true).querySelector('ptl-descarte-das-alteracoes-de-arquivos')).not.toBeNull();
    TestBed.resetTestingModule();
    expect(montar(false).querySelector('ptl-descarte-das-alteracoes-de-arquivos')).toBeNull();
    TestBed.resetTestingModule();
    expect(montar(null).querySelector('ptl-descarte-das-alteracoes-de-arquivos')).toBeNull();
  });

  it('o botão de descarte fica fora da região de status', () => {
    const tela = montar(true);
    const botao = tela.querySelector('ptl-descarte-das-alteracoes-de-arquivos button');
    expect(botao).not.toBeNull();
    expect(botao?.closest('[role="status"]')).toBeNull();
  });

  it('foca a situação após o descarte', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: GravacaoDaInscricao, useValue: { bloqueada: signal(false) } },
        AnuncioDaInscricao,
      ],
    });
    const fixture = TestBed.createComponent(AvisoDaSituacaoDaInscricaoComponent);
    fixture.componentRef.setInput('inscricao', {
      situacao: { codigo: 'ENVIADA' },
      acoes: { podeCorrigir: true },
      numeroDoComprovante: null,
    });
    fixture.componentRef.setInput('alteracaoNaoEnviada', { formulariosComArquivoAlterado: [] });
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const grupo = fixture.nativeElement.querySelector('[role="group"]') as HTMLElement;
    const filho = fixture.debugElement.query(
      By.directive(DescarteDasAlteracoesDeArquivosComponent),
    );
    filho.componentInstance.descartadas.emit();
    expect(document.activeElement).toBe(grupo);
  });
});

describe('foco do aviso da situação', () => {
  function montar(focoDoLink: FocoDoLink = 'livre') {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AvisoDaSituacaoDaInscricaoComponent);
    const textoAoFocar: string[] = [];
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement) {
      textoAoFocar.push(this.isConnected ? (this.textContent ?? '') : '');
    });
    const link = (valor: FocoDoLink) => {
      fixture.componentRef.setInput('focoDoLink', valor);
      fixture.detectChanges();
      TestBed.tick();
    };
    link(focoDoLink);
    const enviada = (numeroDoComprovante: number) => {
      fixture.componentRef.setInput('inscricao', {
        situacao: { codigo: 'ENVIADA' },
        acoes: { podeCorrigir: true },
        numeroDoComprovante,
      });
      fixture.detectChanges();
      TestBed.tick();
    };
    return { fixture, textoAoFocar, enviada, link };
  }

  afterEach(() => vi.restoreAllMocks());

  it('só pede o foco com o aviso já desenhado', () => {
    const { textoAoFocar, enviada } = montar();

    enviada(1);

    expect(textoAoFocar).toEqual([expect.stringContaining('Inscrição enviada')]);
  });

  it('não repete o foco na mesma situação e foca o comprovante novo', () => {
    const { textoAoFocar, enviada } = montar();
    enviada(1);

    enviada(1);
    expect(textoAoFocar).toHaveLength(1);

    enviada(2);
    expect(textoAoFocar).toHaveLength(2);
  });

  it('espera a resolução do link e toma o foco se ele não levar a lugar nenhum', () => {
    const { textoAoFocar, enviada, link } = montar('a-resolver');
    enviada(1);
    expect(textoAoFocar).toEqual([]);

    link('livre');

    expect(textoAoFocar).toHaveLength(1);
  });

  it('deixa o foco com o link atendido e toma o do comprovante novo', () => {
    const { textoAoFocar, enviada, link } = montar('a-resolver');
    enviada(1);

    link('atendendo');
    link('livre');
    expect(textoAoFocar).toEqual([]);

    enviada(2);
    expect(textoAoFocar).toHaveLength(1);
  });

  it.each([
    ['incerta', 'semConfirmacao', true],
    ['fechada', 'inscricao', { situacao: { codigo: 'RASCUNHO' }, acoes: {} }],
  ])('toma o foco na situação %s sem esperar o link', (_situacao, entrada, valor) => {
    const { fixture, textoAoFocar } = montar('a-resolver');

    fixture.componentRef.setInput(entrada, valor);
    fixture.detectChanges();
    TestBed.tick();

    expect(textoAoFocar).toHaveLength(1);
  });
});

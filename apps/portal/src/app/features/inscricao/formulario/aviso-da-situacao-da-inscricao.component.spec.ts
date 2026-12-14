import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DescarteDasAlteracoesDeArquivosComponent } from './descarte-das-alteracoes-de-arquivos.component';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import { describe, expect, it } from 'vitest';
import { AvisoDaSituacaoDaInscricaoComponent } from './aviso-da-situacao-da-inscricao.component';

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

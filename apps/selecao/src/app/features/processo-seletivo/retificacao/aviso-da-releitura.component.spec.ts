import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AvisoDaReleituraComponent } from './aviso-da-releitura.component';
import { ReleituraDaRetificacao } from './releitura-da-retificacao.service';

describe('Aviso da releitura', () => {
  it('anuncia o descarte do preenchimento sem oferecer reinclusão', () => {
    const releitura = releituraComFalha('uniplus.selecao.erro');
    releitura.preenchimentoDescartado.set(true);
    TestBed.configureTestingModule({
      providers: [{ provide: ReleituraDaRetificacao, useValue: releitura }],
    });
    const tela = TestBed.createComponent(AvisoDaReleituraComponent);
    tela.componentRef.setInput('enderecoDaConsulta', ['/']);
    tela.detectChanges();
    const raiz = tela.nativeElement as HTMLElement;
    expect(raiz.querySelector('ui-alert[variant="warning"] [role="alert"]')?.textContent).toContain(
      'O preenchimento das vagas mudou na versão publicada; vale o da versão publicada.',
    );
    expect(raiz.querySelector('button')).toBeNull();
  });
  it('pede para carregar o arquivo de novo quando a versão publicada mudou', () => {
    const releitura = releituraComFalha('uniplus.selecao.erro');
    releitura.arquivoDescartado.set(true);
    TestBed.configureTestingModule({
      providers: [{ provide: ReleituraDaRetificacao, useValue: releitura }],
    });
    const tela = TestBed.createComponent(AvisoDaReleituraComponent);
    tela.componentRef.setInput('enderecoDaConsulta', ['/']);
    tela.detectChanges();
    const aviso = (tela.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(aviso?.textContent).toContain('A versão publicada mudou');
    expect(aviso?.textContent).toContain('antes de carregar o arquivo de novo');
  });
  it.each([
    ['uniplus.client.unexpected_response', MENSAGEM_SEM_RESPOSTA],
    ['uniplus.selecao.erro', 'Falha na releitura'],
  ])('escolhe o texto da releitura: %s', (code, esperado) => {
    prepararFalha(code);
    const tela = TestBed.createComponent(AvisoDaReleituraComponent);
    tela.componentRef.setInput('enderecoDaConsulta', ['/']);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain(esperado);
  });

  it('anuncia a falha da releitura uma única vez', () => {
    prepararFalha('uniplus.selecao.erro');
    const tela = TestBed.createComponent(AvisoDaReleituraComponent);
    tela.componentRef.setInput('enderecoDaConsulta', ['/']);
    tela.detectChanges();
    const raiz = tela.nativeElement as HTMLElement;
    expect(raiz.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(raiz.querySelectorAll('p p')).toHaveLength(0);
    expect(raiz.querySelectorAll('p ul')).toHaveLength(0);
    expect(raiz.querySelector('[role="alert"] sel-falha-da-api')?.textContent).toContain(
      'Falha na releitura',
    );
  });

  it.each([
    { retirada: false, incompleta: true },
    { retirada: true, incompleta: true },
    { retirada: false, incompleta: false },
  ])('explica a data na releitura: %o', ({ retirada, incompleta }) => {
    TestBed.configureTestingModule({
      imports: [AvisoDaReleituraComponent],
      providers: [
        {
          provide: ReleituraDaRetificacao,
          useValue: {
            inclusoesEmConflito: signal([]),
            identificadorDescartado: signal(null),
            datasQueMudaram: signal([
              {
                parte: 'fase',
                nome: 'Inscrição',
                campo: 'inicio',
                aoAbrirEra: '2027-01-01T03:00:00Z',
                agoraE: '2027-01-02T03:00:00Z',
                voceInformou: incompleta ? undefined : '2027-01-03T03:00:00Z',
                retirada,
                incompleta,
              },
            ]),
            anexosSubstituidos: signal(false),
            preenchimentoDescartado: signal(false),
            arquivoDescartado: signal(false),
            falha: signal(null),
            naoSeRetificaMais: signal(false),
            anexosNaoLidosAposEdicao: signal(false),
          },
        },
      ],
    });
    const tela = TestBed.createComponent(AvisoDaReleituraComponent);
    tela.componentRef.setInput('enderecoDaConsulta', ['/']);
    tela.detectChanges();
    const texto = (tela.nativeElement.querySelector('li').textContent as string)
      .replace(/\s+/g, ' ')
      .trim();
    const frase = retirada
      ? 'saiu da versão atual. A data que você está preenchendo está incompleta.'
      : incompleta
        ? 'ao abrir era 01/01/2027 às 00:00, agora é 02/01/2027 às 00:00. A data que você está preenchendo está incompleta.'
        : 'ao abrir era 01/01/2027 às 00:00, agora é 02/01/2027 às 00:00, você informou 03/01/2027 às 00:00.';
    expect(texto).toBe(`Fase Inscrição, início: ${frase}`);
    expect(tela.nativeElement.querySelectorAll('p p')).toHaveLength(0);
    expect(tela.nativeElement.querySelectorAll('p ul')).toHaveLength(0);
  });
});

function prepararFalha(code: string): void {
  TestBed.configureTestingModule({
    providers: [{ provide: ReleituraDaRetificacao, useValue: releituraComFalha(code) }],
  });
}

function releituraComFalha(code: string) {
  return {
    inclusoesEmConflito: signal([]),
    identificadorDescartado: signal(null),
    datasQueMudaram: signal([]),
    anexosSubstituidos: signal(false),
    preenchimentoDescartado: signal(false),
    arquivoDescartado: signal(false),
    falha: signal({
      code,
      title: 'Falha na releitura',
      type: 'about:blank',
      status: 503,
      traceId: '',
    }),
    naoSeRetificaMais: signal(false),
    anexosNaoLidosAposEdicao: signal(false),
  };
}

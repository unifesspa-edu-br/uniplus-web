import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { andamentoFicticio, baseDaRetificacao } from '../retificacao.testing';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { ListaDasExigenciasDaFaseComponent } from './lista-das-exigencias-da-fase.component';

describe('Anúncio das exigências', () => {
  it('anuncia a restauração e mantém o foco ao restaurar e desfazer', async () => {
    TestBed.configureTestingModule({
      imports: [ListaDasExigenciasDaFaseComponent],
      providers: [
        RetificacaoEmEdicao,
        {
          provide: LeituraDaVersaoVigente,
          useValue: andamentoFicticio(new Map([['fase', 'EM_ANDAMENTO']])),
        },
        { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: signal(true) } },
      ],
    });
    const base = baseDaRetificacao();
    TestBed.inject(RetificacaoEmEdicao).abrir({
      ...base,
      documento: {
        ...base.documento,
        cronograma: {
          fases: [
            {
              chave: 'fase',
              tipoFaseCodigo: 'INSCRICAO',
              tipoFaseNome: 'INSCRICAO',
              noMesmoMomentoDaAnterior: false,
            },
          ],
        },
      },
    });
    const tela = TestBed.createComponent(ListaDasExigenciasDaFaseComponent);
    tela.componentRef.setInput('fase', {
      chave: 'fase',
      tipoFaseCodigo: 'INSCRICAO',
      tipoFaseNome: 'INSCRICAO',
    });
    tela.componentRef.setInput('tipos', []);
    tela.componentRef.setInput('retiradasAntes', [
      {
        restauracao: {
          exigencias: [
            {
              chave: 'doc',
              faseChave: 'fase',
              tipoDocumentoCodigo: 'DOC',
              tipoDocumentoNome: 'DOC',
            },
          ],
          regras: [],
        },
        voltaForaDoGrupo: false,
      },
    ]);
    tela.detectChanges();
    const botao = tela.nativeElement.querySelector('button') as HTMLButtonElement;
    botao.click();
    tela.detectChanges();
    await Promise.resolve();
    expect(document.activeElement).toBe(botao);
    expect(tela.nativeElement.querySelector('[role="status"]').textContent).toBe(
      'Documento DOC — fase INSCRICAO restaurado.',
    );
    botao.click();
    tela.detectChanges();
    await Promise.resolve();
    expect(document.activeElement).toBe(botao);
    expect(tela.nativeElement.querySelector('[role="status"]').textContent).toBe(
      'Documento DOC — fase INSCRICAO retirado.',
    );
    expect(tela.nativeElement.querySelector('section').hasAttribute('aria-live')).toBe(false);
  });
});

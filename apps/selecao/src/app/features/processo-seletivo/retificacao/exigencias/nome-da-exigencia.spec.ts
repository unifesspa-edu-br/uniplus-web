import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { andamentoFicticio, baseDaRetificacao } from '../retificacao.testing';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { ListaDasExigenciasDaFaseComponent } from './lista-das-exigencias-da-fase.component';

it('distingue o mesmo documento em duas fases e na mesma fase', async () => {
  TestBed.configureTestingModule({
    imports: [ListaDasExigenciasDaFaseComponent],
    providers: [
      RetificacaoEmEdicao,
      {
        provide: LeituraDaVersaoVigente,
        useValue: andamentoFicticio(
          new Map([
            ['inscricao', 'EM_ANDAMENTO'],
            ['habilitacao', 'EM_ANDAMENTO'],
          ]),
        ),
      },
      {
        provide: PermissaoDeEnviarARetificacao,
        useValue: { podeEnviar: signal(true) },
      },
    ],
  });
  const fases = [
    {
      chave: 'inscricao',
      tipoFaseCodigo: 'INSCRICAO',
      tipoFaseNome: 'Inscrição',
      noMesmoMomentoDaAnterior: false,
    },
    {
      chave: 'habilitacao',
      tipoFaseCodigo: 'HABILITACAO',
      tipoFaseNome: 'Habilitação',
      noMesmoMomentoDaAnterior: false,
    },
  ];
  const exigencias = [
    {
      chave: 'documento_a',
      faseChave: 'inscricao',
      tipoDocumentoCodigo: 'DOC',
      tipoDocumentoNome: 'DOC',
      obrigatorio: true,
    },
    {
      chave: 'documento_b',
      faseChave: 'habilitacao',
      tipoDocumentoCodigo: 'DOC',
      tipoDocumentoNome: 'DOC',
      obrigatorio: true,
    },
    {
      chave: 'documento_c',
      faseChave: 'habilitacao',
      tipoDocumentoCodigo: 'DOC',
      tipoDocumentoNome: 'DOC',
      obrigatorio: true,
    },
  ];
  const base = baseDaRetificacao();
  TestBed.inject(RetificacaoEmEdicao).abrir({
    ...base,
    documento: {
      ...base.documento,
      cronograma: { fases },
      documentosExigidos: { exigencias },
    },
  });
  const tela = TestBed.createComponent(ListaDasExigenciasDaFaseComponent);
  tela.componentRef.setInput('fase', fases[0]);
  tela.componentRef.setInput('tipos', []);
  tela.componentRef.setInput('retiradasAntes', []);
  tela.detectChanges();
  const botao = tela.nativeElement.querySelector('button') as HTMLButtonElement;
  expect(botao.getAttribute('aria-label')).toBe('Retirar DOC da fase Inscrição');
  botao.click();
  tela.detectChanges();
  await Promise.resolve();
  expect(document.activeElement).toBe(botao);
  expect(botao.getAttribute('aria-label')).toBe('Desfazer a retirada de DOC da fase Inscrição');
  expect(tela.nativeElement.querySelector('[role="status"]').textContent).toContain(
    'DOC — fase Inscrição retirado',
  );
  tela.componentRef.setInput('fase', fases[1]);
  tela.detectChanges();
  const botoes = Array.from((tela.nativeElement as HTMLElement).querySelectorAll('button'));
  expect(botoes.map((item) => item.getAttribute('aria-label'))).toEqual([
    'Retirar DOC (1º de 2) da fase Habilitação',
    'Retirar DOC (2º de 2) da fase Habilitação',
  ]);
});

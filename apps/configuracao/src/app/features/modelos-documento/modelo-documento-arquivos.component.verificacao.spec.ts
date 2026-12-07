import { TestBed } from '@angular/core/testing';
import { SituacaoDoArquivoDoModeloCodigo } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import { ModeloDocumentoArquivosComponent } from './modelo-documento-arquivos.component';
import { ARQUIVO, MODELO } from './modelos-documento.testing';

const arquivo = (codigo: SituacaoDoArquivoDoModeloCodigo, rotulo: string, mensagem: string) => ({
  ...ARQUIVO,
  id: codigo,
  situacao: { codigo, rotulo },
  mensagem,
});

const arquivosComSituacoes = [
  ARQUIVO,
  arquivo(
    SituacaoDoArquivoDoModeloCodigo.EM_VERIFICACAO,
    'Em verificação',
    'Aguarde a verificação.',
  ),
  arquivo(SituacaoDoArquivoDoModeloCodigo.RECUSADO, 'Recusado', 'Envie outro arquivo.'),
];

function prepararModeloComSituacoes() {
  const fixture = TestBed.createComponent(ModeloDocumentoArquivosComponent);
  fixture.componentRef.setInput('modelo', { ...MODELO, arquivos: arquivosComSituacoes });
  fixture.detectChanges();
  return fixture;
}

function verificarSituacoes(linhas: HTMLLIElement[]) {
  expect(
    linhas.map((linha) => linha.querySelector('[role="status"]')?.textContent?.trim()),
  ).toEqual([
    'Confirmado',
    'Em verificação Aguarde a verificação.',
    'Recusado Envie outro arquivo.',
  ]);
  expect(linhas.map((linha) => linha.querySelectorAll('button').length)).toEqual([2, 0, 0]);
}

function arquivoRecusado(verificando: ReturnType<typeof arquivo>) {
  return {
    ...verificando,
    situacao: { codigo: SituacaoDoArquivoDoModeloCodigo.RECUSADO, rotulo: 'Recusado' },
    mensagem: 'Envie outro arquivo.',
  };
}

function atualizarParaRecusado(
  fixture: ReturnType<typeof prepararModeloComSituacoes>,
  verificando: ReturnType<typeof arquivo>,
) {
  fixture.componentRef.setInput('modelo', {
    ...MODELO,
    arquivos: [ARQUIVO, arquivoRecusado(verificando)],
  });
  fixture.detectChanges();
}

const verificando = arquivo(
  SituacaoDoArquivoDoModeloCodigo.EM_VERIFICACAO,
  'Em verificação',
  'Aguarde.',
);

function prepararFocoNoModelo() {
  const fixture = TestBed.createComponent(ModeloDocumentoArquivosComponent);
  fixture.componentRef.setInput('modelo', { ...MODELO, arquivos: [ARQUIVO, verificando] });
  fixture.detectChanges();
  const raiz = fixture.nativeElement as HTMLElement;
  document.body.appendChild(raiz);
  const botao = raiz.querySelector('button') as HTMLButtonElement;
  const status = raiz.querySelectorAll('[role="status"]')[1];
  botao.focus();
  return { fixture, verificando, raiz, botao, status };
}

describe('situação dos arquivos do modelo', () => {
  it('mostra situação e mensagem em cada região de status e ações apenas no confirmado', () => {
    const fixture = prepararModeloComSituacoes();
    const linhas = [...(fixture.nativeElement as HTMLElement).querySelectorAll('li')];
    verificarSituacoes(linhas);
  });

  it('mantém o foco e a região de status ao atualizar a situação', () => {
    const { fixture, verificando, raiz, botao, status } = prepararFocoNoModelo();
    atualizarParaRecusado(fixture, verificando);
    expect(document.activeElement).toBe(botao);
    expect(raiz.querySelectorAll('[role="status"]')[1]).toBe(status);
    expect(status.textContent).toContain('Recusado Envie outro arquivo.');
    fixture.destroy();
    raiz.remove();
  });
});

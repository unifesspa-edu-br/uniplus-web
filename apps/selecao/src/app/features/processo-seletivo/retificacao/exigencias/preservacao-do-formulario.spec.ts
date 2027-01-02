import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { ConfirmacaoDaRetificacaoComponent } from '../confirmacao-da-retificacao.component';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { LeituraDosPreliminaresAbertos } from '../leitura-dos-preliminares-abertos';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { PreenchimentoDasVagasDaRetificacao } from '../vagas/preenchimento-das-vagas-da-retificacao.service';

const palavrasPreservadas = [
  'envios',
  'respostas',
  'arquivos',
  'aceites',
  'comprovantes',
  'versões anteriores',
];

const publicacao = {
  alteracoes: signal([]),
  analise: { resultado: signal(null) },
  analiseAtual: signal(false),
  arquivos: { anexos: signal(undefined) },
  ciclos: { disponiveis: signal([]), marcados: signal([]) },
};

function baseComFormulario() {
  const base = baseDaRetificacao();
  return { ...base, documento: { ...base.documento, formularios: [{ codigo: 'f' }] } };
}

function preparar(): void {
  TestBed.configureTestingModule({
    imports: [ConfirmacaoDaRetificacaoComponent],
    providers: [
      RetificacaoEmEdicao,
      { provide: LeituraDosPreliminaresAbertos, useValue: { conferida: signal(true) } },
      { provide: CatalogoDeDocumentos, useValue: { tiposDocumento: signal([]) } },
      { provide: PublicacaoDaRetificacao, useValue: publicacao },
      { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: signal(true) } },
      { provide: PreenchimentoDasVagasDaRetificacao, useValue: { conjunto: signal([]) } },
    ],
  });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir(baseComFormulario());
  edicao.aplicar((documento) => ({ ...documento, formularios: [] }));
}

it('informa tudo que permanece após retirar formulário', () => {
  preparar();
  const tela = TestBed.createComponent(ConfirmacaoDaRetificacaoComponent);
  tela.componentRef.setInput('visivel', true);
  tela.detectChanges();
  const texto = (tela.nativeElement as HTMLElement).textContent ?? '';
  for (const palavra of palavrasPreservadas) expect(texto).toContain(palavra);
});

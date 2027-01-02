import axe from 'axe-core';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { expect, it } from 'vitest';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { ConfirmacaoDaRetificacaoComponent } from '../confirmacao-da-retificacao.component';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { LeituraDosPreliminaresAbertos } from '../leitura-dos-preliminares-abertos';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { PreenchimentoDasVagasDaRetificacao } from '../vagas/preenchimento-das-vagas-da-retificacao.service';
import { recusasPorExigencia } from './recusas-por-exigencia';
import { ListaDasExigenciasDaFaseComponent } from './lista-das-exigencias-da-fase.component';

const fase = { chave: 'fase', tipoFaseCodigo: 'INSCRICAO', noMesmoMomentoDaAnterior: false };
const publicada = {
  chave: 'publicada',
  faseChave: 'fase',
  tipoDocumentoCodigo: 'DOC',
  obrigatorio: true,
};
const incluida = { ...publicada, chave: 'incluida' };
const tipos = signal([{ codigo: 'DOC', nome: 'Documento fictício' }]);

function preparar() {
  TestBed.configureTestingModule({
    imports: [ConfirmacaoDaRetificacaoComponent, ListaDasExigenciasDaFaseComponent],
    providers: [
      RetificacaoEmEdicao,
      { provide: LeituraDosPreliminaresAbertos, useValue: { conferida: signal(true) } },
      { provide: CatalogoDeDocumentos, useValue: { tiposDocumento: tipos } },
      {
        provide: PublicacaoDaRetificacao,
        useValue: {
          alteracoes: signal([]),
          analise: { resultado: signal(null) },
          analiseAtual: signal(false),
          arquivos: { anexos: signal(undefined) },
          ciclos: { disponiveis: signal([]), marcados: signal([]) },
        },
      },
      { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: signal(true) } },
      { provide: PreenchimentoDasVagasDaRetificacao, useValue: { conjunto: signal([]) } },
    ],
  });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  const documento = {
    ...base.documento,
    cronograma: { fases: [fase] },
    documentosExigidos: { exigencias: [publicada], regrasDeComprovacao: [] },
  } as DocumentoDaConfiguracao;
  edicao.abrir({ ...base, documento });
  edicao.alterarExigencias((atuais) => ({
    ...atuais,
    retiradas: ['publicada'],
    novas: { ...atuais.novas, exigencias: [incluida] },
  }));
  return edicao;
}

it('lista inclusão e retirada com nomes do cadastro e aviso na confirmação', () => {
  preparar();
  const tela = TestBed.createComponent(ConfirmacaoDaRetificacaoComponent);
  tela.componentRef.setInput('visivel', true);
  tela.detectChanges();
  const texto = (tela.nativeElement as HTMLElement).textContent;
  expect(texto).toContain('Incluído: Documento fictício');
  expect(texto).toContain('Retirado: Documento fictício');
  expect(texto).toContain('deixa de contar, mas não é apagado');
});

it('não apresenta violações axe com recusa visível', async () => {
  preparar();
  const tela = TestBed.createComponent(ListaDasExigenciasDaFaseComponent);
  tela.componentRef.setInput('fase', fase);
  tela.componentRef.setInput('tipos', tipos());
  tela.componentRef.setInput('retiradasAntes', []);
  tela.componentRef.setInput('recusasRecebidas', [
    {
      chaves: ['incluida'],
      recusa: {
        campo: '/documentosExigidos/exigencias/0',
        codigo: 'erro',
        mensagem: 'Confira o documento.',
        pagina: null,
        ordem: 0,
        identificadores: [],
      },
    },
  ]);
  tela.detectChanges();
  expect(tela.nativeElement.textContent).toContain('Confira o documento.');
  const incluida = tela.nativeElement.querySelector('[aria-label*="2º de 2"]');
  expect(incluida?.textContent).toContain('A quem se aplica:');
  expect(incluida?.textContent).toContain('Confira o documento.');
  const resultado = await axe.run(tela.nativeElement, {
    rules: {
      region: { enabled: false },
      'color-contrast': { enabled: false },
    },
  });
  expect(resultado.violations).toEqual([]);
});

it('usa mensagem da API para código desconhecido e preserva o link seguro', () => {
  const [item] = recusasPorExigencia(
    [
      {
        campo: '/documentosExigidos',
        codigo: 'uniplus.selecao.desconhecido',
        mensagem: 'Texto livre',
        pagina: 'https://exemplo.test/erro',
        ordem: 0,
        identificadores: [],
      },
    ],
    null,
    'Título recebido',
  );
  expect(item.recusa.mensagem).toBe('Texto livre');
  expect(
    recusasPorExigencia([{ ...item.recusa, mensagem: '' }], null, 'Título recebido')[0].recusa
      .mensagem,
  ).toBe('Título recebido');
  expect(item.recusa.codigo).toBe('uniplus.selecao.desconhecido');
  expect(item.recusa.pagina).toBe('https://exemplo.test/erro');
});

import axe from 'axe-core';
import { signal } from '@angular/core';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { describe, expect, it, vi } from 'vitest';
import { ConversaoDasExigenciasNovas } from './conversao-das-exigencias-novas.service';
import { provideApiDosTiposDeDecisao } from '../../wizard/shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { dtoComCronograma } from '../../wizard/shared/hidratacao.testing';
import { faseDoServidor } from '../../wizard/shared/cronograma-do-servidor.testing';
import { comDocumentosExigidos } from '../../wizard/documento/exigencias/exigencias.testing';
import { InclusaoNaRetificacao } from '../../wizard/passos/fase/documentos/inclusao-na-retificacao';
import { retirarExigencia } from './alteracoes-das-exigencias';
import { DocumentosDaFaseComponent } from '../../wizard/passos/fase/documentos/documentos-da-fase.component';
import { ProcessoSeletivoStore } from '../../wizard/processo-seletivo.store';
import { SituacaoDosCatalogosDoCronograma } from '../../wizard/passos/cronograma/catalogos/situacao-dos-catalogos-do-cronograma.service';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { FaseEmEdicao } from '../../wizard/passos/fase/fase-em-edicao';
import { TIPOS_DOCUMENTO } from '../../wizard/passos/fase/fase.testing';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import {
  BASE,
  andamentoFicticio,
  baseDaRetificacao,
  provedoresDeLeitura,
} from '../retificacao.testing';
import { VersoesAnteriores } from './versoes-anteriores.service';
import { ExigenciasNovasDaRetificacaoComponent } from './exigencias-novas-da-retificacao.component';
import { ResumoDasExigenciasAlteradasComponent } from './resumo-das-exigencias-alteradas.component';
import { faseEmConsulta } from '../consulta-da-fase';
import { fasesDaRetificacao } from '../fases-da-retificacao';

function montar(tipoPublicado = 'OUTRO', andamento = 'EM_ANDAMENTO') {
  const processo = dtoComCronograma({
    cronogramaFases: [faseDoServidor()],
    etapas: [],
    formularios: [],
  });
  const estado = signal<import('./versoes-anteriores.service').EstadoDasVersoesAnteriores>({
    estado: 'lido',
    documentos: [],
  });
  const ler = vi.fn(() => estado.set({ estado: 'lido', documentos: [] }));
  TestBed.configureTestingModule({
    imports: [ExigenciasNovasDaRetificacaoComponent],
    providers: [
      ...provedoresDeLeitura,
      RetificacaoEmEdicao,
      ConversaoDasExigenciasNovas,
      CatalogoDeDocumentos,
      provideApiDosTiposDeDecisao(),
      { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      { provide: ORGANIZACAO_BASE_PATH, useValue: BASE },
      { provide: PUBLICACOES_BASE_PATH, useValue: BASE },
      {
        provide: LeituraDaVersaoVigente,
        useValue: {
          estado: signal({ estado: 'aberta', processo }),
          ...andamentoFicticio(new Map([['fase', andamento]])),
        },
      },
      {
        provide: VersoesAnteriores,
        useValue: {
          estado,
          ler,
          retiradasAntes: signal({ restauraveis: [], chavesDeVersoesAnteriores: [] }),
        },
      },
    ],
  });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  edicao.abrir({
    ...base,
    documento: comDocumentosExigidos(
      {
        exigencias: [{ chave: 'publicada', faseChave: 'fase', tipoDocumentoCodigo: tipoPublicado }],
      },
      [{ chave: 'fase', tipoFaseCodigo: 'HOMOLOGACAO_INSCRICOES' }],
    ),
  });
  const tela = TestBed.createComponent(ExigenciasNovasDaRetificacaoComponent);
  tela.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  for (const pedido of http.match(() => true)) {
    expect(pedido.request.method).toBe('GET');
    pedido.flush(pedido.request.url.includes('tipos-documento') ? TIPOS_DOCUMENTO : []);
  }
  tela.detectChanges();
  return { tela, edicao, http, estado, ler };
}

function conferirDocumentos(edicao: RetificacaoEmEdicao): void {
  const exigencias = edicao.documento()?.documentosExigidos?.exigencias;
  expect(exigencias).toHaveLength(2);
  expect(exigencias?.[0].chave).toBe('publicada');
  expect(exigencias?.[1].chave).not.toBe('publicada');
}

function incluirFaseNaEdicao(edicao: RetificacaoEmEdicao): void {
  const base = edicao.base();
  if (!base) throw new Error('Base ausente');
  edicao.abrir({ ...base, documento: { ...base.documento, cronograma: { fases: [] } } });
  edicao.aplicar(() => base.documento);
}

const faseNova = {
  chave: 'nova',
  tipoFaseCodigo: 'HABILITACAO',
  tipoFaseNome: 'Habilitação',
  noMesmoMomentoDaAnterior: false,
};

function acrescentarFaseNova(edicao: RetificacaoEmEdicao): void {
  edicao.aplicar((documento) => ({
    ...documento,
    cronograma: {
      fases: [...(documento.cronograma?.fases ?? []), faseNova],
    },
  }));
}

function incluirDocumentoNaFaseNova(tela: ReturnType<typeof montar>['tela']): void {
  tela.debugElement.injector.get(FaseEmEdicao).faseAberta.set('nova');
  tela.detectChanges();
  const editor = tela.debugElement.query(By.directive(DocumentosDaFaseComponent))
    .componentInstance as DocumentosDaFaseComponent;
  editor.escolherDocumento(TIPOS_DOCUMENTO[0].id);
  editor.acrescentarDocumento();
  tela.detectChanges();
}

function conferirConsultaDasFases(edicao: RetificacaoEmEdicao): void {
  const base = edicao.base()?.documento;
  if (!base) throw new Error('Base ausente');
  const leitura = TestBed.inject(LeituraDaVersaoVigente);
  expect(faseEmConsulta(leitura, 'fase', base)).toBe(true);
  expect(faseEmConsulta(leitura, 'nova', base)).toBe(false);
}

describe('Editor de exigências novas da retificação', () => {
  it('inclui exigência da fase nova no documento e no resumo', () => {
    const { tela, edicao } = montar();
    acrescentarFaseNova(edicao);
    tela.detectChanges();
    incluirDocumentoNaFaseNova(tela);
    expect(edicao.documento()?.documentosExigidos?.exigencias?.[1].faseChave).toBe('nova');
    const resumo = TestBed.createComponent(ResumoDasExigenciasAlteradasComponent);
    resumo.detectChanges();
    expect(resumo.nativeElement.textContent).toContain('Habilitação');
  });

  it('usa as mesmas fases no seletor, na consulta e no resumo', () => {
    const { tela, edicao } = montar('OUTRO', 'CONCLUIDA');
    acrescentarFaseNova(edicao);
    tela.detectChanges();
    const base = edicao.base()?.documento;
    if (!base) throw new Error('Base ausente');
    const fases = fasesDaRetificacao(base, edicao.documento());
    const opcoes = [...tela.nativeElement.querySelectorAll('select option')].slice(1);
    expect(opcoes.map((item) => (item as HTMLOptionElement).textContent?.trim())).toEqual(
      fases.map((fase) => fase.tipoFaseNome?.trim() || 'Fase sem nome informado'),
    );
    conferirConsultaDasFases(edicao);
    expect(edicao.contextoDoNomeDasExigencias().fases).toEqual(fases);
  });
  it('apresenta uma descrição quando a fase importada não tem nome', () => {
    const { tela } = montar();
    const opcoes = tela.nativeElement.querySelectorAll(
      'select option',
    ) as NodeListOf<HTMLOptionElement>;
    expect(opcoes[1].textContent?.trim()).toBe('Fase sem nome informado');
  });

  it('oferece a fase nova junto da publicada na ordem do documento', () => {
    const { tela, edicao } = montar();
    acrescentarFaseNova(edicao);
    tela.detectChanges();
    const opcoes = [...tela.nativeElement.querySelectorAll('select option')].map((opcao) =>
      (opcao as HTMLOptionElement).textContent?.trim(),
    );
    expect(opcoes).toEqual(['Selecione uma fase', 'Fase sem nome informado', 'Habilitação']);
  });

  it('permite incluir exigência em fase nova sem andamento', () => {
    const { tela, edicao } = montar('OUTRO', 'ausente');
    vi.spyOn(TestBed.inject(LeituraDaVersaoVigente), 'andamentoConhecido').mockReturnValue(false);
    incluirFaseNaEdicao(edicao);
    tela.debugElement.injector.get(FaseEmEdicao).faseAberta.set('tipo-fase-homologacao');
    tela.detectChanges();
    const editor = tela.debugElement.query(By.directive(DocumentosDaFaseComponent))
      .componentInstance as DocumentosDaFaseComponent;
    editor.escolherDocumento(TIPOS_DOCUMENTO[0].id);
    editor.acrescentarDocumento();
    tela.detectChanges();
    expect(edicao.documento()?.documentosExigidos?.exigencias).toHaveLength(2);
  });
  it('impede inclusão na fase concluída na tela e no handler', () => {
    const { tela, edicao } = montar('OUTRO', 'CONCLUIDA');
    tela.debugElement.injector.get(FaseEmEdicao).faseAberta.set('tipo-fase-homologacao');
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Fase concluída: só consulta.');
    const botao = [...tela.nativeElement.querySelectorAll('button')].find((item) =>
      (item as HTMLButtonElement).textContent?.includes('Acrescentar documento'),
    ) as HTMLButtonElement;
    expect(botao.matches(':disabled')).toBe(true);
    const editor = tela.debugElement.query(By.directive(DocumentosDaFaseComponent))
      .componentInstance as DocumentosDaFaseComponent;
    editor.escolherDocumento(TIPOS_DOCUMENTO[0].id);
    editor.acrescentarDocumento();
    tela.detectChanges();
    expect(edicao.documento()?.documentosExigidos?.exigencias).toHaveLength(1);
  });

  it('inclui outra exigência do tipo já publicado com chave distinta', () => {
    const { tela, edicao } = montar('CPF');
    tela.debugElement.injector.get(FaseEmEdicao).faseAberta.set('tipo-fase-homologacao');
    tela.detectChanges();
    const editor = tela.debugElement.query(By.directive(DocumentosDaFaseComponent))
      .componentInstance as DocumentosDaFaseComponent;
    editor.escolherDocumento(TIPOS_DOCUMENTO[0].id);
    editor.acrescentarDocumento();
    tela.detectChanges();
    conferirDocumentos(edicao);
  });

  it('inclui documento no rascunho da retificação sem alterar o publicado', () => {
    const { tela, edicao, http } = montar();
    const injetor = tela.debugElement.injector;
    expect(injetor.get(SituacaoDosCatalogosDoCronograma).erro()).toBeNull();
    injetor.get(FaseEmEdicao).faseAberta.set('tipo-fase-homologacao');
    tela.detectChanges();
    expect(injetor.get(FaseEmEdicao).faseDoRascunho()).not.toBeNull();
    expect(injetor.get(CatalogoDeDocumentos).tiposDocumento()).toHaveLength(1);
    const editor = tela.debugElement.query(By.directive(DocumentosDaFaseComponent))
      .componentInstance as DocumentosDaFaseComponent;
    editor.escolherDocumento(TIPOS_DOCUMENTO[0].id);
    editor.acrescentarDocumento();
    tela.detectChanges();
    expect(injetor.get(ProcessoSeletivoStore).draft().documentos.regrasDeComprovacao).toHaveLength(
      1,
    );
    expect(tela.nativeElement.textContent).not.toContain('Não foi possível preparar');
    conferirDocumentos(edicao);
    edicao.descartar();
    tela.destroy();
    const recriada = TestBed.createComponent(ExigenciasNovasDaRetificacaoComponent);
    recriada.detectChanges();
    expect(
      recriada.debugElement.injector.get(ProcessoSeletivoStore).draft().documentos
        .regrasDeComprovacao,
    ).toEqual([]);
    for (const pedido of http.match(() => true)) {
      expect(pedido.request.method).toBe('GET');
      if (!pedido.cancelled) pedido.flush([]);
    }
  });

  it('mantém o tipo publicado disponível na retificação', () => {
    const { tela, edicao } = montar();
    const injetor = tela.debugElement.injector;
    expect(injetor.get(InclusaoNaRetificacao)).toBe(true);
    injetor.get(FaseEmEdicao).faseAberta.set('tipo-fase-homologacao');
    const catalogo = injetor.get(CatalogoDeDocumentos);
    catalogo.tiposDocumento.set([{ ...TIPOS_DOCUMENTO[0], codigo: 'OUTRO' }]);
    tela.detectChanges();
    const editor = tela.debugElement.query(By.directive(DocumentosDaFaseComponent))
      .componentInstance as DocumentosDaFaseComponent;
    expect(editor.documentosDisponiveis().flatMap((grupo) => grupo.options)).toContainEqual(
      expect.objectContaining({ value: TIPOS_DOCUMENTO[0].id }),
    );
    edicao.alterarExigencias((atuais) => retirarExigencia(atuais, 'publicada'));
    expect(editor.documentosDisponiveis().flatMap((grupo) => grupo.options)).toContainEqual(
      expect.objectContaining({ value: TIPOS_DOCUMENTO[0].id }),
    );
  });

  it('preserva a fase escolhida ao recriar e limpa ao descartar', () => {
    const { tela, edicao } = montar();
    const seletor = tela.nativeElement.querySelector('select') as HTMLSelectElement;
    seletor.value = 'tipo-fase-homologacao';
    seletor.dispatchEvent(new Event('change'));
    edicao.alterarExigencias((atuais) => retirarExigencia(atuais, 'publicada'));
    tela.destroy();
    const recriada = TestBed.createComponent(ExigenciasNovasDaRetificacaoComponent);
    recriada.detectChanges();
    expect(recriada.debugElement.injector.get(FaseEmEdicao).faseAberta()).toBe(
      'tipo-fase-homologacao',
    );
    edicao.descartar();
    expect(edicao.faseDasExigenciasNovas()).toBe('');
  });

  it('mantém a falta do tipo ausente após fechar o editor e a remove quando o cadastro volta', () => {
    const { tela } = montar();
    const injetor = tela.debugElement.injector;
    const catalogo = injetor.get(CatalogoDeDocumentos);
    const conversao = injetor.get(ConversaoDasExigenciasNovas);
    injetor.get(FaseEmEdicao).faseAberta.set('tipo-fase-homologacao');
    tela.detectChanges();
    const editor = tela.debugElement.query(By.directive(DocumentosDaFaseComponent))
      .componentInstance as DocumentosDaFaseComponent;
    editor.escolherDocumento(TIPOS_DOCUMENTO[0].id);
    editor.acrescentarDocumento();
    tela.detectChanges();
    catalogo.tiposDocumento.set([]);
    expect(conversao.faltas()[0].mensagem).toContain('Não foi possível preparar');
    tela.destroy();
    expect(conversao.faltas()).toHaveLength(1);
    catalogo.tiposDocumento.set(TIPOS_DOCUMENTO);
    TestBed.tick();
    expect(conversao.faltas()).toEqual([]);
  });

  it('informa falhas de leitura e remove a falta depois de tentar novamente', () => {
    const { tela, http, estado, ler } = montar();
    const injetor = tela.debugElement.injector;
    const catalogo = injetor.get(CatalogoDeDocumentos);
    const conversao = injetor.get(ConversaoDasExigenciasNovas);
    injetor.get(FaseEmEdicao).faseAberta.set('tipo-fase-homologacao');
    tela.detectChanges();
    const editor = tela.debugElement.query(By.directive(DocumentosDaFaseComponent))
      .componentInstance as DocumentosDaFaseComponent;
    editor.escolherDocumento(TIPOS_DOCUMENTO[0].id);
    editor.acrescentarDocumento();
    tela.detectChanges();
    estado.set({ estado: 'falha', mensagem: 'Falha fictícia' });
    expect(conversao.faltas()[0].mensagem).toContain('Tentar de novo');
    expect(conversao.faltas()[0].mensagem).not.toContain('Aguarde');
    ler();
    TestBed.tick();
    expect(conversao.faltas()).toEqual([]);
    catalogo.recarregar();
    for (const pedido of http.match(() => true)) {
      pedido.flush(null, { status: 500, statusText: 'Erro' });
    }
    tela.detectChanges();
    expect(conversao.faltas()[0].mensagem).toContain('Alterar documentos exigidos');
    expect(conversao.faltas()[0].mensagem).toContain('Tentar novamente');
    expect(conversao.faltas()[0].mensagem).not.toContain('Aguarde');
    const botao = [...tela.nativeElement.querySelectorAll('button')].find((item) =>
      (item as HTMLButtonElement).textContent?.includes('Tentar novamente'),
    ) as HTMLButtonElement;
    botao.click();
    for (const pedido of http.match(() => true)) {
      if (!pedido.cancelled) {
        pedido.flush(pedido.request.url.includes('tipos-documento') ? TIPOS_DOCUMENTO : []);
      }
    }
    tela.detectChanges();
    expect(conversao.faltas()).toEqual([]);
  });

  it('associa o seletor de fase a um rótulo e não tem violações detectáveis', async () => {
    const { tela } = montar();
    const resultado = await axe.run(tela.nativeElement, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(resultado.violations).toEqual([]);
  });
});

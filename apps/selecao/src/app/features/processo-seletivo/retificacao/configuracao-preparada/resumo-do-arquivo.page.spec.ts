import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import { EscolhaDeDocumentoComponent } from '../../importacao-de-documento/escolha-de-documento.component';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { RetificacaoDoProcessoPage } from '../retificacao-do-processo.page';
import { catalogosDosNomes } from './catalogos-dos-nomes.testing';
import {
  PROCESSO_ID,
  documentoDaVersao,
  iniciarPagina,
  montarPagina,
  responderLeitura,
  tick,
} from '../retificacao.testing';

const identificacao = { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' };
const publicado = {
  ...documentoDaVersao('Processo Exemplo'),
  identificacao,
  distribuicaoVagas: [{ modalidades: [{ codigo: 'MODALIDADE_A', nome: 'Ampla concorrência' }] }],
  cronograma: {
    fases: [
      {
        chave: 'chave-inscricao',
        tipoFaseCodigo: 'INSCRICAO',
        tipoFaseNome: 'Inscrição',
        fim: '2027-01-10T03:00:00Z',
        bancasRequeridas: [{ chave: 'chave-banca', tipoBancaCodigo: 'BANCA_ANALISE' }],
      },
    ],
  },
} as unknown as DocumentoDaConfiguracao;
const formaDaSessao = { forma: 'PRESENCIAL', local: 'Prédio Exemplo, sala 1' };
const arquivo = {
  ...publicado,
  versao: undefined,
  cronograma: {
    fases: [
      {
        chave: 'chave-inscricao',
        tipoFaseCodigo: 'INSCRICAO',
        fim: '2027-01-12T00:00:00-03:00',
        bancasRequeridas: [
          {
            chave: 'chave-banca',
            tipoBancaCodigo: 'BANCA_ANALISE',
            modalidadesDaConvocacao: ['MODALIDADE_A'],
          },
        ],
      },
      {
        chave: 'chave-habilitacao',
        tipoFaseCodigo: 'HABILITACAO',
        inicio: '2027-01-29T15:00:00Z',
        fim: '2027-03-13T02:59:59Z',
      },
    ],
  },
  etapas: [
    {
      chave: 'chave-etapa',
      nome: 'Análise documental',
      faseChave: 'chave-habilitacao',
      bancas: [
        { chave: 'chave-1', tipoBancaCodigo: 'BANCA_ANALISE', formaDaSessao },
        { chave: 'chave-2', tipoBancaCodigo: 'BANCA_ANALISE', formaDaSessao },
      ],
    },
  ],
  documentosExigidos: {
    exigencias: [
      { chave: 'chave-rg', tipoDocumentoCodigo: 'TIPO_RG', faseChave: 'chave-habilitacao' },
    ],
  },
};

describe('Resumo do arquivo na página de retificação', () => {
  let pagina: ComponentFixture<RetificacaoDoProcessoPage>;

  beforeEach(async () => {
    montarPagina(
      catalogosDosNomes({
        fases: [
          { codigo: 'INSCRICAO', nome: 'Inscrição' },
          { codigo: 'HABILITACAO', nome: 'Habilitação' },
        ],
        bancas: [{ codigo: { codigo: 'BANCA_ANALISE', rotulo: 'Banca de análise' } }],
        documentos: [{ codigo: 'TIPO_RG', nome: 'RG' }],
      }),
    );
    pagina = iniciarPagina(false);
    responderLeitura(TestBed.inject(HttpTestingController), PROCESSO_ID, publicado);
    await atualizar();
    const escolha = pagina.debugElement.query(By.directive(EscolhaDeDocumentoComponent))
      .componentInstance as EscolhaDeDocumentoComponent;
    escolha.iniciada.emit();
    escolha.lido.emit(JSON.stringify(arquivo));
    await atualizar();
  });

  async function atualizar(): Promise<void> {
    await tick();
    pagina.detectChanges();
    await tick();
    pagina.detectChanges();
  }

  const texto = (seletor: string) =>
    (pagina.nativeElement as HTMLElement).querySelector(seletor)?.textContent?.trim();
  const linhas = (seletor: string) =>
    [
      ...(pagina.nativeElement as HTMLElement).querySelectorAll(
        ['p', 'summary', 'li'].map((item) => `${seletor} ${item}`).join(),
      ),
    ].map((item) => item.textContent?.trim().replace(/\s+/g, ' '));

  it.each(['sel-carregar-configuracao-preparada', 'sel-confirmacao-da-retificacao'])(
    'mostra em %s o que muda pelo nome',
    (lugar) => {
      expect(linhas(`${lugar} sel-resumo-do-arquivo`)).toEqual([
        'O que o arquivo muda na versão publicada',
        'Fases',
        'Incluídas: 1',
        'Habilitação: 29/01/2027 às 12:00 a 12/03/2027',
        'Etapas',
        'Incluídas: 1',
        'Análise documental — fase Habilitação, sem data própria',
        'Documentos exigidos',
        'Incluídos: 1',
        'RG — fase Habilitação',
        'Bancas',
        'Incluídas: 2',
        'Banca de análise, etapa Análise documental: 2 incluídas Sessão presencial, local: Prédio Exemplo, sala 1',
        'Sessão presencial, local: Prédio Exemplo, sala 1',
      ]);
    },
  );

  it('dá nome à fase nas datas e nas bancas que mudam, sem repetir as bancas incluídas', () => {
    expect(texto('sel-resumo-das-datas-alteradas')).toContain('Fase: Inscrição — fim');
    expect(linhas('sel-resumo-das-bancas-alteradas')).toContain(
      'Banca de análise, fase Inscrição: alterada: ' +
        'modalidades atendidas: antes, todas; agora, MODALIDADE_A — Ampla concorrência, a única do processo',
    );
    expect(texto('sel-resumo-das-bancas-alteradas')).not.toContain('incluída');
  });

  it('nomeia a fase da recusa e não mostra chave nem código', () => {
    const publicacao = pagina.debugElement.injector.get(PublicacaoDaRetificacao);
    expect(publicacao.nomeDoCampo('/cronograma/fases/1/inicio')).toBe('Fase Habilitação, início');
    expect((pagina.nativeElement as HTMLElement).textContent).not.toMatch(
      /chave-|HABILITACAO|BANCA_ANALISE|TIPO_RG/,
    );
  });

  it('não leva os nomes ao pedido', () => {
    const publicacao = pagina.debugElement.injector.get(PublicacaoDaRetificacao);
    expect(publicacao.edicao.documento()).toEqual(JSON.parse(JSON.stringify(arquivo)));
  });
});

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
  rotaDoProcesso,
  tick,
  semVocabulariosDaRegraNaPaginaDeRetificacao,
} from '../retificacao.testing';

const identificacao = { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' };
const banca = (chave: string) => ({ chave, tipoBancaCodigo: 'ANALISE' });

function publicado(versao: number): DocumentoDaConfiguracao {
  return {
    ...documentoDaVersao('Processo Exemplo', versao),
    identificacao,
    distribuicaoVagas: [{ ofertaCursoCodigo: 'A' }, { ofertaCursoCodigo: 'B' }],
    cronograma: {
      fases: [
        {
          chave: 'inscricao',
          tipoFaseCodigo: 'INSCRICAO',
          inicio: '2027-01-01T03:00:00Z',
          noMesmoMomentoDaAnterior: false,
        },
        { chave: 'analise', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false },
      ],
    },
    etapas: [{ chave: 'documental', faseChave: 'analise', bancas: [banca('banca-0')] }],
    documentosExigidos: { exigencias: [{ chave: 'publicada', obrigatorio: true }] },
  };
}

const arquivo = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  identificacao,
  distribuicaoVagas: [
    { ofertaCursoCodigo: 'A', vagasOfertadasBase: 40 },
    { ofertaCursoCodigo: 'B', vagasOfertadasBase: 30 },
  ],
  preenchimentoDasVagas: { ordemDeOcupacao: ['AC'], quadroDeRemanejamento: [] },
  cronograma: {
    fases: [
      { chave: 'inscricao', tipoFaseCodigo: 'INSCRICAO', inicio: '2027-01-01T00:00:00-03:00' },
      { chave: 'habilitacao', tipoFaseCodigo: 'HABILITACAO', fim: '2027-02-01T03:00:00Z' },
    ],
  },
  etapas: [
    {
      chave: 'documental',
      faseChave: 'habilitacao',
      bancas: Array.from({ length: 24 }, (_, posicao) => ({
        ...banca(`banca-${posicao}`),
        limiteDeCadastrosPorAvaliador: 10,
      })),
    },
  ],
  documentosExigidos: {
    exigencias: Array.from({ length: 87 }, (_, posicao) => ({
      chave: `exigencia-${posicao}`,
      obrigatorio: posicao % 2 === 0,
    })),
  },
} as unknown as DocumentoDaConfiguracao;

const SECOES_DE_EDICAO = [
  'sel-identificador-da-retificacao',
  'sel-exigencias-da-retificacao',
  'sel-datas-da-retificacao',
  'sel-preenchimento-das-vagas-da-retificacao',
  'sel-bancas-da-retificacao',
];
const FALHA_JSON = { 'Content-Type': 'application/problem+json' };

describe('Arquivo completo na página de retificação', () => {
  let http: HttpTestingController;
  let pagina: ComponentFixture<RetificacaoDoProcessoPage>;
  let publicacao: PublicacaoDaRetificacao;
  const tela = () => pagina.nativeElement as HTMLElement;
  const botao = (texto: string) =>
    [...tela().querySelectorAll('button')].find((item) => item.textContent?.includes(texto));

  beforeEach(async () => {
    montarPagina(catalogosDosNomes());
    semVocabulariosDaRegraNaPaginaDeRetificacao();
    http = TestBed.inject(HttpTestingController);
    pagina = iniciarPagina(false);
    publicacao = pagina.debugElement.injector.get(PublicacaoDaRetificacao);
    responderLeitura(http, PROCESSO_ID, publicado(3));
    await atualizar();
    preencherAtoEEdital();
    await atualizar();
  });

  async function atualizar(): Promise<void> {
    await tick();
    pagina.detectChanges();
    await tick();
    pagina.detectChanges();
  }

  function preencherAtoEEdital(): void {
    publicacao.ato.formulario.patchValue({
      motivo: 'Correção da habilitação',
      ato: {
        tipoAtoCodigo: 'EDITAL_RETIFICACAO',
        orgao: 'Reitoria',
        serie: '1',
        ano: '2027',
        dataDoAto: { texto: '2027-01-15', incompleta: false },
        assinante: 'Reitoria',
      },
    });
    publicacao.arquivos.edital.arquivos.set([
      {
        id: 'edital',
        nome: 'Edital',
        nomeArquivo: 'edital.pdf',
        progress: 100,
        fase: 'confirmado',
        documentoAPublicarId: 'documento',
      },
    ]);
  }

  async function carregar(documento: DocumentoDaConfiguracao = arquivo): Promise<void> {
    const escolha = pagina.debugElement.query(By.directive(EscolhaDeDocumentoComponent))
      .componentInstance as EscolhaDeDocumentoComponent;
    escolha.iniciada.emit();
    escolha.lido.emit(JSON.stringify(documento));
    await atualizar();
    http
      .match(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes/analise`)
      .forEach((conferencia) => conferencia.flush({ partesAlteradas: [], errors: [] }));
    await atualizar();
  }

  function conferirAtoEEdital(): void {
    expect(publicacao.ato.formulario.controls.motivo.value).toBe('Correção da habilitação');
    expect(publicacao.ato.ato().tipoAtoCodigo).toBe('EDITAL_RETIFICACAO');
    expect(publicacao.arquivos.documentoEditalId()).toBe('documento');
  }

  async function responderAnaliseCom(status: number, corpo: object): Promise<void> {
    botao('Enviar retificação')?.click();
    pagina.detectChanges();
    http
      .expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes/analise`)
      .flush(corpo, { status, statusText: 'Resposta', headers: FALHA_JSON });
    await atualizar();
  }

  const problema = (status: number, errors: readonly object[] = []) => ({
    type: 'about:blank',
    title: 'Falha',
    detail: 'Detalhe',
    code: 'uniplus.falha',
    traceId: '',
    status,
    errors,
  });

  it('confere e envia a configuração igual à do arquivo e mantém ato, edital e anexos', async () => {
    await carregar();
    conferirAtoEEdital();

    botao('Enviar retificação')?.click();
    pagina.detectChanges();
    const analise = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes/analise`);
    expect(analise.request.body.configuracao).toEqual(arquivo);
    analise.flush({ partesAlteradas: [{ nome: 'Etapas', ponteiro: '/etapas' }], errors: [] });
    await atualizar();
    const confirmar = tela().querySelector<HTMLButtonElement>(
      'sel-confirmacao-da-retificacao [data-testid="confirm-dialog-confirm"]',
    );
    confirmar?.click();
    pagina.detectChanges();

    const envio = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
    expect(envio.request.headers.get('If-Match')).toBe('"v3"');
    expect(envio.request.body.configuracao).toEqual(arquivo);
    expect(envio.request.body).toMatchObject({
      motivo: 'Correção da habilitação',
      documentoEditalId: 'documento',
    });
    expect(envio.request.body).not.toHaveProperty('anexos');
  });

  it('esconde os campos de edição da configuração e os mostra de novo ao descartar', async () => {
    const seccoesVisiveis = () => SECOES_DE_EDICAO.filter((nome) => tela().querySelector(nome));
    expect(seccoesVisiveis()).toEqual(SECOES_DE_EDICAO);

    await carregar();
    expect(seccoesVisiveis()).toEqual([]);
    expect(tela().querySelector('sel-motivo-e-ato-da-retificacao')).not.toBeNull();
    expect(tela().querySelector('sel-arquivos-da-retificacao')).not.toBeNull();
    expect(tela().textContent).not.toContain('Nenhum documento exigido muda');
    expect(tela().textContent).not.toContain('Nenhuma data muda nesta retificação');
    expect(tela().textContent).toContain(
      'As fases e etapas que a versão publicada já tem continuam com as mesmas datas.',
    );
    expect(tela().textContent).toContain(
      'As datas das fases e etapas novas estão no resumo do arquivo',
    );

    botao('Descartar alterações')?.click();
    pagina.detectChanges();
    [...tela().querySelectorAll<HTMLElement>('[data-testid="confirm-dialog-confirm"]')]
      .at(-1)
      ?.click();
    await atualizar();
    expect(seccoesVisiveis()).toEqual(SECOES_DE_EDICAO);
    expect(publicacao.edicao.documento()).toEqual(publicado(3));
  });

  it('só fala em fases e etapas novas quando o arquivo as traz', async () => {
    await carregar({ ...publicado(3), versao: undefined });
    expect(tela().textContent).toContain('continuam com as mesmas datas.');
    expect(tela().textContent).not.toContain('As datas das fases e etapas novas');
  });

  it('pergunta antes de substituir a data alterada na tela', async () => {
    const inicio = publicacao.edicao.datas.formulario.controls['fase:inscricao'].controls.inicio;
    inicio.setValue({ texto: '2027-01-02T10:00', incompleta: false });
    await atualizar();
    const alterado = publicacao.edicao.documento();

    await carregar();
    expect(publicacao.edicao.arquivoCompleto()).toBe(false);
    tela()
      .querySelector<HTMLElement>(
        'sel-carregar-configuracao-preparada [data-testid="confirm-dialog-cancel"]',
      )
      ?.click();
    await atualizar();
    expect(publicacao.edicao.documento()).toBe(alterado);
  });

  it('retira as recusas do arquivo anterior e mantém o ato ao carregar o corrigido', async () => {
    await carregar();
    const recusa = { field: '/etapas/0/bancas/0', code: 'banca', message: 'Banca não aceita' };
    await responderAnaliseCom(422, problema(422, [recusa]));
    expect(tela().querySelector('#resumo-da-falha')?.textContent).toContain('Banca não aceita');

    const corrigido = { ...arquivo, etapas: [] };
    await carregar(corrigido);
    expect(tela().querySelector('#resumo-da-falha')).toBeNull();
    expect(publicacao.envio.estado().estado).toBe('parado');
    expect(publicacao.edicao.documento()).toEqual(corrigido);
    conferirAtoEEdital();
  });

  it('retira o arquivo quando a versão mudou e pede para carregar de novo', async () => {
    await carregar();
    await responderAnaliseCom(412, problema(412));
    expect(botao('Enviar retificação')?.disabled).toBe(true);

    botao('Carregar a versão atual')?.click();
    responderLeitura(http, PROCESSO_ID, publicado(4));
    await atualizar();

    expect(publicacao.edicao.arquivoCompleto()).toBe(false);
    expect(publicacao.edicao.base()?.versao).toBe(4);
    expect(publicacao.edicao.documento()).toEqual(publicado(4));
    expect(tela().textContent).toContain('A configuração do arquivo foi retirada desta tela');
    conferirAtoEEdital();
    http.expectNone(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);

    await carregar();
    expect(publicacao.edicao.documento()).toEqual(arquivo);
    expect(tela().textContent).not.toContain('A configuração do arquivo foi retirada desta tela');
  });

  it('continua pedindo a versão atual se o arquivo é carregado antes de atualizá-la', async () => {
    await responderAnaliseCom(412, problema(412));
    await carregar();
    expect(botao('Carregar a versão atual')).toBeDefined();
    expect(botao('Enviar retificação')?.disabled).toBe(true);
  });

  it('mostra as mudanças como texto, sem ligação para campo que não está na tela', async () => {
    const fases = arquivo.cronograma?.fases?.map((fase) =>
      fase.chave === 'inscricao' ? { ...fase, inicio: '2027-01-02T03:00:00Z' } : fase,
    );
    await carregar({ ...arquivo, cronograma: { fases } });
    botao('Enviar retificação')?.click();
    pagina.detectChanges();
    http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes/analise`).flush({
      partesAlteradas: [{ nome: 'Formulário de inscrição', ponteiro: '/formularios' }],
      errors: [],
    });
    await atualizar();

    const listas = [
      'sel-resumo-das-datas-alteradas',
      'sel-resumo-das-bancas-alteradas',
      'sel-confirmacao-da-retificacao sel-resumo-das-bancas-alteradas',
    ].map((seletor) => tela().querySelector(seletor));
    for (const lista of listas) {
      expect(lista?.querySelector('li')).not.toBeNull();
      expect(lista?.querySelector('button, a')).toBeNull();
    }
    const partes = [...tela().querySelectorAll('sel-confirmacao-da-retificacao li')];
    const [comData, ...outras] = partes.slice(0, 6).map((parte) => parte.textContent?.trim());
    expect(comData).toMatch(/^Fases\s+— Fase .*início: 01\/01\/2027.*→ 02\/01\/2027/);
    expect(outras).toEqual([
      'Etapas',
      'Documentos exigidos',
      'Bancas',
      'Distribuição de vagas',
      'Preenchimento das vagas',
    ]);
    expect(tela().textContent).not.toContain('Formulário de inscrição');
    expect(partes.some((parte) => parte.querySelector('button, a'))).toBe(false);
  });
});

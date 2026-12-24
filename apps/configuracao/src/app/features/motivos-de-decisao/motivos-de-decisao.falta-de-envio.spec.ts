import { SentidoDoMotivoCodigo, TipoMotivoDeDecisaoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ESCRITA,
  FUNDAMENTOS,
  FUNDAMENTOS_DA_API,
  LISTA,
  Pagina,
  SUBCLASSIFICACOES,
  SUBCLASSIFICACOES_DA_API,
  isencao,
  montarPagina,
  problema,
} from './motivos-de-decisao.testing';

const CAIXA = 'input[type="checkbox"]#cfg-motivo-subclassificacao';
const AVISO = '[data-testid="motivo-subclassificacao-aviso"]';

const faltaDeEnvio = {
  ...isencao,
  id: '01960000-0000-7000-0000-0000000000b1',
  tipo: { codigo: TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL, rotulo: 'Análise documental' },
  codigo: 'DOCUMENTOS_NAO_ENVIADOS',
  subclassificacao: 'SEM_ENVIO',
};

describe('motivo da falta de envio dos documentos', () => {
  let p: Pagina;

  afterEach(() => p.http.verify());

  async function abrirCadastroDaAnalise(): Promise<void> {
    p = await montarPagina([]);
    p.elemento<HTMLButtonElement>('#cfg-motivos-de-decisao-novo').click();
    p.edicao.controleDoTipo.setValue(TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL);
    await p.propagar();
  }

  async function escolherSentido(sentido: SentidoDoMotivoCodigo): Promise<void> {
    p.edicao.form.controls.sentido.setValue(sentido);
    await p.propagar();
  }

  async function marcar(): Promise<void> {
    p.elemento<HTMLInputElement>(CAIXA).click();
    await p.propagar();
  }

  function enviar(): unknown {
    p.edicao.form.patchValue({ codigo: 'MOTIVO_NOVO', descricao: 'Descrição do motivo.' });
    p.edicao.salvar();
    return p.http.expectOne(ESCRITA).request.body;
  }

  it('a opção só aparece no motivo desfavorável, com o nome da API e o aviso', async () => {
    await abrirCadastroDaAnalise();
    expect(p.existe(CAIXA)).toBe(false);

    await escolherSentido(SentidoDoMotivoCodigo.DESFAVORAVEL);

    const formulario = p.texto('cfg-motivo-de-decisao-formulario');
    expect(formulario).toContain('Falta de envio dos documentos');
    expect(formulario).toContain('não pode ser alterada depois da criação');
    expect(p.texto(AVISO)).toContain('Apareceu');
    p.http.expectNone(ESCRITA);
  });

  it('marcada, vai no pedido; desmarcada, a subclassificação vai nula', async () => {
    await abrirCadastroDaAnalise();
    await escolherSentido(SentidoDoMotivoCodigo.DESFAVORAVEL);
    await marcar();

    expect(enviar()).toMatchObject({ subclassificacao: 'SEM_ENVIO' });
  });

  it('não é obrigatória', async () => {
    await abrirCadastroDaAnalise();
    await escolherSentido(SentidoDoMotivoCodigo.DESFAVORAVEL);

    expect(enviar()).toMatchObject({ subclassificacao: null });
  });

  it('trocar para favorável limpa a marcação, avisa o leitor de tela e não a envia', async () => {
    await abrirCadastroDaAnalise();
    await escolherSentido(SentidoDoMotivoCodigo.DESFAVORAVEL);
    await marcar();

    await escolherSentido(SentidoDoMotivoCodigo.FAVORAVEL);

    expect(p.existe(CAIXA)).toBe(false);
    expect(p.texto(AVISO)).toContain('a marcação foi desfeita');
    expect(enviar()).toMatchObject({ subclassificacao: null });
  });

  it('voltar ao desfavorável traz a opção desmarcada', async () => {
    await abrirCadastroDaAnalise();
    await escolherSentido(SentidoDoMotivoCodigo.DESFAVORAVEL);
    await marcar();
    await escolherSentido(SentidoDoMotivoCodigo.FAVORAVEL);
    await escolherSentido(SentidoDoMotivoCodigo.DESFAVORAVEL);

    expect(p.elemento<HTMLInputElement>(CAIXA).checked).toBe(false);
  });

  it('trocar o tipo limpa a marcação', async () => {
    await abrirCadastroDaAnalise();
    await escolherSentido(SentidoDoMotivoCodigo.DESFAVORAVEL);
    await marcar();

    p.edicao.controleDoTipo.setValue(TipoMotivoDeDecisaoCodigo.CLASSIFICACAO);
    await p.propagar();

    expect(p.existe(CAIXA)).toBe(false);
    expect(enviar()).toMatchObject({ subclassificacao: null });
  });

  async function recusar(): Promise<void> {
    p.edicao.form.patchValue({ codigo: 'MOTIVO_NOVO', descricao: 'Descrição do motivo.' });
    p.edicao.salvar();
    p.http.expectOne(ESCRITA).flush(
      ...problema(422, {
        code: 'uniplus.validacao',
        errors: [
          {
            field: 'Subclassificacao',
            code: 'uniplus.selecao.motivo_de_decisao.subclassificacao_nao_admitida',
            message: 'Subclassificação não admitida.',
          },
        ],
      }),
    );
    await p.propagar();
  }

  it('a recusa da API aparece junto da opção, ligada a ela para o leitor de tela', async () => {
    await abrirCadastroDaAnalise();
    await escolherSentido(SentidoDoMotivoCodigo.DESFAVORAVEL);
    await marcar();

    await recusar();

    const caixa = p.elemento<HTMLInputElement>(CAIXA);
    expect(caixa.getAttribute('aria-invalid')).toBe('true');
    expect(caixa.getAttribute('aria-describedby')).toBe('cfg-motivo-subclassificacao-erro');
    expect(p.texto('#cfg-motivo-subclassificacao-erro')).toContain('não admitida');
  });

  it('recusa de campo que não está na tela vai para o aviso geral', async () => {
    await abrirCadastroDaAnalise();
    await escolherSentido(SentidoDoMotivoCodigo.FAVORAVEL);

    await recusar();

    expect(p.texto('cfg-motivo-de-decisao-formulario')).toContain('Subclassificação não admitida');
  });

  async function abrirComALeituraPendente(): Promise<void> {
    p = await montarPagina([], { semSubclassificacoes: true });
    p.http.expectOne(FUNDAMENTOS).flush(FUNDAMENTOS_DA_API);
    p.elemento<HTMLButtonElement>('#cfg-motivos-de-decisao-novo').click();
    p.edicao.controleDoTipo.setValue(TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL);
    await p.propagar();
    await escolherSentido(SentidoDoMotivoCodigo.DESFAVORAVEL);
    p.edicao.form.patchValue({ codigo: 'MOTIVO_NOVO', descricao: 'Descrição do motivo.' });
  }

  function botaoDeCriar(): HTMLButtonElement {
    return p.elemento<HTMLButtonElement>('button[form="cfg-motivo-de-decisao-form"]');
  }

  it('não salva enquanto a opção está sendo lida, e salva depois que ela chega', async () => {
    await abrirComALeituraPendente();
    botaoDeCriar().click();
    await p.propagar();

    expect(botaoDeCriar().getAttribute('aria-disabled')).toBe('true');
    expect(p.texto('#cfg-motivo-subclassificacao-espera')).toContain('só pode ser salvo');
    p.http.expectNone(ESCRITA);

    p.http.expectOne(SUBCLASSIFICACOES).flush(SUBCLASSIFICACOES_DA_API);
    await p.propagar();
    botaoDeCriar().click();
    p.http.expectOne(ESCRITA);
  });

  it('com falha na leitura da opção, não salva e oferece nova tentativa', async () => {
    await abrirComALeituraPendente();
    p.http
      .expectOne(SUBCLASSIFICACOES)
      .flush(...problema(503, { code: 'uniplus.internal.unexpected' }));
    await p.propagar();
    botaoDeCriar().click();
    await p.propagar();

    p.http.expectNone(ESCRITA);
    p.elemento<HTMLButtonElement>('fieldset ui-nova-tentativa-do-campo button').click();
    await p.propagar();
    p.http.expectOne(SUBCLASSIFICACOES).flush(SUBCLASSIFICACOES_DA_API);
    await p.propagar();
    expect(botaoDeCriar().getAttribute('aria-disabled')).toBeNull();
  });

  it('o reenvio sem resposta repete a marcação e a chave de idempotência', async () => {
    await abrirCadastroDaAnalise();
    await escolherSentido(SentidoDoMotivoCodigo.DESFAVORAVEL);
    await marcar();
    p.edicao.form.patchValue({ codigo: 'MOTIVO_NOVO', descricao: 'Descrição do motivo.' });
    p.edicao.salvar();
    const primeira = p.http.expectOne(ESCRITA);
    primeira.flush(...problema(503, { code: 'uniplus.internal.unexpected' }));
    await p.propagar();

    p.edicao.salvar();
    const segunda = p.http.expectOne(ESCRITA);

    expect(segunda.request.body).toEqual(primeira.request.body);
    expect(segunda.request.body).toMatchObject({ subclassificacao: 'SEM_ENVIO' });
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(
      primeira.request.headers.get('Idempotency-Key'),
    );
  });

  async function responderPagina(link: string, filtrada: string | null): Promise<void> {
    const pedido = p.http.expectOne((r) => r.url === LISTA);
    expect(pedido.request.params.get('subclassificacao')).toBe(filtrada);
    pedido.flush([faltaDeEnvio], { headers: link ? { Link: link } : {} });
    await p.propagar();
  }

  it('as páginas seguinte e anterior mantêm o filtro', async () => {
    const endereco = '</api/selecao/motivos-de-decisao?cursor=abc&direction';
    p = await montarPagina([faltaDeEnvio]);
    p.store.escolherSubclassificacao('SEM_ENVIO');
    await p.propagar();
    await responderPagina(`${endereco}=next>; rel="next"`, 'SEM_ENVIO');

    p.store.proximaPagina();
    await p.propagar();
    await responderPagina(`${endereco}=prev>; rel="prev"`, 'SEM_ENVIO');

    p.store.paginaAnterior();
    await p.propagar();
    await responderPagina('', 'SEM_ENVIO');
  });

  it('na edição, mostra a marcação sem permitir mudar', async () => {
    p = await montarPagina([faltaDeEnvio]);
    p.pelaEtiqueta('Editar motivo DOCUMENTOS_NAO_ENVIADOS').click();
    await p.propagar();

    const caixa = p.elemento<HTMLInputElement>(CAIXA);
    expect(caixa.checked).toBe(true);
    expect(caixa.disabled).toBe(true);
  });

  it('a lista mostra o nome do vocabulário, não o código', async () => {
    p = await montarPagina([faltaDeEnvio]);

    expect(p.texto('tbody')).toContain('Falta de envio dos documentos');
    expect(p.texto('tbody')).not.toContain('SEM_ENVIO');
  });

  it('o filtro pede à API só os motivos de falta de envio e trocar o tipo o limpa', async () => {
    p = await montarPagina([faltaDeEnvio]);
    const filtro = p.elemento<HTMLSelectElement>('#cfg-motivos-subclassificacao');
    filtro.value = 'SEM_ENVIO';
    filtro.dispatchEvent(new Event('change'));
    await p.propagar();
    await p.lerLista([faltaDeEnvio], (params) =>
      expect(params['subclassificacao']).toBe('SEM_ENVIO'),
    );

    p.store.escolherTipo(TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA);
    await p.propagar();
    await p.lerLista([isencao], (params) => expect(params['subclassificacao']).toBeUndefined());

    expect(p.existe('#cfg-motivos-subclassificacao')).toBe(false);
  });
});

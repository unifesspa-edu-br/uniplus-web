import {
  FundamentoIsencao,
  SentidoDoMotivoCodigo,
  TipoMotivoDeDecisaoCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ESCRITA,
  FUNDAMENTOS,
  FUNDAMENTOS_DA_API,
  LISTA,
  Pagina,
  isencao,
  desativado,
  montarPagina,
  problema,
} from './motivos-de-decisao.testing';

const homologacao = {
  ...isencao,
  id: 'motivo-homologacao',
  codigo: 'SEM_RESULTADO_INEP',
  tipo: {
    codigo: TipoMotivoDeDecisaoCodigo.HOMOLOGACAO_DAS_INSCRICOES,
    rotulo: 'Homologação das inscrições',
  },
};

describe('Motivos de decisão de todos os tipos', () => {
  let pagina: Pagina;
  afterEach(() => pagina.http.verify());

  it('abre sem filtro e identifica o tipo de cada motivo', async () => {
    pagina = await montarPagina([isencao, homologacao]);
    const seletor = pagina.elemento<HTMLSelectElement>('#cfg-motivos-tipo');
    expect(seletor.selectedOptions[0].textContent?.trim()).toBe('Todos os tipos');
    expect(pagina.texto('tbody')).toContain('Isenção da taxa');
    expect(pagina.texto('tbody')).toContain('Homologação das inscrições');
    expect(pagina.texto('tbody')).toContain('SEM_RESULTADO_INEP');
    expect(pagina.texto('[role="status"] + [role="status"]')).toContain('2 motivos nesta página');
  });

  it('anuncia a quantidade de motivos que a busca deixa visíveis', async () => {
    pagina = await montarPagina([isencao, homologacao]);
    pagina.store.termoBusca.set('SEM_RESULTADO_INEP');
    await pagina.propagar();
    expect(pagina.texto('tbody')).toContain('SEM_RESULTADO_INEP');
    expect(pagina.texto('tbody')).not.toContain('RENDA_ACIMA_DO_LIMITE');
    expect(pagina.texto('[role="status"] + [role="status"]')).toContain('1 motivo nesta página');
  });

  it('troca o filtro, preserva o foco e anuncia a lista atualizada', async () => {
    pagina = await montarPagina([homologacao]);
    expect(pagina.texto('tbody')).toContain('SEM_RESULTADO_INEP');
    const seletor = pagina.elemento<HTMLSelectElement>('#cfg-motivos-tipo');
    document.body.appendChild(pagina.raiz());
    seletor.focus();
    await avancarParaSegundaPagina();
    seletor.value = TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA;
    seletor.dispatchEvent(new Event('change'));
    await pagina.propagar();
    await pagina.lerLista([], (parametros) => {
      expect(parametros['tipo']).toBe(TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA);
      expect(parametros['cursor']).toBeNull();
    });
    expect(document.activeElement).toBe(seletor);
    expect(pagina.texto('[role="status"] + [role="status"]')).toContain(
      'Isenção da taxa atualizada',
    );
    expect(pagina.texto('ui-empty-state')).toContain(
      'Nenhum motivo cadastrado para Isenção da taxa',
    );
    expect(pagina.texto('[role="status"] + [role="status"]')).toContain('0 motivos nesta página');
  });

  it('ao escolher Isenção da taxa mostra somente os motivos desse tipo na primeira página', async () => {
    pagina = await montarPagina([isencao, homologacao]);
    await avancarParaSegundaPagina();
    pagina.store.escolherTipo(TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA);
    await pagina.propagar();
    await pagina.lerLista([isencao], (parametros) => {
      expect(parametros['tipo']).toBe(TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA);
      expect(parametros['cursor']).toBeNull();
    });
    expect(pagina.texto('tbody')).toContain('RENDA_ACIMA_DO_LIMITE');
    expect(pagina.texto('tbody')).not.toContain('SEM_RESULTADO_INEP');
    expect(pagina.elemento<HTMLTableSectionElement>('tbody').querySelectorAll('tr')).toHaveLength(
      1,
    );
  });

  it('ao voltar para todos os tipos mostra todos a partir da primeira página', async () => {
    pagina = await montarPagina([isencao, homologacao]);
    pagina.store.escolherTipo(TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA);
    await pagina.propagar();
    await pagina.lerLista([isencao]);
    await avancarParaSegundaPagina();
    pagina.store.escolherTipo('');
    await pagina.propagar();
    await pagina.lerLista([isencao, homologacao], (parametros) => {
      expect(parametros['tipo']).toBeNull();
      expect(parametros['cursor']).toBeNull();
    });
    expect(pagina.texto('tbody')).toContain('RENDA_ACIMA_DO_LIMITE');
    expect(pagina.texto('tbody')).toContain('SEM_RESULTADO_INEP');
  });

  it('apresenta mensagem vazia para todos os tipos', async () => {
    pagina = await montarPagina([]);
    expect(pagina.texto('ui-empty-state')).toContain('Nenhum motivo cadastrado');
  });

  it('exige a escolha do tipo ao cadastrar com todos os tipos selecionados', async () => {
    pagina = await montarPagina([]);
    pagina.elemento<HTMLButtonElement>('#cfg-motivos-de-decisao-novo').click();
    await pagina.propagar();
    const tipo = pagina.elemento<HTMLSelectElement>('#cfg-motivo-tipo');
    expect(tipo.value).toBe('');
    pagina.edicao.form.patchValue({
      codigo: 'NOTA_INSUFICIENTE',
      sentido: SentidoDoMotivoCodigo.DESFAVORAVEL,
      descricao: 'Nota insuficiente.',
    });
    expect(pagina.edicao.form.valid).toBe(true);
    pagina
      .elemento<HTMLFormElement>('#cfg-motivo-de-decisao-form')
      .dispatchEvent(new Event('submit'));
    await pagina.propagar();
    expect(pagina.texto('#cfg-motivo-tipo-erro')).toContain('Selecione o tipo de decisão');
    expect(tipo.getAttribute('aria-describedby')).toBe('cfg-motivo-tipo-erro');
    pagina.http.expectNone((requisicao) => requisicao.url === ESCRITA);
  });

  it('cadastra o motivo após escolher um tipo', async () => {
    pagina = await montarPagina([]);
    pagina.edicao.abrirCadastro();
    pagina.edicao.controleDoTipo.setValue(TipoMotivoDeDecisaoCodigo.CLASSIFICACAO);
    pagina.edicao.form.patchValue({
      codigo: 'NOTA_INSUFICIENTE',
      sentido: SentidoDoMotivoCodigo.DESFAVORAVEL,
      descricao: 'Nota insuficiente.',
    });
    pagina.edicao.salvar();
    const pedido = pagina.http.expectOne(ESCRITA);
    expect(pedido.request.body).toMatchObject({
      tipo: TipoMotivoDeDecisaoCodigo.CLASSIFICACAO,
      codigo: 'NOTA_INSUFICIENTE',
      descricao: 'Nota insuficiente.',
      sentido: SentidoDoMotivoCodigo.DESFAVORAVEL,
    });
    pedido.flush('id', { status: 201, statusText: 'Created' });
    await pagina.propagar();
    await pagina.lerLista([]);
  });

  async function avancarParaSegundaPagina(): Promise<void> {
    pagina.store.recarregar();
    await pagina.propagar();
    pagina.http
      .expectOne((requisicao) => requisicao.url === LISTA)
      .flush([isencao], {
        headers: {
          Link: '</api/selecao/motivos-de-decisao?cursor=abc&direction=next>; rel="next"',
        },
      });
    await pagina.propagar();
    pagina.store.proximaPagina();
    await pagina.propagar();
    await pagina.lerLista([isencao], (parametros) => expect(parametros['cursor']).toBe('abc'));
  }

  it.each(['', TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA])(
    'inclui desativados na primeira página do recorte %s',
    async (tipo) => {
      pagina = await montarPagina([isencao]);
      if (tipo) {
        pagina.store.escolherTipo(tipo);
        await pagina.propagar();
        await pagina.lerLista([isencao]);
      }
      await avancarParaSegundaPagina();
      const opcao = pagina.elemento<HTMLInputElement>('[data-testid="motivos-desativados"]');
      opcao.click();
      await pagina.propagar();
      await pagina.lerLista([isencao, desativado], (parametros) => {
        expect(parametros['cursor']).toBeNull();
        expect(parametros['tipo']).toBe(tipo || null);
        expect(parametros['apenasAtivos']).toBe('false');
      });
      expect(pagina.texto('tbody')).toContain('DOCUMENTO_ILEGIVEL');
    },
  );

  async function criarMotivoDeClassificacaoComRespostaIncerta() {
    pagina = await montarPagina([]);
    pagina.edicao.abrirCadastro();
    pagina.edicao.controleDoTipo.setValue(TipoMotivoDeDecisaoCodigo.CLASSIFICACAO);
    pagina.edicao.form.patchValue({
      codigo: 'NOTA_INSUFICIENTE',
      sentido: SentidoDoMotivoCodigo.DESFAVORAVEL,
      descricao: 'Nota insuficiente.',
    });
    pagina.edicao.salvar();
    const primeira = pagina.http.expectOne(ESCRITA);
    primeira.flush(...problema(503, { code: 'uniplus.internal.unexpected' }));
    await pagina.propagar();
    pagina.edicao.fechar();
    await pagina.propagar();
    await pagina.lerLista([]);
    return primeira;
  }

  it('recupera a criação incerta ao escolher novamente o tipo no cadastro', async () => {
    const primeira = await criarMotivoDeClassificacaoComRespostaIncerta();
    pagina.edicao.abrirCadastro();
    pagina.edicao.controleDoTipo.setValue(TipoMotivoDeDecisaoCodigo.CLASSIFICACAO);
    expect(pagina.edicao.aguardandoReenvio()).toBe(true);
    pagina.edicao.salvar();
    const reenvio = pagina.http.expectOne(ESCRITA);
    expect(primeira.request.method).toBe('POST');
    expect(reenvio.request.method).toBe(primeira.request.method);
    expect(primeira.request.body.tipo).toBe(TipoMotivoDeDecisaoCodigo.CLASSIFICACAO);
    expect(reenvio.request.body).toEqual(primeira.request.body);
    expect(primeira.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(reenvio.request.headers.get('Idempotency-Key')).toBe(
      primeira.request.headers.get('Idempotency-Key'),
    );
    reenvio.flush('id', { status: 201, statusText: 'Created' });
    await pagina.propagar();
    await pagina.lerLista([]);
    expect(pagina.edicao.aberto()).toBe(false);
    expect(pagina.edicao.aguardandoReenvio()).toBe(false);
  });

  it('reenvia a criação incerta ao abrir cadastro com o tipo filtrado', async () => {
    const primeira = await criarMotivoDeClassificacaoComRespostaIncerta();
    pagina.store.escolherTipo(TipoMotivoDeDecisaoCodigo.CLASSIFICACAO);
    await pagina.propagar();
    await pagina.lerLista([]);
    pagina.edicao.abrirCadastro();
    expect(pagina.edicao.aguardandoReenvio()).toBe(true);
    pagina.edicao.salvar();
    const reenvio = pagina.http.expectOne(ESCRITA);
    expect(reenvio.request.headers.get('Idempotency-Key')).toBe(
      primeira.request.headers.get('Idempotency-Key'),
    );
    expect(reenvio.request.body).toEqual(primeira.request.body);
    reenvio.flush('id', { status: 201, statusText: 'Created' });
    await pagina.propagar();
    await pagina.lerLista([]);
  });

  it('descarta o fundamento de isenção quando o tipo do cadastro muda', async () => {
    pagina = await montarPagina([]);
    pagina.edicao.abrirCadastro();
    pagina.edicao.controleDoTipo.setValue(TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA);
    pagina.http.expectOne(FUNDAMENTOS).flush(FUNDAMENTOS_DA_API);
    pagina.edicao.form.controls.subclassificacao.setValue(
      FundamentoIsencao.CARENCIA_SOCIOECONOMICA,
    );
    pagina.edicao.controleDoTipo.setValue(TipoMotivoDeDecisaoCodigo.HOMOLOGACAO_DAS_INSCRICOES);
    expect(pagina.edicao.form.getRawValue().subclassificacao).toBe('');
  });
});

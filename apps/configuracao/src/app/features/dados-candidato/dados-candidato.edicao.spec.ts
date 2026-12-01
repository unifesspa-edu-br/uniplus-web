import { codigoComRotulo } from './dados-candidato.fixtures';
import { ComponenteDeExibicaoCodigo } from '@uniplus/shared-data/configuracao';
import { TestBed } from '@angular/core/testing';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';
import { afterEach, describe, expect, it, vi, beforeAll } from 'vitest';
import {
  Pagina,
  montarPagina,
  problema,
  recusaDeCampo,
  sucesso,
  urlDoDado,
  compilarPaginaUmaVez,
} from './dados-candidato.testing';
import { corRaca, emManutencao } from './dados-candidato.fixtures';
import type { DadoCandidatoDto } from '@uniplus/shared-data/configuracao';
import { campo, DESCRITIVO, ConducaoDoDescritivo } from './dados-candidato.edicao.testing';

const TITULO_DA_RECUSA = 'Título da recusa do descritivo';
const CAUSA_DO_NOME = { field: 'nome', code: 'nome_usado', message: 'Nome já usado.' };
const CAUSA_DESCONHECIDA = { field: 'outro', code: 'outro', message: 'Campo que a tela não tem.' };
const recusaComCausas = (errors: object[]) =>
  problema(422, {
    code: 'uniplus.validation_failed',
    title: TITULO_DA_RECUSA,
    traceId: 't',
    errors,
  });

describe('DadosCandidatoPage — edição do dado: nome, descrição e componente', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    p.http.verify();
  });
  const { salvarDescritivo, putDoDado } = new ConducaoDoDescritivo(() => p);

  it('a edição é integral e o componente vazio vai como nulo', async () => {
    const dado: DadoCandidatoDto = {
      ...corRaca,
      descritivo: {
        ...corRaca.descritivo,
        componenteExibicao: codigoComRotulo(ComponenteDeExibicaoCodigo.MOEDA, 'Valor em reais'),
      },
    };
    p = await montarPagina([dado]);
    await p.abrirEdicao(dado);
    const select = p.elemento<HTMLSelectElement>(campo('componenteExibicao'));
    expect([...select.options].map((o) => o.textContent?.trim())).toEqual([
      'Padrão (pelo tipo do dado)',
      'Valor em reais',
      'Rótulo SITUACAO',
    ]);
    expect(select.value).toBe('MOEDA');

    await salvarDescritivo();
    const mantido = putDoDado();
    expect(mantido.request.headers.has('Idempotency-Key')).toBe(true);
    expect(mantido.request.body).toEqual({
      nome: 'Cor ou raça',
      descricao: 'Cor ou raça autodeclarada.',
      componenteExibicao: ComponenteDeExibicaoCodigo.MOEDA,
    });
    mantido.flush(...sucesso());
    await p.recarregarODado(dado);
    expect(p.sucessos).toHaveBeenCalledTimes(1);

    p.digitar(`${DESCRITIVO} ${campo('componenteExibicao')}`, '');
    await salvarDescritivo();
    const limpo = putDoDado();
    expect(limpo.request.body).toMatchObject({ componenteExibicao: null });
    limpo.flush(...sucesso());
    await p.recarregarODado(dado);
  });

  it('o clique no botão de salvar habilitado não é barrado e envia o formulário', async () => {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    const botao = p.botaoPeloTexto('Salvar nome, descrição e componente') as HTMLButtonElement;

    const clique = new MouseEvent('click', { bubbles: true, cancelable: true });
    botao.dispatchEvent(clique);
    await p.propagar();

    expect(clique.defaultPrevented).toBe(false);
    p.submeter(DESCRITIVO);
    putDoDado().flush(...sucesso());
    await p.recarregarODado(corRaca);
  });

  it('a descrição em branco não salva, é anunciada como obrigatória e leva o foco ao campo', async () => {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    p.digitar(`${DESCRITIVO} ${campo('descricao')}`, '   ');

    await salvarDescritivo();

    p.http.expectNone((r) => r.method === 'PUT');
    const area = p.elemento(`${DESCRITIVO} ${campo('descricao')}`);
    expect(area.getAttribute('aria-required')).toBe('true');
    expect(area.getAttribute('aria-invalid')).toBe('true');
    expect(p.texto(`#${area.getAttribute('aria-describedby')}`)).not.toBe('');
    expect(document.activeElement).toBe(area);
  });

  it('o dado sem descrição abre com o campo vazio e obrigatório, sem quebrar a validação', async () => {
    const semDescricao: DadoCandidatoDto = {
      ...corRaca,
      descritivo: { ...corRaca.descritivo, descricao: '' },
    };
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca, semDescricao);

    const area = p.elemento<HTMLTextAreaElement>(`${DESCRITIVO} ${campo('descricao')}`);
    expect(area.value).toBe('');
    await salvarDescritivo();
    expect(area.getAttribute('aria-invalid')).toBe('true');
  });

  it('limita nome e descrição ao tamanho aceito pela API', async () => {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    p.digitar(`${DESCRITIVO} ${campo('nome')}`, 'a'.repeat(201));
    p.digitar(`${DESCRITIVO} ${campo('descricao')}`, 'a'.repeat(1001));

    await salvarDescritivo();

    p.http.expectNone((r) => r.method === 'PUT');
    expect(p.elemento(`${DESCRITIVO} ${campo('nome')}`).getAttribute('aria-invalid')).toBe('true');
    expect(p.elemento(`${DESCRITIVO} ${campo('descricao')}`).getAttribute('aria-invalid')).toBe(
      'true',
    );
  });

  it('a recusa de campo chega ao campo, com foco, e não vira toast', async () => {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    await salvarDescritivo();

    putDoDado().flush(...recusaDeCampo('nome', 'Nome já usado.'));
    await p.propagar();

    expect(p.texto('#cfg-dado-ed-nome-erro')).toBe('Nome já usado.');
    expect(p.elemento(`${DESCRITIVO} ${campo('nome')}`).getAttribute('aria-describedby')).toBe(
      'cfg-dado-ed-nome-erro',
    );
    expect(document.activeElement).toBe(p.elemento(`${DESCRITIVO} ${campo('nome')}`));
    expect(p.erros).not.toHaveBeenCalled();
  });

  it('a causa de campo conhecido fica no campo e a de campo desconhecido vai ao alerta', async () => {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    await salvarDescritivo();

    putDoDado().flush(...recusaComCausas([CAUSA_DO_NOME, CAUSA_DESCONHECIDA]));
    await p.propagar();

    expect(p.texto('#cfg-dado-ed-nome-erro')).toBe('Nome já usado.');
    expect(p.texto()).toContain('Campo que a tela não tem.');
  });

  it('só a causa de campo desconhecido: vai ao alerta, sem o título da recusa', async () => {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    await salvarDescritivo();

    putDoDado().flush(...recusaComCausas([CAUSA_DESCONHECIDA]));
    await p.propagar();

    expect(p.texto()).toContain('Campo que a tela não tem.');
    expect(p.texto()).not.toContain(TITULO_DA_RECUSA);
  });

  it('editar o nome tira a recusa geral anterior', async () => {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    await salvarDescritivo();
    putDoDado().flush(...recusaComCausas([CAUSA_DESCONHECIDA]));
    await p.propagar();
    expect(p.texto()).toContain('Não foi possível salvar');

    p.digitar(`${DESCRITIVO} ${campo('nome')}`, 'Cor ou raça declarada');
    await p.propagar();

    expect(p.texto()).not.toContain('Não foi possível salvar');
  });

  it('a falha do servidor (5xx) avisa por toast e mantém a edição', async () => {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    await salvarDescritivo();

    putDoDado().flush(...problema(500, { code: 'uniplus.internal.unexpected' }));
    await p.propagar();

    expect(p.erros).toHaveBeenCalledTimes(1);
    expect(p.drawerDoDado().open).toBe(true);
  });

  it('envios repetidos com resposta 500 não duplicam a escrita e devolvem o foco', async () => {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    const nome = p.elemento<HTMLInputElement>(`${DESCRITIVO} ${campo('nome')}`);
    nome.focus();

    p.submeter(DESCRITIVO);
    p.submeter(DESCRITIVO);
    await p.propagar();
    const pedidos = p.http.match((r) => r.method === 'PUT' && r.url === urlDoDado(corRaca));
    expect(pedidos).toHaveLength(1);
    pedidos[0].flush(...problema(500, { code: 'uniplus.internal.unexpected' }));
    await p.propagar();

    expect(p.erros).toHaveBeenCalledTimes(1);
    expect(p.elemento(DESCRITIVO).contains(document.activeElement)).toBe(true);
  });

  it('o "Fechar" do rodapé fecha o drawer e devolve o foco ao Editar da linha', async () => {
    p = await montarPagina([corRaca]);
    await p.editar(corRaca).focus();
    await p.abrirEdicao(corRaca);

    await p.acionar(
      p.botaoPeloTexto('Fechar', p.elemento('.form-drawer__footer')) as HTMLButtonElement,
    );

    expect(p.drawerDoDado().open).toBe(false);
    expect(document.activeElement).toBe(p.editar(corRaca));
  });

  describe('a falha ao ler o dado', () => {
    const falharALeitura = async (): Promise<void> => {
      p = await montarPagina([corRaca]);
      await p.acionar(p.editar(corRaca));
      expect(p.texto()).toContain('Carregando o dado');
      p.http
        .expectOne(urlDoDado(corRaca))
        .flush(...problema(500, { code: 'uniplus.internal.unexpected' }));
      await p.propagar();
    };

    it('troca o formulário pelo alerta, avisa por toast e leva o foco ao alerta', async () => {
      await falharALeitura();

      expect(p.texto()).toContain('Não foi possível carregar o dado');
      expect(p.existe(DESCRITIVO)).toBe(false);
      expect(p.erros).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(p.elemento('#cfg-dado-erro-de-carga'));
    });

    const tentarNovamente = (): HTMLButtonElement =>
      p.botaoPeloTexto('Tentar novamente', p.drawerDoDado()) as HTMLButtonElement;

    it('"Tentar novamente" relê o dado e, dando certo, devolve o formulário com o foco no início da edição', async () => {
      await falharALeitura();

      await p.acionar(tentarNovamente());
      p.http.expectOne(urlDoDado(corRaca)).flush(emManutencao(structuredClone(corRaca)));
      p.atenderApoios();
      await p.propagar();

      expect(p.existe(DESCRITIVO)).toBe(true);
      expect(p.texto()).not.toContain('Não foi possível carregar o dado');
      expect(document.activeElement).toBe(p.elemento('#cfg-dado-edicao-inicio'));
    });

    it('o dado que não existe mais mostra a recusa, sem nova tentativa e sem toast', async () => {
      p = await montarPagina([corRaca]);
      await p.acionar(p.editar(corRaca));
      p.http
        .expectOne(urlDoDado(corRaca))
        .flush(...problema(404, { code: 'uniplus.configuracao.dado_candidato.nao_encontrado' }));
      await p.propagar();

      expect(p.texto()).toContain('Dado não encontrado');
      expect(p.botaoPeloTexto('Tentar novamente', p.drawerDoDado())).toBeUndefined();
      expect(p.botaoPeloTexto('Fechar', p.drawerDoDado())).toBeDefined();
      expect(p.erros).not.toHaveBeenCalled();
    });

    it('a nova falha de leitura com o foco no "Tentar novamente" mantém o foco no botão', async () => {
      await falharALeitura();
      const botao = tentarNovamente();
      botao.focus();

      botao.click();
      await p.propagar();
      p.http.expectOne(urlDoDado(corRaca)).error(new ProgressEvent('error'));
      await p.propagar();
      await p.propagar();

      expect(p.texto()).toContain('Não foi possível carregar o dado');
      expect(document.activeElement).toBe(tentarNovamente());
    });

    it('a nova tentativa que termina em dado inexistente não anuncia leitura concluída', async () => {
      await falharALeitura();
      const anunciar = vi.spyOn(TestBed.inject(AnuncioDaConclusao), 'anunciar');

      tentarNovamente().click();
      await p.propagar();
      p.http
        .expectOne(urlDoDado(corRaca))
        .flush(...problema(404, { code: 'uniplus.configuracao.dado_candidato.nao_encontrado' }));
      await p.propagar();
      await p.propagar();

      expect(p.texto()).toContain('Dado não encontrado');
      expect(anunciar).not.toHaveBeenCalled();
    });
  });

  describe('o dado de sistema', () => {
    const sistema: DadoCandidatoDto = {
      ...corRaca,
      semeadoPeloSistema: true,
      descritivo: {
        ...corRaca.descritivo,
        componenteExibicao: codigoComRotulo(ComponenteDeExibicaoCodigo.SITUACAO, 'Situação'),
      },
    };

    it('tem nome, descrição e componente editáveis, e o aviso cita os quatro itens', async () => {
      p = await montarPagina([sistema]);
      await p.abrirEdicao(sistema);

      expect(p.texto()).toContain(
        'Só o nome, a descrição, o componente de exibição e a proteção de dados podem ser alterados',
      );
      expect(p.elemento<HTMLSelectElement>(campo('componenteExibicao')).disabled).toBe(false);
      expect(p.elemento<HTMLTextAreaElement>(`${DESCRITIVO} ${campo('descricao')}`).readOnly).toBe(
        false,
      );
      expect(p.texto('.cfg-dado-definicao')).toContain('Situação');
    });

    it('mostra os valores só para leitura', async () => {
      p = await montarPagina([sistema]);
      await p.abrirEdicao(sistema);

      expect(p.texto()).toContain('PRETA');
      expect(p.texto()).not.toContain('Acrescentar valor');
      expect(p.existe('[id$="-acao"]')).toBe(false);
    });

    it('mostra o rótulo do padrão quando não há componente declarado', async () => {
      const padrao: DadoCandidatoDto = {
        ...sistema,
        descritivo: { ...sistema.descritivo, componenteExibicao: null },
      };
      p = await montarPagina([padrao]);
      await p.abrirEdicao(padrao);

      expect(p.texto('.cfg-dado-definicao')).toContain(
        'Componente de exibiçãoPadrão (pelo tipo do dado)',
      );
    });
  });
});

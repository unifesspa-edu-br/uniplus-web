import { esperarBotaoDoRodapeEmOperacao } from '@uniplus/shared-testing';
import { afterEach, describe, expect, it, beforeAll } from 'vitest';
import { atenderHistoricosDoDrawer } from '../../shared/protecao-do-catalogo/historicos-do-drawer.testing';
import {
  LISTA,
  PERMISSAO_DE_CONSULTAR,
  PERMISSAO_DE_MANTER,
  Pagina,
  montarPagina,
  problema,
  sucesso,
  urlDoDado,
  compilarPaginaUmaVez,
} from './dados-candidato.testing';
import { comAprovacao, corRaca, trabalha, emManutencao } from './dados-candidato.fixtures';

const inativo = { ...trabalha, ativo: false };
const ajuste = comAprovacao(trabalha, 'AJUSTE_RECOMENDADO', 'SENSIVEL');
const CONFIRMAR = 'dialog[open] [data-testid="confirm-dialog-confirm"]';
const CANCELAR = 'dialog[open] [data-testid="confirm-dialog-cancel"]';
const atosDe = (id: string) => `${LISTA}/${id}/protecao/atos`;

describe('DadosCandidatoPage — desativar e reativar', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    atenderHistoricosDoDrawer(p.http);
    p.http.verify();
  });

  const confirmar = async (): Promise<void> => {
    await p.acionar(p.elemento(CONFIRMAR));
  };
  const abrirDetalhe = async (dado = trabalha): Promise<void> => {
    await p.acionar(p.nomeDaLinha(dado));
    p.http.match((r) => r.url === atosDe(dado.id)).forEach((r) => r.flush([]));
    await p.propagar();
  };

  describe('o dado de sistema', () => {
    it('mostra o desativar desabilitado, com o porquê, e não oferece reativar', async () => {
      p = await montarPagina([{ ...trabalha, semeadoPeloSistema: true }]);

      const desativar = p.desativar();
      expect(desativar.matches(':disabled')).toBe(true);
      expect(p.texto(`#${desativar.getAttribute('aria-describedby')}`)).toContain(
        'Dado de sistema',
      );
      expect(p.existe('[aria-label^="Reativar"]')).toBe(false);
    });
  });

  describe('desativar', () => {
    it('pede confirmação, avisa o que acontece e não escreve antes do "Desativar"', async () => {
      p = await montarPagina([trabalha]);

      await p.acionar(p.desativar());

      expect(p.texto('dialog[open]')).toContain('Deseja desativar o dado TRABALHA?');
      expect(p.texto('dialog[open]')).toContain('O dado pode ser reativado depois.');
      p.http.expectNone((r) => r.method === 'DELETE');
    });

    it('cancelar fecha sem escrever e devolve o foco ao botão da linha', async () => {
      p = await montarPagina([trabalha]);
      await p.acionar(p.desativar());

      await p.acionar(p.elemento(CANCELAR));

      p.http.expectNone((r) => r.method === 'DELETE');
      expect(p.existe('dialog[open]')).toBe(false);
      expect(document.activeElement).toBe(p.desativar());
    });

    it('confirmado vai à API, avisa, recarrega a lista e leva o foco ao título dela', async () => {
      p = await montarPagina([trabalha]);
      await p.acionar(p.desativar());

      await confirmar();
      const pedido = p.http.expectOne(
        (r) => r.method === 'DELETE' && r.url === urlDoDado(trabalha),
      );
      expect(p.elemento(CONFIRMAR).getAttribute('aria-busy')).toBe('true');
      pedido.flush(...sucesso());
      await p.recarregarCom([corRaca]);

      expect(p.texto('tbody')).toContain('COR_RACA');
      expect(p.texto('tbody')).not.toContain('TRABALHA');
      expect(p.sucessos).toHaveBeenCalledWith('Dado desativado', 'TRABALHA');
      expect(p.statusDaPagina()).toContain('Dado desativado: TRABALHA.');
      expect(document.activeElement).toBe(p.titulo());
    });

    it('enquanto grava, o diálogo não fecha e o segundo clique não repete o envio', async () => {
      p = await montarPagina([trabalha]);
      await p.acionar(p.desativar());
      await confirmar();

      const clique = new MouseEvent('click', { bubbles: true, cancelable: true });
      p.elemento(CONFIRMAR).dispatchEvent(clique);
      await p.propagar();

      expect(clique.defaultPrevented).toBe(true);
      esperarBotaoDoRodapeEmOperacao(p.elemento(CANCELAR));
      const pedidos = p.http.match((r) => r.method === 'DELETE');
      expect(pedidos).toHaveLength(1);
      pedidos[0].flush(...sucesso());
      await p.recarregarCom([]);
    });

    it('a recusa de negócio mantém o diálogo com a mensagem da API e não vira toast', async () => {
      p = await montarPagina([trabalha]);
      await p.acionar(p.desativar());
      await confirmar();

      p.http
        .expectOne((r) => r.method === 'DELETE')
        .flush(
          ...problema(422, {
            code: 'uniplus.configuracao.dado_candidato.definicao_do_dado_de_sistema_travada',
            title: 'Dado de sistema não se desativa.',
          }),
        );
      await p.propagar();

      expect(p.texto('dialog[open] .field__error')).toBe('Dado de sistema não se desativa.');
      expect(p.erros).not.toHaveBeenCalled();
    });

    it('a falha do servidor (5xx) avisa por toast e mantém o diálogo', async () => {
      p = await montarPagina([trabalha]);
      await p.acionar(p.desativar());
      await confirmar();

      p.http
        .expectOne((r) => r.method === 'DELETE')
        .flush(...problema(500, { code: 'uniplus.internal.unexpected' }));
      await p.propagar();

      expect(p.erros).toHaveBeenCalledTimes(1);
      expect(p.existe('dialog[open]')).toBe(true);
    });

    it('o conflito de concorrência relê a lista e mantém a mensagem', async () => {
      p = await montarPagina([trabalha]);
      await p.acionar(p.desativar());
      await confirmar();

      p.http
        .expectOne((r) => r.method === 'DELETE')
        .flush(
          ...problema(409, {
            code: 'uniplus.concorrencia.conflito',
            title: 'O dado foi alterado ao mesmo tempo.',
          }),
        );
      await p.recarregarCom([trabalha]);

      expect(p.texto('dialog[open] .field__error')).toContain(
        'Outra pessoa alterou este dado enquanto você decidia',
      );
    });
  });

  describe('com a lista em releitura', () => {
    it('durante a releitura que segue a recusa, o confirmar fica indisponível e não apaga a recusa, o cancelar só destrava com a releitura', async () => {
      p = await montarPagina([trabalha]);
      await p.acionar(p.desativar());
      await confirmar();
      p.http
        .expectOne((r) => r.method === 'DELETE')
        .flush(
          ...problema(409, {
            code: 'uniplus.concorrencia.conflito',
            title: 'Não foi possível alterar a situação do dado.',
          }),
        );
      await p.propagar();
      const recusa = p.texto('dialog[open] .field__error');
      expect(recusa).toContain('Outra pessoa alterou este dado enquanto você decidia');
      expect(recusa).not.toContain('A lista foi atualizada');

      await confirmar();

      expect(p.texto('dialog[open] .field__error')).toBe(recusa);
      p.http.expectNone((r) => r.method === 'DELETE');
      expect(p.elemento(CONFIRMAR).getAttribute('aria-disabled')).toBe('true');
      esperarBotaoDoRodapeEmOperacao(p.elemento(CANCELAR));
      await p.recarregarCom([trabalha]);
      expect(p.texto('dialog[open] .field__error')).toBe(recusa);
      expect(p.elemento(CONFIRMAR).getAttribute('aria-disabled')).toBeNull();
      expect(p.elemento(CANCELAR).matches(':disabled')).toBe(false);
    });

    it('a releitura que falha também destrava o confirmar e o cancelar', async () => {
      p = await montarPagina([trabalha]);
      await p.acionar(p.desativar());
      await confirmar();
      p.http
        .expectOne((r) => r.method === 'DELETE')
        .flush(
          ...problema(409, {
            code: 'uniplus.concorrencia.conflito',
            title: 'Não foi possível alterar a situação do dado.',
          }),
        );
      await p.propagar();
      esperarBotaoDoRodapeEmOperacao(p.elemento(CANCELAR));

      p.pedidoDaLista().flush(...problema(500, { code: 'uniplus.internal.unexpected' }));
      p.atenderPendencias();
      await p.propagar();

      expect(p.elemento(CONFIRMAR).getAttribute('aria-disabled')).toBeNull();
      expect(p.elemento(CANCELAR).matches(':disabled')).toBe(false);
    });

    it('a recusa que deixa a linha fora do filtro "Ativos": ao cancelar, o foco vai ao título da lista', async () => {
      p = await montarPagina([trabalha, corRaca]);
      await p.acionar(p.desativar());
      await confirmar();
      p.http
        .expectOne((r) => r.method === 'DELETE')
        .flush(
          ...problema(409, {
            code: 'uniplus.concorrencia.conflito',
            title: 'Não foi possível alterar a situação do dado.',
          }),
        );
      await p.recarregarCom([corRaca]);

      await p.acionar(p.elemento(CANCELAR));
      await p.propagar();

      expect(p.existe('dialog[open]')).toBe(false);
      expect(document.activeElement).toBe(p.titulo());
    });
  });

  describe('o aceite com a lista em releitura', () => {
    it('o confirmar durante a releitura que segue a recusa não apaga a recusa nem envia de novo', async () => {
      p = await montarPagina([ajuste]);
      await abrirDetalhe();
      await p.acionar(p.botaoPeloTexto('Aceitar recomendação', p.detalhe()) as HTMLButtonElement);
      await confirmar();
      p.http.expectOne(`${urlDoDado(trabalha)}/aceite-da-recomendacao`).flush(
        ...problema(409, {
          code: 'uniplus.configuracao.protecao_do_catalogo.conflito_de_concorrencia',
          title: 'Não foi possível alterar a situação do dado.',
        }),
      );
      await p.propagar();
      const recusa = p.texto('dialog[open] .field__error');
      expect(recusa).toContain('Outra pessoa alterou este dado enquanto você decidia');

      await confirmar();

      expect(p.texto('dialog[open] .field__error')).toBe(recusa);
      p.http.expectNone((r) => r.method === 'POST' && r.url.endsWith('/aceite-da-recomendacao'));
      expect(p.elemento(CONFIRMAR).getAttribute('aria-disabled')).toBe('true');
      esperarBotaoDoRodapeEmOperacao(p.elemento(CANCELAR));
      await p.recarregarCom([ajuste]);
      expect(p.elemento(CONFIRMAR).getAttribute('aria-disabled')).toBeNull();
    });
  });

  describe('reativar', () => {
    it('leva a chave de idempotência, avisa e recarrega a lista', async () => {
      p = await montarPagina([inativo]);
      await p.acionar(p.reativar(inativo));
      expect(p.texto('dialog[open]')).toContain('Deseja reativar o dado TRABALHA?');

      await confirmar();
      const ativacao = p.http.expectOne(`${urlDoDado(inativo)}/ativacao`);
      expect(ativacao.request.method).toBe('POST');
      expect(ativacao.request.headers.get('Idempotency-Key')).toBeTruthy();
      ativacao.flush(...sucesso());
      await p.recarregarCom([trabalha]);

      expect(p.existe('[aria-label="Desativar o dado TRABALHA"]')).toBe(true);
      expect(p.existe('[aria-label="Reativar o dado TRABALHA"]')).toBe(false);
      expect(p.sucessos).toHaveBeenCalledWith('Dado reativado', 'TRABALHA');
    });

    it('a recusa reabre a confirmação com a mensagem da API, sem repetir a pergunta', async () => {
      p = await montarPagina([inativo]);
      await p.acionar(p.reativar(inativo));
      await confirmar();

      p.http.expectOne(`${urlDoDado(inativo)}/ativacao`).flush(
        ...problema(422, {
          code: 'uniplus.configuracao.dado_candidato.ja_ativo',
          title: 'O dado já está ativo.',
        }),
      );
      await p.propagar();

      expect(p.texto('dialog[open] .field__error')).toBe('O dado já está ativo.');
      expect(p.existe('dialog[open]')).toBe(true);
    });

    it('a chave é trocada depois de uma recusa que não é de concorrência nem de processamento', async () => {
      p = await montarPagina([inativo]);
      await p.acionar(p.reativar(inativo));
      await confirmar();
      const primeira = p.http.expectOne(`${urlDoDado(inativo)}/ativacao`);
      const chave = primeira.request.headers.get('Idempotency-Key');
      primeira.flush(
        ...problema(422, {
          code: 'uniplus.configuracao.dado_candidato.ja_ativo',
          title: 'Não foi possível alterar a situação do dado.',
        }),
      );
      await p.propagar();

      await confirmar();
      const segunda = p.http.expectOne(`${urlDoDado(inativo)}/ativacao`);
      expect(segunda.request.headers.get('Idempotency-Key')).not.toBe(chave);
      segunda.flush(...sucesso());
      await p.recarregarCom([trabalha]);
    });

    it('depois de reativar um dado, salvar outro com a lista atrasada não mostra "Reativando" na linha do primeiro', async () => {
      p = await montarPagina([inativo, corRaca]);
      await p.acionar(p.reativar(inativo));
      await confirmar();
      p.http.expectOne(`${urlDoDado(inativo)}/ativacao`).flush(...sucesso());
      await p.propagar();
      expect(p.texto('tbody')).toContain('Reativando');
      await p.recarregarCom([trabalha, corRaca]);
      expect(p.texto('tbody')).not.toContain('Reativando');

      p.edicao.recarregar();
      await p.propagar();
      expect(p.texto('tbody')).not.toContain('Reativando');
      await p.recarregarCom([trabalha, corRaca]);

      await p.abrirEdicao(corRaca);
      p.submeter('#cfg-dado-descritivo');
      await p.propagar();
      p.http
        .expectOne((r) => r.method === 'PUT' && r.url === urlDoDado(corRaca))
        .flush(...sucesso());
      await p.propagar();
      p.http.expectOne(urlDoDado(corRaca)).flush(emManutencao(structuredClone(corRaca)));
      p.atenderPendencias();
      await p.propagar();

      expect(p.edicao.gravando()).toBe(true);
      expect(p.texto('tbody')).not.toContain('Reativando');
      p.pedidoDaLista().flush([trabalha, corRaca].map(emManutencao));
      p.atenderPendencias();
      await p.propagar();
    });

    it('cada linha oferece só a ação da sua situação: o ativo desativa, o inativo reativa', async () => {
      const outro = { ...corRaca, ativo: false };
      p = await montarPagina([trabalha, outro]);

      expect(p.existe('[aria-label="Desativar o dado TRABALHA"]')).toBe(true);
      expect(p.existe('[aria-label="Reativar o dado TRABALHA"]')).toBe(false);
      expect(p.existe('[aria-label="Reativar o dado COR_RACA"]')).toBe(true);
      expect(p.existe('[aria-label="Desativar o dado COR_RACA"]')).toBe(false);
    });
  });

  describe('permissões', () => {
    it('sem manter não oferece desativar, reativar nem aceitar', async () => {
      p = await montarPagina([trabalha, ajuste], { concedidas: [PERMISSAO_DE_CONSULTAR] });

      expect(p.existe('[aria-label^="Desativar"]')).toBe(false);
      expect(p.existe('[aria-label^="Reativar"]')).toBe(false);
    });
  });

  it('a permissão de manter está concedida por padrão nesta suíte', async () => {
    p = await montarPagina([trabalha]);

    expect(p.permissoes()).toContain(PERMISSAO_DE_MANTER);
  });
});

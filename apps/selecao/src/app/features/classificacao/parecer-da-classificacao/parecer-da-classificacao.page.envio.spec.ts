import { describe, expect, it } from 'vitest';
import {
  atualizar,
  botao,
  carregar,
  chaveDe,
  clicar,
  configurarTela,
  confirmar,
  dialogo,
  escolherMotivo,
  inscricaoDesfavoravel,
  inscricaoFavoravel,
  pedidoDaLista,
  pedidoDeParecer,
  pessoaDaSessao,
  preencherComplemento,
  recusar,
  responderSituacao,
  situacaoDe,
  texto,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

const RECIBO = { quantidadeDePareceres: 1, decididoEm: '2026-12-23T12:00:00Z' };

async function abrirDesfavoravel(): Promise<TelaDeTeste> {
  configurarTela();
  const tela = await carregar([inscricaoDesfavoravel('001')]);
  await clicar(tela, 'Dar parecer');
  await escolherMotivo(tela, 'desfavoravel');
  return tela;
}

const TEXTO_INVALIDO = 'uniplus.selecao.parecer_da_inscricao.texto_invalido';
const MOTIVO_NAO_ACEITO = 'uniplus.selecao.parecer_da_inscricao.motivo_nao_aceito';
const INSCRICAO_NAO_DISPONIVEL = 'uniplus.selecao.parecer_da_inscricao.inscricao_nao_disponivel';
const ITENS_NAO_ADMITIDOS = 'uniplus.selecao.parecer_da_banca.itens_do_edital_nao_admitidos';

async function trocarOItem(tela: TelaDeTeste): Promise<void> {
  await clicar(tela, 'Retirar 3.8');
  await preencherComplemento(tela, '4.1', 'Não compareceu.');
}

async function trocarOTexto(tela: TelaDeTeste): Promise<void> {
  const area = dialogo(tela).querySelector('textarea') as HTMLTextAreaElement;
  area.value = 'Ausente.';
  area.dispatchEvent(new Event('input'));
  await atualizar(tela);
}

function camposBloqueados(tela: TelaDeTeste): boolean | undefined {
  return dialogo(tela).querySelector('fieldset')?.disabled;
}

describe('parecer da classificação: envio', () => {
  it.each([
    ['uniplus.selecao.parecer_da_banca.item_do_edital_repetido', 'aparece mais de uma vez'],
    ['uniplus.selecao.parecer_da_banca.itens_do_edital_nao_admitidos', 'não aceita itens'],
  ])('mostra junto dos itens a recusa %s', async (code, orientacao) => {
    const tela = await abrirDesfavoravel();
    await confirmar(tela);
    recusar(pedidoDeParecer(tela), 422, code, [{ code, message: 'Recusado pela API' }]);
    await atualizar(tela);
    const erros = Array.from(dialogo(tela).querySelectorAll('.field__error'), (e) => e.textContent);
    expect(erros.join(' ')).toContain(orientacao);
  });
  it('mostra o sentido do cálculo e envia o favorável só com o motivo dele', async () => {
    configurarTela();
    const tela = await carregar([inscricaoFavoravel('001')]);
    await clicar(tela, 'Dar parecer');

    expect(dialogo(tela).textContent).toContain('Favorável');
    const opcoes = dialogo(tela).querySelector('select')?.textContent;
    expect(opcoes).toContain('Cálculo confere');
    expect(opcoes).not.toContain('Eliminação confere');
    expect(dialogo(tela).querySelector('textarea')).toBeNull();
    expect(dialogo(tela).querySelector('ui-campo-de-etiquetas')).toBeNull();

    await escolherMotivo(tela, 'favoravel');
    await confirmar(tela);

    const pedido = pedidoDeParecer(tela);
    expect(pedido.request.body).toEqual({
      calculoId: 'calculo-1',
      motivoId: 'favoravel',
      inscricaoIds: ['001'],
    });
    expect(chaveDe(pedido.request)).toBeTruthy();
    pedido.flush(RECIBO);
  });

  it('envia o desfavorável em conjunto com os itens do edital e o texto', async () => {
    configurarTela();
    const tela = await carregar([inscricaoDesfavoravel('001'), inscricaoDesfavoravel('002')]);
    await clicar(tela, 'Parecer desfavorável nesta página (2)');
    expect(dialogo(tela).textContent).toContain('Nota zero em uma área');
    await escolherMotivo(tela, 'desfavoravel');
    await preencherComplemento(tela, '3.8', '  Não compareceu.  ');

    await confirmar(tela);

    const pedido = pedidoDeParecer(tela);
    expect(pedido.request.body).toEqual({
      calculoId: 'calculo-1',
      motivoId: 'desfavoravel',
      inscricaoIds: ['001', '002'],
      itensDescumpridos: ['3.8'],
      textoComplementar: 'Não compareceu.',
    });
    pedido.flush(RECIBO);
  });

  it('não envia texto acima de 500 caracteres e diz o que corrigir', async () => {
    const tela = await abrirDesfavoravel();
    await preencherComplemento(tela, '3.8', 'a'.repeat(501));

    const acao = dialogo(tela).querySelector('button.btn--primary') as HTMLButtonElement;
    expect(acao.getAttribute('aria-disabled')).toBe('true');
    expect(acao.getAttribute('aria-describedby')).toBe('campos-do-parecer-invalidos');
    await confirmar(tela);

    tela.http.expectNone((req) => req.method === 'POST');
  });

  it('repete o mesmo pedido, com a mesma chave, depois de uma resposta incerta', async () => {
    const tela = await abrirDesfavoravel();
    await preencherComplemento(tela, '3.8', 'Não compareceu.');
    await confirmar(tela);
    const primeiro = pedidoDeParecer(tela);
    primeiro.flush({}, { status: 500, statusText: 'Erro' });
    await atualizar(tela);

    expect(dialogo(tela).textContent).toContain('Este é o envio anterior');
    await confirmar(tela);

    const repetido = pedidoDeParecer(tela);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(chaveDe(repetido.request)).toBe(chaveDe(primeiro.request));
    repetido.flush(RECIBO);
  });

  it('na recusa por cálculo que não chegou ao fim, manda fechar e conferir a lista', async () => {
    const tela = await abrirDesfavoravel();
    await confirmar(tela);
    recusar(pedidoDeParecer(tela), 409, 'uniplus.selecao.classificacao.calculo_nao_chegou_ao_fim');
    await atualizar(tela);

    const conteudo = dialogo(tela).textContent;
    expect(conteudo).toContain(
      'O cálculo não chegou ao fim e não aceita parecer. Feche e confira a situação do cálculo na lista atualizada.',
    );
    expect(conteudo).not.toContain('Peça um novo cálculo');
    pedidoDaLista(tela).flush([]);
    await responderSituacao(tela);
  });

  it('com o cálculo substituído, explica e lê a lista do cálculo novo', async () => {
    const tela = await abrirDesfavoravel();
    await confirmar(tela);
    recusar(pedidoDeParecer(tela), 409, 'uniplus.selecao.classificacao.calculo_substituido');
    await atualizar(tela);

    expect(dialogo(tela).textContent).toContain('A classificação foi calculada de novo');
    pedidoDaLista(tela).flush([]);
    await responderSituacao(tela, [
      situacaoDe({
        calculo: { id: 'calculo-2', numeroDoCalculo: 2, calculadoEm: '2026-12-23T13:00:00Z' },
        totais: { inscricoes: 3, comParecerQueVale: 0, semParecer: 1, parecerDeixouDeValer: 2 },
      }),
    ]);
    expect(pedidoDaLista(tela).request.params.get('calculoId')).toBe('calculo-2');
    await atualizar(tela);
    expect(texto(tela)).toMatch(/Parecer deixou de valer\s*2/);
  });

  it.each([
    ['uniplus.validacao.tamanho', 'Recusado pela API'],
    ['uniplus.selecao.parecer_da_inscricao.texto_invalido', 'passou do tamanho permitido'],
    ['uniplus.selecao.parecer_da_inscricao.motivo_nao_aceito', 'não aceita o motivo escolhido'],
  ])('diz junto do campo a recusa %s', async (code, orientacao) => {
    const tela = await abrirDesfavoravel();
    await confirmar(tela);
    recusar(pedidoDeParecer(tela), 422, code, [{ code, message: 'Recusado pela API' }]);
    await atualizar(tela);

    const erros = Array.from(dialogo(tela).querySelectorAll('.field__error'), (e) => e.textContent);
    expect(erros.join(' ')).toContain(orientacao);
  });

  it('lista pelo número a inscrição recusada', async () => {
    const tela = await abrirDesfavoravel();
    await confirmar(tela);
    const code = 'uniplus.selecao.parecer_da_inscricao.parecer_repetido';
    recusar(pedidoDeParecer(tela), 422, code, [{ code, field: 'inscricaoIds[0]', message: 'x' }]);
    await atualizar(tela);

    expect(dialogo(tela).querySelector('ul li:last-child')?.textContent).toContain('2027-001');
    expect(dialogo(tela).textContent).toContain('já tem este parecer');
  });

  it('liga ao campo dos itens a recusa que veio da API', async () => {
    const tela = await abrirDesfavoravel();
    await confirmar(tela);
    const code = 'uniplus.validacao.tamanho';
    const message = 'O item do edital na posição 1 deve ter no máximo 20 caracteres.';
    recusar(pedidoDeParecer(tela), 422, code, [{ code, field: 'itensDescumpridos[0]', message }]);
    await atualizar(tela);

    const campo = dialogo(tela).querySelector('ui-campo-de-etiquetas input') as HTMLInputElement;
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    const ids = (campo.getAttribute('aria-describedby') ?? '').split(' ');
    const descricao = ids.map((id) => dialogo(tela).querySelector(`#${id}`)?.textContent);
    expect(descricao.join(' ')).toContain(message);
  });

  it.each([
    {
      campo: 'dos itens',
      causa: { code: 'uniplus.validacao.tamanho', field: 'itensDescumpridos[0]' },
      corrigir: trocarOItem,
      complemento: { itensDescumpridos: ['4.1'], textoComplementar: 'Não compareceu.' },
    },
    {
      campo: 'do texto',
      causa: { code: TEXTO_INVALIDO, field: 'textoComplementar' },
      corrigir: trocarOTexto,
      complemento: { itensDescumpridos: ['3.8'], textoComplementar: 'Ausente.' },
    },
  ])(
    'corrige no diálogo a recusa $campo e envia de novo sem perder o resto',
    async ({ causa, corrigir, complemento }) => {
      const tela = await abrirDesfavoravel();
      await preencherComplemento(tela, '3.8', 'Não compareceu.');
      await confirmar(tela);
      const recusado = pedidoDeParecer(tela);
      recusar(recusado, 422, causa.code, [{ ...causa, message: 'Recusado pela API' }]);
      await atualizar(tela);

      expect(camposBloqueados(tela)).toBe(false);
      expect(dialogo(tela).querySelector('textarea')?.value).toBe('Não compareceu.');
      expect(botao(tela, 'Retirar 3.8')).toBeTruthy();
      await corrigir(tela);
      await confirmar(tela);

      const corrigido = pedidoDeParecer(tela);
      expect(corrigido.request.body).toEqual({
        calculoId: 'calculo-1',
        motivoId: 'desfavoravel',
        inscricaoIds: ['001'],
        ...complemento,
      });
      expect(chaveDe(corrigido.request)).not.toBe(chaveDe(recusado.request));
      corrigido.flush(RECIBO);
      await atualizar(tela);
      expect(dialogo(tela).querySelector('dialog')?.open).toBe(false);
    },
  );

  it.each([
    {
      caso: 'libera os campos na recusa do motivo e do texto',
      outra: { code: MOTIVO_NAO_ACEITO, field: 'motivoId' },
      bloqueados: false,
    },
    {
      caso: 'mantém bloqueados os campos na recusa do texto e de uma inscrição',
      outra: { code: INSCRICAO_NAO_DISPONIVEL, field: 'inscricaoIds[0]' },
      bloqueados: true,
    },
  ])('$caso', async ({ outra, bloqueados }) => {
    const tela = await abrirDesfavoravel();
    await confirmar(tela);
    recusar(pedidoDeParecer(tela), 422, TEXTO_INVALIDO, [
      { code: TEXTO_INVALIDO, field: 'textoComplementar', message: 'Recusado pela API' },
      { ...outra, message: 'Recusado pela API' },
    ]);
    await atualizar(tela);

    expect(camposBloqueados(tela)).toBe(bloqueados);
  });

  it('mantém o favorável bloqueado na recusa de um campo que ele não mostra', async () => {
    configurarTela();
    const tela = await carregar([inscricaoFavoravel('001')]);
    await clicar(tela, 'Dar parecer');
    await escolherMotivo(tela, 'favoravel');
    await confirmar(tela);
    recusar(pedidoDeParecer(tela), 422, ITENS_NAO_ADMITIDOS);
    await atualizar(tela);

    expect(camposBloqueados(tela)).toBe(true);
    expect(dialogo(tela).querySelector('button.btn--primary')).toBeNull();
  });

  it('mantém o digitado quando a releitura pedida pela recusa falha', async () => {
    const tela = await abrirDesfavoravel();
    await preencherComplemento(tela, '3.8', 'Não compareceu.');
    await confirmar(tela);
    const code = 'uniplus.selecao.parecer_da_inscricao.parecer_repetido';
    recusar(pedidoDeParecer(tela), 422, code, [{ code, field: 'inscricaoIds[0]', message: 'x' }]);
    await atualizar(tela);

    const indisponivel = { status: 503, statusText: 'Indisponível' };
    pedidoDaLista(tela).flush({}, indisponivel);
    tela.http.expectOne((req) => req.url.endsWith('/situacao')).flush({}, indisponivel);
    await atualizar(tela);

    const aberto = dialogo(tela);
    expect(aberto.querySelector('textarea')?.value).toBe('Não compareceu.');
    expect(aberto.querySelector('.campo-de-etiquetas__item')?.textContent).toContain('3.8');
    expect(aberto.querySelector('select')?.value).toBe('desfavoravel');
    expect(aberto.textContent).toContain('2027-001');
  });

  it('com outra conta na sessão, tira a lista e o digitado e confere o acesso de novo', async () => {
    const tela = await abrirDesfavoravel();
    await preencherComplemento(tela, '3.8', 'Não compareceu.');

    pessoaDaSessao.set('conta-2');
    await atualizar(tela);

    expect(dialogo(tela)).toBeNull();
    expect(texto(tela)).not.toContain('2027-001');
    await responderSituacao(tela);
    expect(pedidoDaLista(tela).request.params.get('situacaoDoParecer')).toBe('PENDENTE');
    await atualizar(tela);
    expect(texto(tela)).not.toContain('2027-001');
  });

  it.each(['registrar', 'cancelar'])('apaga os itens e o texto ao %s', async (saida) => {
    const tela = await abrirDesfavoravel();
    await preencherComplemento(tela, '3.8', 'Não compareceu.');

    if (saida === 'cancelar') await clicar(tela, 'Cancelar');
    else {
      await confirmar(tela);
      pedidoDeParecer(tela).flush(RECIBO);
      await atualizar(tela);
    }

    expect(dialogo(tela).querySelector('textarea')?.value ?? '').toBe('');
    expect(dialogo(tela).querySelector('.campo-de-etiquetas__item')).toBeNull();
  });
});

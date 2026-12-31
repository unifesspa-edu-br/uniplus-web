import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { sentidoDoFiltroInteiro } from './alvo-do-parecer';
import {
  URL_DOS_PARECERES,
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
  preencherComplemento,
  recusar,
  responderLista,
  responderSituacao,
  situacaoDe,
  texto,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

const RECIBO = { quantidadeDePareceres: 2, decididoEm: '2026-12-23T12:00:00Z' };
const IDENTIFICADORES = `${URL_DOS_PARECERES}/identificadores`;
const ORIENTACAO = 'Para dar o parecer a todas as inscrições do filtro de uma vez';
const GRUPO = {
  grupo: 'falta',
  causas: [{ codigo: 'AREA', rotulo: 'Área', descricao: 'Nota zero em uma área' }],
  inscricoes: 2,
  pendentes: 2,
};

async function filtrar(tela: TelaDeTeste, rotulo: string, valor: string): Promise<void> {
  const campos: HTMLElement[] = Array.from(
    tela.fixture.nativeElement.querySelectorAll('ui-select'),
  );
  const campo = campos.find((item) => item.textContent?.includes(rotulo));
  const select = campo?.querySelector('select') as HTMLSelectElement;
  select.value = valor;
  select.dispatchEvent(new Event('change'));
  await atualizar(tela);
}

async function abrirComOFiltroDeFavoraveis(): Promise<TelaDeTeste> {
  configurarTela();
  const tela = await carregar([inscricaoFavoravel('001')]);
  await filtrar(tela, 'Sentido pelo cálculo', 'FAVORAVEL');
  await responderLista(tela, [inscricaoFavoravel('001'), inscricaoFavoravel('002')]);
  await clicar(tela, 'Parecer favorável em todas do filtro (2)');
  await escolherMotivo(tela, 'favoravel');
  return tela;
}

/** O desfavorável em todas as 1.002 inscrições do filtro, que vão em dois pedidos. */
async function enviarOPrimeiroPedido(): Promise<TelaDeTeste> {
  configurarTela();
  const tela = await carregar([], situacaoDe({ gruposDeCausas: [GRUPO] }));
  await filtrar(tela, 'Causas da eliminação', 'falta');
  const headers = { 'X-Total-Count': '1002' };
  pedidoDaLista(tela).flush([inscricaoDesfavoravel('001')], { headers });
  await atualizar(tela);
  await clicar(tela, 'Parecer desfavorável em todas do filtro');
  await escolherMotivo(tela, 'desfavoravel');
  await preencherComplemento(tela, '3.8', 'Não compareceu.');
  await confirmar(tela);
  const inscricoes = Array.from({ length: 1002 }, (_, i) => ({ inscricaoId: `id-${i}` }));
  pedidoDosIdentificadores(tela).flush(inscricoes);
  await atualizar(tela);
  return tela;
}

function pedidoDosIdentificadores({ http }: TelaDeTeste) {
  return http.expectOne((req) => req.url === IDENTIFICADORES);
}

describe('parecer da classificação: todas as inscrições do filtro', () => {
  it('descarta as inscrições e espera a nova lista após recusa de acesso', async () => {
    const tela = await abrirComOFiltroDeFavoraveis();
    expect(texto(tela)).toContain('2027-001');
    expect(texto(tela)).toContain('2027-002');
    await confirmar(tela);
    recusar(pedidoDosIdentificadores(tela), 403, 'uniplus.acesso.negado');
    await atualizar(tela);
    expect(tela.fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(0);
    await responderSituacao(tela);
    expect(tela.fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(0);
    await responderLista(tela, [inscricaoFavoravel('003')]);
    expect(texto(tela)).toContain('2027-003');
    expect(texto(tela)).not.toMatch(/2027-001|2027-002/);
  });

  it.each([403, 404])(
    'revalida o acesso quando a leitura dos identificadores recebe %s',
    async (status) => {
      const tela = await abrirComOFiltroDeFavoraveis();
      vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      const ler = vi.mocked(TestBed.inject(CapacidadesNaBancaDoProcesso).ler);
      ler.mockResolvedValueOnce({ estado: 'recusada' });
      await confirmar(tela);
      recusar(pedidoDosIdentificadores(tela), status, 'uniplus.acesso.negado');
      await atualizar(tela);

      expect(ler).toHaveBeenCalledTimes(2);
      expect(texto(tela)).not.toContain('2027-001');
      tela.http.expectNone((req) => req.method === 'POST');
    },
  );

  it('relê a situação ao fechar o diálogo quando o resultado foi publicado', async () => {
    const tela = await abrirComOFiltroDeFavoraveis();
    await confirmar(tela);
    pedidoDosIdentificadores(tela).flush([], { headers: { 'X-Resultado-Publicado': 'true' } });
    await atualizar(tela);
    expect(dialogo(tela).textContent).toContain('O resultado desta etapa já foi publicado');

    await clicar(tela, 'Cancelar');
    pedidoDaLista(tela).flush([]);
    await responderSituacao(tela, [situacaoDe({ resultadoPublicado: true, aceitaParecer: false })]);
    expect(texto(tela)).toContain('O resultado desta etapa já foi publicado');
    expect(tela.fixture.nativeElement.querySelector('sel-acoes-do-parecer')).toBeNull();
  });

  it('lê novamente a situação quando o cálculo não é encontrado', async () => {
    const tela = await abrirComOFiltroDeFavoraveis();
    await confirmar(tela);
    recusar(
      pedidoDosIdentificadores(tela),
      404,
      'uniplus.selecao.classificacao.calculo_nao_encontrado',
    );
    await atualizar(tela);
    expect(dialogo(tela).textContent).toContain('Este cálculo não foi encontrado');
    pedidoDaLista(tela).flush([]);
    await responderSituacao(tela);
  });
  it('lê as inscrições do filtro e envia o parecer a todas elas', async () => {
    const tela = await abrirComOFiltroDeFavoraveis();
    expect(dialogo(tela).textContent).toContain('As 2 inscrições do filtro sem parecer que valha');
    await confirmar(tela);

    const leitura = pedidoDosIdentificadores(tela);
    expect(leitura.request.params.get('calculoId')).toBe('calculo-1');
    expect(leitura.request.params.get('sentido')).toBe('FAVORAVEL');
    expect(leitura.request.params.get('situacaoDoParecer')).toBe('PENDENTE');
    leitura.flush([{ inscricaoId: '001' }, { inscricaoId: '002' }]);
    await atualizar(tela);

    const pedido = pedidoDeParecer(tela);
    expect(pedido.request.body).toEqual({
      calculoId: 'calculo-1',
      motivoId: 'favoravel',
      inscricaoIds: ['001', '002'],
    });
    pedido.flush(RECIBO);
  });

  it.each([
    {
      campo: 'dos itens',
      causa: { code: 'uniplus.validacao.tamanho', field: 'itensDescumpridos[0]' },
      textoComplementar: 'Não compareceu.',
    },
    {
      campo: 'do texto',
      causa: {
        code: 'uniplus.selecao.parecer_da_inscricao.texto_invalido',
        field: 'textoComplementar',
      },
      textoComplementar: 'Ausente.',
    },
  ])(
    'depois de registrar parte, a recusa $campo se corrige e só as que faltam são enviadas',
    async ({ causa, textoComplementar }) => {
      const tela = await enviarOPrimeiroPedido();
      const gravado = pedidoDeParecer(tela);
      expect(gravado.request.body.inscricaoIds).toHaveLength(1000);
      gravado.flush(RECIBO);
      await atualizar(tela);
      const recusado = pedidoDeParecer(tela);
      recusar(recusado, 422, causa.code, [{ ...causa, message: 'Recusado pela API' }]);
      await atualizar(tela);

      const aviso = dialogo(tela).textContent;
      expect(aviso).toContain('Registrados antes dele: 1.000.');
      expect(aviso).toContain('Pareceres registrados antes da interrupção: 1.000 de 1.002.');
      expect(botao(tela, 'Registrar parecer desfavorável em 2 inscrições')).toBeTruthy();
      await preencherComplemento(tela, '4.1', textoComplementar);
      await confirmar(tela);

      const corrigido = pedidoDeParecer(tela);
      expect(corrigido.request.body).toEqual({
        calculoId: 'calculo-1',
        motivoId: 'desfavoravel',
        inscricaoIds: ['id-1000', 'id-1001'],
        itensDescumpridos: ['3.8', '4.1'],
        textoComplementar,
      });
      const chaves = [gravado, recusado, corrigido].map(({ request }) => chaveDe(request));
      expect(new Set(chaves).size).toBe(3);
      corrigido.flush(RECIBO);
      await atualizar(tela);
      expect(dialogo(tela).querySelector('dialog')?.open).toBe(false);
      await responderLista(tela, []);
      expect(texto(tela)).toContain('1.002 pareceres registrados.');
    },
  );

  it('com o cálculo substituído na leitura, explica e lê a lista de novo', async () => {
    const tela = await abrirComOFiltroDeFavoraveis();
    await confirmar(tela);
    recusar(
      pedidoDosIdentificadores(tela),
      409,
      'uniplus.selecao.classificacao.calculo_substituido',
    );
    await atualizar(tela);

    expect(dialogo(tela).textContent).toContain('A classificação foi calculada de novo');
    tela.http.expectNone((req) => req.method === 'POST');
    pedidoDaLista(tela).flush([]);
    await responderSituacao(tela);
  });

  it('oferece o desfavorável a todas quando o filtro é de uma causa', async () => {
    configurarTela();
    const resultado = situacaoDe({ gruposDeCausas: [GRUPO] });
    const tela = await carregar([inscricaoDesfavoravel('001')], resultado);
    await filtrar(tela, 'Causas da eliminação', 'falta');
    await responderLista(tela, [inscricaoDesfavoravel('001'), inscricaoDesfavoravel('002')]);
    await clicar(tela, 'Parecer desfavorável em todas do filtro (2)');

    expect(dialogo(tela).textContent).toContain('Nota zero em uma área');
  });

  it('sem sentido e causas definidos, não oferece e diz como filtrar', async () => {
    configurarTela();
    const tela = await carregar([inscricaoFavoravel('001'), inscricaoDesfavoravel('002')]);

    expect(() => botao(tela, 'em todas do filtro')).toThrow();
    expect(texto(tela)).toContain(ORIENTACAO);
  });

  it.each([
    ['FAVORAVEL', 'PENDENTE', null, 'FAVORAVEL'],
    ['FAVORAVEL', 'DEIXOU_DE_VALER', null, 'FAVORAVEL'],
    [null, 'SEM_PARECER', 'falta', 'DESFAVORAVEL'],
    ['DESFAVORAVEL', 'PENDENTE', null, null],
    [null, 'PENDENTE', null, null],
    ['FAVORAVEL', 'VALE', null, null],
    ['FAVORAVEL', null, null, null],
    ['FAVORAVEL', 'PENDENTE', 'falta', null],
  ] as const)(
    'no filtro %s, %s, causas %s, o parecer em todas é %s',
    (sentido, situacaoDoParecer, grupoDeCausas, esperado) => {
      const filtro = { sentido, situacaoDoParecer, grupoDeCausas };
      expect(sentidoDoFiltroInteiro(filtro)).toBe(esperado);
    },
  );
});

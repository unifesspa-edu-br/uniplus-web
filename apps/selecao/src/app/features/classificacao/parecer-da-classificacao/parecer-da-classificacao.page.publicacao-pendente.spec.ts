import { describe, expect, it } from 'vitest';
import {
  URL_DA_SITUACAO,
  URL_DOS_PARECERES,
  atualizar,
  carregar,
  clicar,
  configurarTela,
  confirmar,
  escolherMotivo,
  inscricaoFavoravel,
  pedidoDeParecer,
  recusar,
  responderLista,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

async function filtrarFavoraveis(tela: TelaDeTeste): Promise<void> {
  const campos = Array.from(
    tela.fixture.nativeElement.querySelectorAll('ui-select'),
  ) as HTMLElement[];
  const campo = campos.find((item) => item.textContent?.includes('Sentido pelo cálculo'));
  const select = campo?.querySelector('select') as HTMLSelectElement;
  select.value = 'FAVORAVEL';
  select.dispatchEvent(new Event('change'));
  await atualizar(tela);
  await responderLista(tela, [inscricaoFavoravel('001')]);
}

async function detectarPublicacao(tela: TelaDeTeste): Promise<void> {
  await clicar(tela, 'Parecer favorável em todas do filtro (1)');
  await escolherMotivo(tela, 'favoravel');
  await confirmar(tela);
  tela.http
    .expectOne((req) => req.url === `${URL_DOS_PARECERES}/identificadores`)
    .flush([], {
      headers: { 'X-Resultado-Publicado': 'true' },
    });
  await atualizar(tela);
  await clicar(tela, 'Cancelar');
}

describe('parecer da classificação após publicação', () => {
  it('oculta as ações após recusa enquanto aguarda a nova situação', async () => {
    configurarTela();
    const tela = await carregar([inscricaoFavoravel('001')]);
    await clicar(tela, 'Dar parecer');
    await escolherMotivo(tela, 'favoravel');
    await confirmar(tela);
    recusar(
      pedidoDeParecer(tela),
      409,
      'uniplus.selecao.parecer_da_inscricao.resultado_ja_publicado',
    );
    await atualizar(tela);
    tela.http.expectOne(URL_DA_SITUACAO);
    const pagina = tela.fixture.nativeElement as HTMLElement;
    expect(pagina.querySelector('sel-acoes-do-parecer')).toBeNull();
    expect(pagina.querySelector('sel-tabela-do-parecer')).toBeNull();
  });

  it('oculta as ações enquanto aguarda a nova situação', async () => {
    configurarTela();
    const tela = await carregar([inscricaoFavoravel('001')]);
    await filtrarFavoraveis(tela);
    await detectarPublicacao(tela);
    tela.http.expectOne(URL_DA_SITUACAO);
    const pagina = tela.fixture.nativeElement as HTMLElement;
    expect(pagina.querySelector('sel-acoes-do-parecer')).toBeNull();
    expect(pagina.querySelector('sel-tabela-do-parecer')).toBeNull();
  });
});

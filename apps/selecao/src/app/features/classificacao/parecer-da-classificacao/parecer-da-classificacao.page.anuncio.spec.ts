import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import { ParecerEmConjuntoDialogComponent } from '../../parecer-da-banca/parecer-em-conjunto-dialog.component';
import {
  atualizar,
  carregar,
  clicar,
  configurarTela,
  confirmar,
  escolherMotivo,
  inscricaoFavoravel,
  pedidoDaLista,
  pedidoDeParecer,
  pedidoVivoDaLista,
  recusar,
  responderSituacao,
  situacaoDe,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

function regiao({ fixture }: TelaDeTeste): string {
  return (
    fixture.nativeElement
      .querySelector('#estado-da-lista-de-pareceres')
      ?.textContent.replace(/\s+/g, ' ')
      .trim() ?? ''
  );
}

describe('parecer da classificação: anúncio da região de estado', () => {
  it('anuncia a conclusão quando a releitura falha depois do registro', async () => {
    configurarTela();
    const tela = await carregar([inscricaoFavoravel('001')], situacaoDe());
    await clicar(tela, 'Dar parecer');
    await escolherMotivo(tela, 'favoravel');
    await confirmar(tela);
    pedidoDeParecer(tela).flush({
      quantidadeDePareceres: 1,
      decididoEm: '2026-12-23T12:00:00Z',
    });
    await atualizar(tela);
    expect(regiao(tela)).toBe('Carregando inscrições');

    recusar(pedidoDaLista(tela), 503, 'uniplus.erro');
    await atualizar(tela);
    expect(regiao(tela)).toBe('1 parecer registrado.');

    await responderSituacao(tela);
    expect(regiao(tela)).toBe('1 parecer registrado.');
  });

  it('duas conclusões antes de a primeira releitura terminar deixam a última mensagem', async () => {
    configurarTela();
    const tela = await carregar([inscricaoFavoravel('001')], situacaoDe());
    await clicar(tela, 'Dar parecer');
    const dialogo = tela.fixture.debugElement.query(By.directive(ParecerEmConjuntoDialogComponent))
      .componentInstance as ParecerEmConjuntoDialogComponent;

    dialogo.decidido.emit(1);
    await atualizar(tela);
    expect(regiao(tela)).toBe('Carregando inscrições');

    dialogo.decidido.emit(2);
    await atualizar(tela);
    expect(regiao(tela)).toBe('Carregando inscrições');

    pedidoVivoDaLista(tela).flush([inscricaoFavoravel('001')], {
      headers: { 'X-Total-Count': '1' },
    });
    await atualizar(tela);
    await responderSituacao(tela);
    expect(regiao(tela)).toBe('2 pareceres registrados.');
  });
});

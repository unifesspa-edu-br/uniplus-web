import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import {
  URL_DOS_PARECERES,
  atualizar,
  carregar,
  clicar,
  configurarTela,
  confirmar,
  dialogo,
  escolherMotivo,
  inscricaoFavoravel,
  pedidoDaLista,
  pedidoDeParecer,
  recusar,
  responderLista,
  responderSituacao,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

async function abrirParecer(tela: TelaDeTeste, rotulo: string): Promise<void> {
  await clicar(tela, rotulo);
  await escolherMotivo(tela, 'favoravel');
  await confirmar(tela);
}

function conferirListaVazia(tela: TelaDeTeste): void {
  expect(tela.fixture.nativeElement.querySelector('tbody')?.textContent ?? '').not.toContain(
    '2027-001',
  );
}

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

function conferirPublicacao(tela: TelaDeTeste): void {
  const botao = dialogo(tela).querySelector('button.btn--primary') as HTMLButtonElement;
  expect(botao.getAttribute('aria-disabled')).toBe('true');
  const motivo = document.getElementById(botao.getAttribute('aria-describedby') ?? '');
  expect(motivo?.textContent).toContain('O resultado desta etapa já foi publicado');
}

async function responderResultadoPublicado(tela: TelaDeTeste): Promise<void> {
  tela.http
    .expectOne((req) => req.url === `${URL_DOS_PARECERES}/identificadores`)
    .flush([], {
      headers: { 'X-Resultado-Publicado': 'true' },
    });
  await atualizar(tela);
}

describe('parecer da classificação: acesso e publicação', () => {
  it('descarta a lista e consulta a API após recusa de acesso ao enviar', async () => {
    configurarTela();
    const tela = await carregar([inscricaoFavoravel('001')]);
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await abrirParecer(tela, 'Dar parecer');
    recusar(pedidoDeParecer(tela), 403, 'uniplus.acesso.negado');
    await atualizar(tela);

    conferirListaVazia(tela);
    await responderSituacao(tela);
    conferirListaVazia(tela);
    recusar(pedidoDaLista(tela), 403, 'uniplus.acesso.negado');
    await atualizar(tela);
    expect(TestBed.inject(Router).navigateByUrl).toHaveBeenCalled();
  });

  it('impede nova confirmação após detectar a publicação e avisa a página ao fechar', async () => {
    configurarTela();
    const tela = await carregar([inscricaoFavoravel('001')]);
    await filtrarFavoraveis(tela);
    await abrirParecer(tela, 'Parecer favorável em todas do filtro (1)');
    await responderResultadoPublicado(tela);

    conferirPublicacao(tela);
    await confirmar(tela);
    tela.http.expectNone((req) => req.url === `${URL_DOS_PARECERES}/identificadores`);
    await clicar(tela, 'Cancelar');
    pedidoDaLista(tela).flush([]);
    await responderSituacao(tela);
  });
});

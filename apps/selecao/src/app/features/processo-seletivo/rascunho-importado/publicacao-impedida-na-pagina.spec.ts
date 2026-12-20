import { By } from '@angular/platform-browser';
import { expect, it } from 'vitest';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { RascunhoImportadoPage } from './rascunho-importado.page';
import {
  aceitar,
  botao,
  carregarTela,
  enviar,
  montarTela,
  prepararPublicacao,
  type Tela,
} from './apoio-da-tela-de-publicacao.testing';

it('associa o botão ao motivo visível durante o carregamento do catálogo', async () => {
  const tela = await montarTela();
  await carregarTela(tela);
  const pagina = tela.fixture.debugElement.query(By.directive(RascunhoImportadoPage));
  pagina.injector.get(CatalogoDeFases).carregando.set(true);
  tela.fixture.detectChanges();
  conferirDescricao(tela);
});

function conferirDescricao(tela: Tela) {
  const identificador = botao(tela, 'Publicar').getAttribute('aria-describedby');
  expect(identificador).toBeTruthy();
  const descricao = document.getElementById(identificador ?? '');
  expect(descricao?.textContent?.trim()).toBeTruthy();
  const ids = [...tela.elemento.querySelectorAll('[id]')].map((elemento) => elemento.id);
  expect(new Set(ids).size).toBe(ids.length);
}

it('associa os avisos da configuração, revisão, catálogo e fases', async () => {
  const tela = await montarTela();
  await carregarTela(tela);
  const pagina = tela.fixture.debugElement.query(By.directive(RascunhoImportadoPage));
  const componente = pagina.componentInstance as RascunhoImportadoPage;
  const esquemas = componente['esquemas']();
  componente['esquemas'].set(null);
  tela.fixture.detectChanges();
  conferirDescricao(tela);
  componente['esquemas'].set(esquemas);
  const leitura = pagina.injector.get(RascunhoAbertoService);
  leitura.revisaoDivergente.set(true);
  tela.fixture.detectChanges();
  conferirDescricao(tela);
  leitura.revisaoDivergente.set(false);
  const catalogo = pagina.injector.get(CatalogoDeFases);
  catalogo.erro.set('Falha no catálogo');
  tela.fixture.detectChanges();
  conferirDescricao(tela);
  catalogo.erro.set(null);
  const estado = leitura.estado();
  if (estado.tipo !== 'aberto') throw new Error('Processo não carregado');
  leitura.estado.set({
    ...estado,
    documento: {
      ...estado.documento,
      cronograma: {
        fases: [{ chave: 'a', tipoFaseCodigo: 'DESCONHECIDO', noMesmoMomentoDaAnterior: false }],
      },
    },
  });
  tela.fixture.detectChanges();
  conferirDescricao(tela);
});

it('associa o aviso de confirmação pendente', async () => {
  const tela = await prepararPublicacao();
  await aceitar(tela, await enviar(tela), false);
  conferirDescricao(tela);
});

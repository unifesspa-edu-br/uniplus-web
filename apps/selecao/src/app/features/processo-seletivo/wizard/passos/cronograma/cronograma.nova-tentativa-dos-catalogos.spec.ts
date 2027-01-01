import { HttpHeaders, type HttpRequest } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { apiOk } from '@uniplus/shared-core/http';
import { VOCABULARIO_DE_TIPOS_DE_DECISAO } from '@uniplus/shared-data/configuracao';
import { SUBCLASSIFICACOES_DOS_MOTIVOS } from '@uniplus/shared-data/selecao';
import { criarVocabulario } from '@uniplus/shared-data/utils';

import { RESPOSTA_DO_VOCABULARIO } from '../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { responderModelos } from '../fase/documentos/modelos-documento.testing';
import { responderALeituraDosMotivos } from '../fase/motivos/motivos-nos-passos.testing';
import { CatalogoDasOpcoesDoRecurso } from './catalogos/catalogo-das-opcoes-do-recurso.service';
import { CatalogoDeBancas } from './catalogos/catalogo-de-bancas.service';
import { type ContextoDoCronograma, montarCronograma } from './cronograma-passo.testing';

const LISTA_VAZIA = of(apiOk([], 200, new HttpHeaders()));

const ehPedidoDeBancas = (pedido: HttpRequest<unknown>): boolean =>
  pedido.url.includes('/api/configuracao/tipos-banca');

const botaoDeTentar = (tela: ContextoDoCronograma): HTMLButtonElement | undefined =>
  Array.from(tela.nativo.querySelectorAll('button')).find(
    (botao) => botao.textContent?.trim() === 'Tentar novamente',
  );

async function tentarNovamente(tela: ContextoDoCronograma): Promise<void> {
  botaoDeTentar(tela)?.click();
  tela.detectar();
  await tela.proximoPasso();
  tela.detectar();
}

function conferirSemPedidoPendente(tela: ContextoDoCronograma): void {
  responderALeituraDosMotivos(tela.controller);
  responderModelos(tela.controller);
  tela.controller.verify();
}

describe('CronogramaPassoComponent: nova tentativa dos catálogos', () => {
  it('com a lista dos tipos de decisão vazia, pede só ela de novo e mostra o editor', async () => {
    const listar = vi.fn().mockReturnValue(RESPOSTA_DO_VOCABULARIO);
    listar.mockReturnValueOnce(LISTA_VAZIA);
    TestBed.overrideProvider(VOCABULARIO_DE_TIPOS_DE_DECISAO, {
      useFactory: () => criarVocabulario(listar, 'Nenhum tipo de decisão disponível.'),
    });
    const tela = await montarCronograma();
    expect(tela.nativo.textContent).toContain('Nenhum tipo de decisão disponível.');
    expect(tela.nativo.querySelector('sel-nova-fase')).toBeNull();
    document.body.append(tela.nativo);
    botaoDeTentar(tela)?.focus();

    await tentarNovamente(tela);

    expect(listar).toHaveBeenCalledTimes(2);
    expect(tela.nativo.querySelector('ui-alert')).toBeNull();
    expect(tela.nativo.querySelector('sel-nova-fase')).not.toBeNull();
    expect(document.activeElement?.id).toBe('sel-cronograma-subtitulo');
    conferirSemPedidoPendente(tela);
    tela.nativo.remove();
  });

  it('pede de novo também a subclassificação que chegou vazia', async () => {
    const listar = vi.fn().mockReturnValue(LISTA_VAZIA);
    TestBed.overrideProvider(SUBCLASSIFICACOES_DOS_MOTIVOS, {
      useFactory: () => {
        const vazia = criarVocabulario(listar, 'Nenhuma subclassificação disponível.');
        const carregar = () => vazia.carregar();
        return { vocabularios: [vazia], carregar, doTipo: () => null, rotulo: () => '' };
      },
    });
    const tela = await montarCronograma();
    TestBed.inject(CatalogoDeBancas).recarregar();
    tela.controller.expectOne(ehPedidoDeBancas).flush(null, { status: 500, statusText: 'Erro' });
    tela.detectar();

    await tentarNovamente(tela);

    expect(listar).toHaveBeenCalledTimes(2);
    tela.controller.expectOne(ehPedidoDeBancas).flush([]);
    conferirSemPedidoPendente(tela);
  });

  it('com uma das listas do recurso em falha, pede só ela de novo', async () => {
    const tela = await montarCronograma();
    TestBed.inject(CatalogoDasOpcoesDoRecurso).recarregar();
    const [falha, ...lidas] = tela.controller.match(() => true);
    falha.flush(null, { status: 500, statusText: 'Erro' });
    lidas.forEach((pedido) => pedido.flush([]));
    tela.detectar();

    await tentarNovamente(tela);

    const repetidos = tela.controller.match(() => true);
    expect(repetidos.map((pedido) => pedido.request.url)).toEqual([falha.request.url]);
    repetidos[0].flush([]);
    conferirSemPedidoPendente(tela);
  });
});

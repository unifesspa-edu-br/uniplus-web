import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ROTA_DA_BANCA_DA_FASE } from '../bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  escolher,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from '../dialogos.testing';
import { EscolherListaDialogComponent } from './escolher-lista-dialog.component';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/lista-de-conferencia`;
const LISTAS = '/api/configuracao/admin/listas-de-conferencia';

const DOCUMENTOS = {
  id: 'documentos',
  nome: 'Conferência de documentos',
  itens: [{ chave: 'identidade', texto: 'O documento está legível' }],
};

const COM_CONDICAO = {
  id: 'condicional',
  nome: 'Conferência de renda',
  itens: [{ chave: 'renda', texto: 'A renda confere', condicoes: [[{}]] }],
};

const RENDA = {
  id: 'renda',
  nome: 'Conferência de renda familiar',
  itens: [{ chave: 'renda', texto: 'A renda confere' }],
};

const RECUSA_INDISPONIVEL = 'uniplus.selecao.cadastro_de_bancas.lista_de_conferencia_indisponivel';

describe('EscolherListaDialogComponent', () => {
  let fixture: ComponentFixture<EscolherListaDialogComponent>;
  let http: HttpTestingController;
  let atualizar: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provedoresDosDialogos(), { provide: CONFIGURACAO_BASE_PATH, useValue: '' }],
    });
    http = TestBed.inject(HttpTestingController);
    atualizar = vi.fn<() => void>();
  });

  afterEach(() => http.verify());

  const leituraDasListas = (): TestRequest => http.expectOne((pedido) => pedido.url === LISTAS);

  async function abrir(haListaEmVigor = false): Promise<void> {
    fixture = TestBed.createComponent(EscolherListaDialogComponent);
    fixture.componentRef.setInput('analise', LOCAL_DA_FASE);
    fixture.componentRef.setInput('nomeDaAnalise', 'Análise documental');
    fixture.componentRef.setInput('haListaEmVigor', haListaEmVigor);
    fixture.componentRef.setInput('revisao', '"0"');
    fixture.componentInstance.atualizar.subscribe(atualizar);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
  }

  async function responderListas(...listas: readonly object[]): Promise<void> {
    leituraDasListas().flush(listas);
    await assentar(fixture);
  }

  const escolherLista = (id: string) => escolher(fixture, 'Lista de conferência', id);

  it('lê as listas ativas e mostra os itens da escolhida antes de confirmar', async () => {
    await abrir();
    const leitura = leituraDasListas();
    expect(leitura.request.params.get('ativo')).toBe('true');
    leitura.flush([DOCUMENTOS]);
    await assentar(fixture);

    await escolherLista('documentos');

    expect(textoDe(fixture)).toContain('O documento está legível');
    expect(textoDe(fixture)).toContain('tem 1 item, mostrados depois do campo');
    // Sem lista da análise, cada banca pode estar usando a do edital: o aviso vale do mesmo jeito.
    expect(textoDe(fixture)).toContain('terá de recarregar a página');
  });

  it('grava a escolha sobre a revisão lida, fecha e pede a releitura', async () => {
    await abrir(true);
    await responderListas(DOCUMENTOS);
    expect(textoDe(fixture)).toContain('O que já foi marcado não muda');

    await escolherLista('documentos');
    await clicar(fixture, 'Confirmar');

    const gravacao = http.expectOne(ROTA);
    expect(gravacao.request.body).toEqual({ listaDeConferenciaId: 'documentos' });
    expect(gravacao.request.headers.get('If-Match')).toBe('"0"');
    expect(gravacao.request.headers.has('Idempotency-Key')).toBe(false);
    gravacao.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);

    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizar).toHaveBeenCalled();
  });

  it('pede a escolha antes de enviar', async () => {
    await abrir();
    await responderListas(DOCUMENTOS);

    await clicar(fixture, 'Confirmar');

    expect(textoDe(fixture)).toContain('Escolha uma lista.');
    http.expectNone(ROTA);
  });

  it('não grava a lista com item condicional e diz o motivo', async () => {
    await abrir();
    await responderListas(COM_CONDICAO);

    await escolherLista('condicional');
    await clicar(fixture, 'Confirmar');

    expect(textoDe(fixture)).toContain('só se aplica a parte das pessoas');
    http.expectNone(ROTA);
  });

  it.each(['lista_de_conferencia_indisponivel', 'lista_de_conferencia_com_condicao'])(
    'mostra junto do campo a recusa %s',
    async (codigo) => {
      await abrir();
      await responderListas(DOCUMENTOS);
      await escolherLista('documentos');
      await clicar(fixture, 'Confirmar');

      recusar(http.expectOne(ROTA), 422, [`uniplus.selecao.cadastro_de_bancas.${codigo}`]);
      await assentar(fixture);
      await responderListas(DOCUMENTOS);

      const erro = (fixture.nativeElement as HTMLElement).querySelector('.field__error');
      expect(erro?.textContent).toContain('Mensagem da API');
    },
  );

  it('escolhida outra lista, a recusa da anterior sai do campo e do aviso', async () => {
    await abrir();
    await responderListas(DOCUMENTOS, RENDA);
    await escolherLista('documentos');
    await clicar(fixture, 'Confirmar');
    recusar(http.expectOne(ROTA), 422, [RECUSA_INDISPONIVEL]);
    await assentar(fixture);
    await responderListas(DOCUMENTOS, RENDA);

    await escolherLista('renda');

    expect(textoDe(fixture)).not.toContain('Mensagem da API');
  });

  it('trava a escolha enquanto a gravação não termina', async () => {
    await abrir();
    await responderListas(DOCUMENTOS);
    await escolherLista('documentos');
    await clicar(fixture, 'Confirmar');
    const campo = () => (fixture.nativeElement as HTMLElement).querySelector('select');
    expect(campo()?.disabled).toBe(true);

    recusar(http.expectOne(ROTA), 422, [RECUSA_INDISPONIVEL]);
    await assentar(fixture);
    await responderListas(DOCUMENTOS);

    expect(campo()?.disabled).toBe(false);
  });

  it('diz que os itens mudaram quando a releitura os traz diferentes', async () => {
    await abrir();
    await responderListas(DOCUMENTOS);
    await escolherLista('documentos');
    await clicar(fixture, 'Confirmar');
    recusar(http.expectOne(ROTA), 412, ['uniplus.selecao.cadastro_de_bancas.desatualizado']);
    await assentar(fixture);

    const itens = [{ chave: 'identidade', texto: 'O documento está inteiro' }];
    await responderListas({ ...DOCUMENTOS, itens });

    expect(textoDe(fixture)).toContain('Os itens da lista Conferência de documentos mudaram');
  });

  it('não confirma enquanto a releitura das listas não chega', async () => {
    await abrir();
    await responderListas(DOCUMENTOS);
    await escolherLista('documentos');
    await clicar(fixture, 'Confirmar');
    recusar(http.expectOne(ROTA), 412, ['uniplus.selecao.cadastro_de_bancas.desatualizado']);
    await assentar(fixture);

    await clicar(fixture, 'Confirmar');

    http.expectNone(ROTA);
    await responderListas(DOCUMENTOS);
  });

  it('com a revisão antiga, pede para abrir de novo e relê as listas', async () => {
    await abrir();
    await responderListas(DOCUMENTOS);
    await escolherLista('documentos');
    await clicar(fixture, 'Confirmar');

    recusar(http.expectOne(ROTA), 412, ['uniplus.selecao.cadastro_de_bancas.desatualizado']);
    await assentar(fixture);
    await responderListas(DOCUMENTOS);

    expect(textoDe(fixture)).toContain('Feche a janela e abra de novo');
    expect(atualizar).toHaveBeenCalled();
  });

  it('sem resposta, repete o mesmo envio mesmo que a lista tenha saído das ativas', async () => {
    await abrir();
    await responderListas(DOCUMENTOS);
    await escolherLista('documentos');
    await clicar(fixture, 'Confirmar');
    http.expectOne(ROTA).error(new ProgressEvent('error'));
    await assentar(fixture);
    await responderListas();

    await clicar(fixture, 'Repetir envio');

    const repeticao = http.expectOne(ROTA);
    expect(repeticao.request.body).toEqual({ listaDeConferenciaId: 'documentos' });
    expect(repeticao.request.headers.has('Idempotency-Key')).toBe(false);
    repeticao.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('com a leitura das listas recusada, oferece tentar de novo sem sair da tela', async () => {
    await abrir();
    recusar(leituraDasListas(), 403, ['uniplus.autorizacao.permissao_negada']);
    await assentar(fixture);

    await clicar(fixture, 'Tentar novamente');
    await responderListas();

    expect(textoDe(fixture)).toContain('Não há lista de conferência ativa no cadastro.');
  });
});

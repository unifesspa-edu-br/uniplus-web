import { describe, expect, it } from 'vitest';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { ListaDeAnexosDoRascunho } from '../../shared/anexos-do-edital/lista-de-anexos-do-rascunho.service';
import { AlteracoesDaListaDeAnexos } from '../../shared/anexos-do-edital/alteracoes-da-lista-de-anexos.service';
import { StatusArquivoEnviadoCodigo, type AnexoDoEditalDto } from '@uniplus/shared-data/selecao';
import { usarRevisao } from './revisao-publicacao.testing';
import {
  criarProcesso,
  flushMicrotasks,
  flushProntidaoVerde,
  prepararCamposLocais,
  ROTA_ANEXOS,
  ROTA_CONFORMIDADE,
  ROTA_DETALHE,
  ROTA_SNAPSHOT,
  PROCESSO_DTO_MINIMO,
  SNAPSHOT_DTO,
  ROTA_PUBLICACAO,
  type CenarioDaRevisao,
} from './revisao.testing';

const ANEXO: AnexoDoEditalDto = {
  documentoId: 'anexo-1',
  nome: 'Anexo',
  ordem: 1,
  nomeArquivo: 'anexo.pdf',
  formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
  situacao: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
};

describe('Revisão dos anexos antes de publicar', () => {
  let cenario: CenarioDaRevisao;
  usarRevisao((montado) => {
    cenario = montado;
  });

  async function preparar(): Promise<void> {
    prepararCamposLocais(cenario);
    await criarProcesso(cenario);
    await flushProntidaoVerde(cenario);
  }

  it('mostra a nova lista e não publica quando mudou', async () => {
    await preparar();
    const resultado = cenario.componente.persistir();
    await flushMicrotasks();
    cenario.controller.expectOne(ROTA_ANEXOS).flush([ANEXO]);
    expect((await resultado).valid).toBe(false);
    expect(cenario.store.draft().publicacao.anexos.map((a) => a.nome)).toEqual(['Anexo']);
    cenario.controller.expectNone(ROTA_PUBLICACAO);
  });

  it('não publica quando a releitura falha', async () => {
    await preparar();
    const resultado = cenario.componente.persistir();
    await flushMicrotasks();
    cenario.controller
      .expectOne(ROTA_ANEXOS)
      .flush({}, { status: 503, statusText: 'Indisponível' });
    expect(await resultado).toMatchObject({
      valid: false,
      messages: [expect.stringContaining('O servidor não está respondendo')],
    });
    cenario.controller.expectNone(ROTA_PUBLICACAO);
  });

  it.each([
    ['Acesso negado', 'Acesso negado.'],
    ['Acesso negado.', 'Acesso negado.'],
  ])('repete ao publicar o motivo "%s" da leitura que já falhou', async (title, motivo) => {
    await preparar();
    const leitura = cenario.componente.persistir();
    await flushMicrotasks();
    cenario.controller.expectOne(ROTA_ANEXOS).flush(
      { status: 403, title, code: 'recusa' },
      {
        status: 403,
        statusText: 'Recusado',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await leitura;
    expect(await cenario.componente.persistir()).toMatchObject({
      valid: false,
      messages: [
        `Não foi possível ler os anexos do edital. ${motivo} A publicação fica impedida até a lista carregar.`,
      ],
    });
    cenario.controller.expectNone(ROTA_PUBLICACAO);
  });

  it('mostra o título da recusa da leitura antes de publicar', async () => {
    await preparar();
    const resultado = cenario.componente.persistir();
    await flushMicrotasks();
    cenario.controller.expectOne(ROTA_ANEXOS).flush(
      { status: 403, title: 'Lista indisponível para este processo.', code: 'recusa' },
      {
        status: 403,
        statusText: 'Recusado',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    expect(await resultado).toMatchObject({
      valid: false,
      messages: [
        'Não foi possível ler os anexos do edital. Lista indisponível para este processo. A publicação fica impedida até a lista carregar.',
      ],
    });
    cenario.controller.expectNone(ROTA_PUBLICACAO);
  });

  it('não lê anexos nem apresenta impedimentos sem permissão', async () => {
    cenario.negadas.set([PERMISSAO.selecao.processosPublicar]);
    await preparar();
    cenario.controller.expectNone(ROTA_ANEXOS);
    expect(cenario.componente.validar()).toEqual({ valid: true });
    expect((await cenario.componente.persistir()).valid).toBe(false);
    cenario.controller.expectNone(ROTA_PUBLICACAO);
  });
  async function carregarAnexo(): Promise<void> {
    const lista = cenario.fixture.debugElement.injector.get(ListaDeAnexosDoRascunho);
    const leitura = lista.reler();
    await flushMicrotasks();
    cenario.controller.expectOne(ROTA_ANEXOS).flush([ANEXO]);
    await leitura;
    const anexo = cenario.store.draft().publicacao.anexos[0];
    cenario.store.patchObjectSection('publicacao', { anexos: [{ ...anexo, nome: 'Novo nome' }] });
  }

  async function guardarAntesDaRecarga(): Promise<void> {
    const alteracoes = cenario.fixture.debugElement.injector.get(AlteracoesDaListaDeAnexos);
    const gravacao = alteracoes.guardarNomes();
    const recarga = cenario.componente.recarregarChecklist();
    await flushMicrotasks();
    const put = cenario.controller.expectOne(ROTA_ANEXOS);
    expect(put.request.method).toBe('PUT');
    cenario.controller.expectNone(ROTA_CONFORMIDADE);
    put.flush([{ ...ANEXO, nome: 'Novo nome' }]);
    await gravacao;
    await flushMicrotasks();
    await flushProntidaoVerde(cenario);
    await recarga;
  }

  async function publicarSemAnexosNoPedido(): Promise<void> {
    const publicacao = cenario.componente.persistir();
    await flushMicrotasks();
    cenario.controller.expectOne(ROTA_ANEXOS).flush([{ ...ANEXO, nome: 'Novo nome' }]);
    await flushMicrotasks();
    const post = cenario.controller.expectOne(ROTA_PUBLICACAO);
    expect(post.request.body).not.toHaveProperty('anexos');
    post.flush(null, { status: 204, statusText: 'No Content' });
    await flushMicrotasks();
    cenario.controller.expectOne(ROTA_DETALHE).flush(PROCESSO_DTO_MINIMO);
    cenario.controller.expectOne(ROTA_SNAPSHOT).flush(SNAPSHOT_DTO);
    expect(await publicacao).toEqual({ valid: true });
  }

  it('espera o PUT antes de validar e publicar sem enviar anexos no pedido', async () => {
    await preparar();
    await carregarAnexo();
    await guardarAntesDaRecarga();
    await publicarSemAnexosNoPedido();
  });

  function anexoComPendencias(i: number) {
    return {
      id: String(i),
      documentoAPublicarId: String(i),
      nome: '',
      nomeArquivo: `${i}.pdf`,
      fase: i === 0 ? ('enviando' as const) : ('confirmado' as const),
      progress: 100,
      retirando: i === 0,
      noServidor: { nome: 'Guardado', formato: ANEXO.formato, situacao: ANEXO.situacao },
    };
  }

  function mensagensEsperadas(): string[] {
    return [
      'A data de referência do checklist legal mudou desde a última carga. Use "Atualizar checklist" antes de publicar.',
      'Há anexo ou nome de anexo ainda não guardado.',
      'O edital aceita no máximo 20 anexos.',
      'Há anexo do edital que ainda não foi confirmado. Aguarde o envio e a verificação, ou retire o anexo antes de publicar.',
      ...Array.from({ length: 20 }, (_, i) => `Anexo ${i + 1}.pdf: Informe o nome do anexo.`),
      'Nome ainda não guardado.',
      'Aguarde a retirada do anexo.',
      'Informe o início do período de inscrição — o cronograma não tem fase que colete inscrição pelo sistema.',
      'Informe o órgão do ato de publicação.',
    ];
  }

  it('soma todos os impedimentos dos anexos na ordem completa', async () => {
    await preparar();
    const anexos = Array.from({ length: 21 }, (_, i) => anexoComPendencias(i));
    const ato = cenario.store.draft().publicacao.ato;
    cenario.store.patchObjectSection('publicacao', {
      anexos,
      periodoInscricaoInicio: '',
      ato: { ...ato, orgao: '' },
    });
    expect(cenario.componente.validar()).toEqual({ valid: false, messages: mensagensEsperadas() });
  });
});

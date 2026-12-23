import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import {
  responderAnalise,
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  processoNaSituacao,
  montarPagina,
  iniciarPagina,
  responderAndamento,
  responderLeitura,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';
let http: HttpTestingController;
let fixture: ComponentFixture<RetificacaoDoProcessoPage>;
const tela = () => fixture.nativeElement as HTMLElement;
const publicacao = () => fixture.debugElement.injector.get(PublicacaoDaRetificacao);
async function atualizar(): Promise<void> {
  await tick();
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
}
function prepararFase(): void {
  publicacao().edicao.aplicar((documento) => ({
    ...documento,
    cronograma: {
      fases: [{ chave: 'fase', tipoFaseCodigo: 'INSCRICAO', noMesmoMomentoDaAnterior: false }],
    },
  }));
}
function preencher(): void {
  const { ato, arquivos } = publicacao();
  ato.formulario.patchValue({
    motivo: 'Correção das datas',
    ato: {
      tipoAtoCodigo: 'PORTARIA',
      orgao: 'Reitoria',
      serie: '1',
      ano: '2027',
      dataDoAto: { texto: '2027-01-15', incompleta: false },
      assinante: 'Reitoria',
    },
  });
  arquivos.edital.arquivos.set([
    {
      id: 'edital',
      nome: 'Edital',
      nomeArquivo: 'edital.pdf',
      progress: 100,
      fase: 'confirmado',
      documentoAPublicarId: 'documento',
    },
  ]);
  fixture.detectChanges();
}
async function confirmar(): Promise<void> {
  [...tela().querySelectorAll('button')]
    .find((botao) => botao.textContent?.includes('Enviar retificação'))
    ?.click();
  fixture.detectChanges();
  await responderAnalise(http);
  fixture.detectChanges();
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  fixture.detectChanges();
}
const pedido = () => http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
beforeEach(async () => {
  montarPagina();
  http = TestBed.inject(HttpTestingController);
  fixture = iniciarPagina();
  http
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  responderAndamento(http, PROCESSO_ID, 3);
  http
    .expectOne(rotaDaConfiguracao(PROCESSO_ID))
    .flush(documentoDaVersao('Processo', 3), comEtag('"v3"'));
  await atualizar();
});
afterEach(() => http.verify());
it('preserva ato, arquivos e inclusões depois de 412', async () => {
  preencher();
  prepararFase();
  const { ato, arquivos, edicao } = publicacao();
  ato.formulario.controls.numero.setValue('42');
  arquivos.formulario.controls.escolha.setValue('alterar');
  arquivos.novos.arquivos.set([
    {
      id: 'anexo',
      nome: 'Anexo',
      nomeArquivo: 'anexo.pdf',
      progress: 100,
      fase: 'confirmado',
      documentoAPublicarId: 'anexo-documento',
    },
  ]);
  const dadosDoAto = ato.formulario.getRawValue();
  const edital = arquivos.edital.arquivos();
  const anexos = arquivos.novos.arquivos();
  const documento = edicao.documento();
  await confirmar();
  pedido().flush(
    { title: 'Versão mudou', code: 'versao', status: 412 },
    { status: 412, statusText: 'Precondition Failed' },
  );
  await atualizar();
  expect(tela().textContent).toContain('Carregar a versão atual');
  expect(ato.formulario.getRawValue()).toEqual(dadosDoAto);
  expect(arquivos.edital.arquivos()).toEqual(edital);
  expect(arquivos.novos.arquivos()).toEqual(anexos);
  expect(arquivos.formulario.controls.escolha.value).toBe('alterar');
  expect(edicao.documento()).toEqual(documento);
});

it('mantém o sucesso e apresenta a falha da releitura', async () => {
  preencher();
  await confirmar();
  pedido().flush(null, { status: 204, statusText: 'No Content' });
  await atualizar();
  http
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  responderAndamento(http, PROCESSO_ID, 3);
  http
    .expectOne(rotaDaConfiguracao(PROCESSO_ID))
    .flush(
      { title: 'Falha na leitura', status: 503 },
      { status: 503, statusText: 'Service Unavailable' },
    );
  await atualizar();
  expect(tela().textContent).toContain('Retificação enviada. A versão nova está publicada.');
  expect(tela().textContent).toContain('Não foi possível carregar a versão vigente');
  expect(tela().querySelector('sel-consulta-da-versao-publicada')).toBeNull();
  expect(tela().textContent).not.toContain('Enviar retificação');
});

it('mostra a conclusão antes da versão publicada, com foco e rolagem, dita uma vez só', async () => {
  const rolar = vi.fn();
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: rolar });
  document.body.append(tela());
  onTestFinished(() => {
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    tela().remove();
  });
  preencher();
  await confirmar();
  pedido().flush(null, { status: 204, statusText: 'No Content' });
  await atualizar();
  const conclusao = tela().querySelector('#retificacao-enviada');
  expect(document.activeElement).toBe(conclusao);
  expect(rolar.mock.contexts.at(-1)).toBe(conclusao);

  responderLeitura(http, PROCESSO_ID, documentoDaVersao('Versão nova', 4));
  await atualizar();
  expect(document.activeElement).toBe(conclusao);
  const consulta = tela().querySelector('sel-consulta-da-versao-publicada') as Element;
  expect(conclusao?.compareDocumentPosition(consulta)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  const mensagem = 'Retificação enviada. A versão nova está publicada.';
  expect(tela().textContent?.split(mensagem)).toHaveLength(2);
  expect(conclusao?.closest('[role], [aria-live]')).toBeNull();
  expect(conclusao?.querySelector('[role], [aria-live]')).toBeNull();
});

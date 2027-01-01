import { expect, it, onTestFinished, vi } from 'vitest';
import { StatusArquivoEnviadoCodigo, type AnexoDoEditalDto } from '@uniplus/shared-data/selecao';
import { usarRevisao } from './revisao-publicacao.testing';
import {
  criarProcesso,
  flushMicrotasks,
  flushProntidaoVerde,
  prepararCamposLocais,
  responderLeituraDosAnexos,
  PROCESSO_ID,
  PROCESSO_DTO_MINIMO,
  ROTA_ANEXOS,
  ROTA_DETALHE,
  ROTA_PUBLICACAO,
  ROTA_SNAPSHOT,
  SNAPSHOT_DTO,
  type CenarioDaRevisao,
} from './revisao.testing';

const documentos = ['primeiro', 'segundo'].map(
  (id, ordem): AnexoDoEditalDto => ({
    documentoId: id,
    nome: `Nome ${id}`,
    nomeArquivo: `${id}.pdf`,
    ordem: ordem + 1,
    formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
    situacao: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
  }),
);
const rotaDocumentos = `http://localhost:5000/api/selecao/processos-seletivos/${PROCESSO_ID}/documentos-a-publicar`;
let cenario: CenarioDaRevisao;
usarRevisao((montado) => {
  cenario = montado;
});

function clicarParaConferir(id: string): void {
  cenario.fixture.detectChanges();
  const host = cenario.fixture.nativeElement as HTMLElement;
  const botao = host.querySelector<HTMLButtonElement>(
    `button[aria-label^="Conferir o anexo ${id}.pdf"]`,
  );
  expect(botao).not.toBeNull();
  botao?.click();
}

async function conferirDocumento(id: string): Promise<void> {
  const aba = { location: { href: '' }, opener: null } as unknown as Window;
  const abrir = vi.spyOn(window, 'open').mockReturnValue(aba);
  onTestFinished(() => abrir.mockRestore());
  clicarParaConferir(id);
  await flushMicrotasks();
  cenario.controller
    .expectOne(`${rotaDocumentos}/${id}/acesso`)
    .flush({ url: `https://exemplo.test/${id}`, expiraEm: '2027-01-01T00:00:00Z' });
  await flushMicrotasks();
  expect(aba.location.href).toBe(`https://exemplo.test/${id}`);
}

async function concluirPublicacao(): Promise<void> {
  const resultado = cenario.componente.persistir();
  await responderLeituraDosAnexos(cenario);
  const post = cenario.controller.expectOne(ROTA_PUBLICACAO);
  expect(post.request.body).not.toHaveProperty('anexos');
  post.flush(null, { status: 204, statusText: 'No Content' });
  await flushMicrotasks();
  cenario.controller.expectOne(ROTA_DETALHE).flush(PROCESSO_DTO_MINIMO);
  cenario.controller.expectOne(ROTA_SNAPSHOT).flush(SNAPSHOT_DTO);
  expect(await resultado).toEqual({ valid: true });
}

it('reabre, confere os dois arquivos e publica a lista já confirmada sem novo envio', async () => {
  cenario.anexosDoServidor = documentos;
  prepararCamposLocais(cenario);
  await criarProcesso(cenario);
  await flushProntidaoVerde(cenario);
  cenario.fixture.detectChanges();
  expect(cenario.store.draft().publicacao.anexos.map((a) => a.documentoAPublicarId)).toEqual([
    'primeiro',
    'segundo',
  ]);
  await conferirDocumento('primeiro');
  await conferirDocumento('segundo');
  await concluirPublicacao();
  cenario.controller.expectNone((r) => r.method === 'PUT' && r.url === ROTA_ANEXOS);
  cenario.controller.expectNone((r) => r.method === 'POST' && r.url.startsWith(rotaDocumentos));
});

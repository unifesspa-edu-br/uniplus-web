import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { apiOk } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { of } from 'rxjs';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { listarDatas } from './datas-da-retificacao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import {
  PROCESSO_ID,
  documentoDaVersao,
  comEtag,
  processoNaSituacao,
  responderAndamento,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
  montarPagina,
  iniciarPagina,
  consultaDePrevistos,
} from './retificacao.testing';

type PaginaDeRetificacao = ComponentFixture<RetificacaoDoProcessoPage>;
const cabecalhos = new HttpHeaders();
const documentoAnterior = {
  documentoAPublicarId: 'anterior',
  nomeArquivo: 'anterior.pdf',
  nomeDeExibicao: 'Anterior',
  tipoDeMidia: 'application/pdf',
  hashSha256: null,
};

async function abrirPagina(): Promise<PaginaDeRetificacao> {
  montarPagina([
    {
      provide: DocumentosEAtosDoProcessoApi,
      useValue: {
        obterProdutosPrevistos: () => consultaDePrevistos(cabecalhos),
        listarDocumentosAPublicar: () => of(apiOk([], 200, cabecalhos)),
        listarAtosDoProcesso: () =>
          of(apiOk([{ id: 'ato', anexos: [documentoAnterior] }], 200, cabecalhos)),
      },
    },
  ]);
  const pagina = iniciarPagina();
  document.body.appendChild(pagina.nativeElement);
  responderLeitura();
  await tick();
  pagina.detectChanges();
  await tick();
  return pagina;
}
function responderLeitura(): void {
  const http = TestBed.inject(HttpTestingController);
  http
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  responderAndamento(http, PROCESSO_ID, 3);
  http
    .expectOne(rotaDaConfiguracao(PROCESSO_ID))
    .flush(documentoDaVersao('Processo'), comEtag('"v3"'));
}
function prepararAnexos(pagina: PaginaDeRetificacao, fase: 'iniciando' | 'confirmado'): void {
  const publicacao = pagina.debugElement.injector.get(PublicacaoDaRetificacao);
  publicacao.edicao.aplicar(
    (atual) => atual && { ...atual, etapas: [{ chave: 'etapa', nome: 'Etapa fictícia' }] },
  );
  const atual = publicacao.edicao.documento();
  if (!atual) throw new Error('Documento ausente');
  publicacao.edicao.datas
    .grupo(listarDatas(atual)[0])
    .controls.inicio.setValue({ texto: '', incompleta: true });
  publicacao.arquivos.formulario.controls.escolha.setValue('alterar');
  publicacao.arquivos.formulario.controls.herdados.at(0).controls.nome.setValue('');
  definirAnexoNovo(publicacao.arquivos, fase);
  pagina.detectChanges();
}
function definirAnexoNovo(arquivos: ArquivosDaRetificacao, fase: 'iniciando' | 'confirmado'): void {
  arquivos.novos.arquivos.set([
    {
      id: 'novo',
      nome: '',
      nomeArquivo: 'novo.pdf',
      progress: 100,
      fase,
      documentoAPublicarId: 'novo',
    },
  ]);
}
function conferirDestinoDeArquivo(elemento: HTMLElement, identificador: string): void {
  const envio = elemento.querySelector('#' + identificador)?.closest('ui-file-upload');
  const botao = envio?.querySelector('button:not(:disabled)');
  expect(botao).toBeTruthy();
  expect(document.activeElement).toBe(botao);
  expect(botao?.classList.contains('hidden')).toBe(false);
  expect(botao?.getAttribute('type')).not.toBe('file');
}
function conferirDestinos(pagina: PaginaDeRetificacao, fase: 'iniciando' | 'confirmado'): void {
  const elemento = pagina.nativeElement as HTMLElement;
  const faltas = pagina.debugElement.injector.get(PublicacaoDaRetificacao).faltas();
  const linhas = elemento.querySelectorAll<HTMLButtonElement>('#resumo-das-faltas button');
  for (const [indice, falta] of faltas.entries()) {
    linhas[indice].click();
    conferirDestino(elemento, falta.campo, fase);
  }
}
function conferirDestino(
  elemento: HTMLElement,
  campo: string,
  fase: 'iniciando' | 'confirmado',
): void {
  const destinos: Record<string, string> = {
    '/etapas/0/inicio': 'retificacao-etapa-0-inicio',
    motivo: 'retificacao-motivo',
    'ato.orgao': 'retificacao-orgao',
    'ato.tipoAtoCodigo': 'retificacao-tipoAtoCodigo',
    'ato.serie': 'retificacao-serie',
    'ato.ano': 'retificacao-ano',
    'ato.dataDoAto': 'retificacao-dataDoAto',
    'ato.assinante': 'retificacao-assinante',
    'anexos[0].nome': 'retificacao-herdado-0',
  };
  if (campo === 'documentoEditalId')
    return conferirDestinoDeArquivo(elemento, 'retificacao-edital');
  if (campo === 'anexos[1].documentoId' || (campo === 'anexos[1].nome' && fase === 'iniciando'))
    return conferirDestinoDeArquivo(elemento, 'pub-anexos');
  const id = campo === 'anexos[1].nome' ? 'pub-anexo-nome-novo' : destinos[campo];
  expect(id, `Destino ausente para ${campo}`).toBeTruthy();
  expect(document.activeElement, campo).toBe(elemento.querySelector('#' + id));
}

const editalEmEnvio = {
  id: 'edital',
  nome: 'edital',
  nomeArquivo: 'edital.pdf',
  progress: 100,
  fase: 'iniciando' as const,
  documentoAPublicarId: 'edital',
};

function prepararEditalEmEnvio(pagina: PaginaDeRetificacao): void {
  const arquivos = pagina.debugElement.injector.get(PublicacaoDaRetificacao).arquivos;
  arquivos.edital.arquivos.set([editalEmEnvio]);
  pagina.detectChanges();
  (pagina.nativeElement as HTMLElement).querySelectorAll('button').forEach((botao) => {
    if (botao.textContent?.includes('Publicar retificação')) botao.click();
  });
  pagina.detectChanges();
}

describe('foco na página de retificação', () => {
  it('leva ao botão disponível do edital em envio', async () => {
    const pagina = await abrirPagina();
    prepararEditalEmEnvio(pagina);
    const elemento = pagina.nativeElement as HTMLElement;
    expect(
      elemento.querySelector('#retificacao-edital')?.closest('ui-file-upload')?.textContent,
    ).toContain('edital.pdf');
    [...elemento.querySelectorAll<HTMLButtonElement>('#resumo-das-faltas button')]
      .find((botao) => botao.textContent?.includes('Edital de retificação'))
      ?.click();
    conferirDestinoDeArquivo(elemento, 'retificacao-edital');
    TestBed.inject(HttpTestingController).verify();
    pagina.destroy();
    elemento.remove();
  });
  it.each(['iniciando', 'confirmado'] as const)(
    'leva cada falta ao campo exibido com anexo %s',
    async (fase) => {
      const pagina = await abrirPagina();
      prepararAnexos(pagina, fase);
      const elemento = pagina.nativeElement as HTMLElement;
      [...elemento.querySelectorAll('button')]
        .find((item) => item.textContent?.includes('Publicar retificação'))
        ?.click();
      pagina.detectChanges();
      conferirDestinos(pagina, fase);
      TestBed.inject(HttpTestingController).verify();
      pagina.destroy();
      elemento.remove();
    },
  );
});

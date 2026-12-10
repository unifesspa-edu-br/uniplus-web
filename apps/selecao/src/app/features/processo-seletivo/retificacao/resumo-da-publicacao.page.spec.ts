import { grupoDoAnexo } from './formulario-dos-anexos';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { beforeEach, describe, expect, it } from 'vitest';
import { dadosDoCampo } from './campos-da-retificacao';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { ResumoDaPublicacaoComponent } from './resumo-da-publicacao.component';
import { documentoDaVersao, provedoresDeLeitura } from './retificacao.testing';
import { AnexosDoEdital } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';
import { LeituraDosAnexosDaVersaoVigente } from './leitura-dos-anexos-da-versao-vigente';
import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { apiOk } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import { listarDatas } from './datas-da-retificacao';
import {
  PROCESSO_ID,
  comEtag,
  processoNaSituacao,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
  montarPagina,
  iniciarPagina,
} from './retificacao.testing';

@Component({
  standalone: true,
  imports: [ResumoDaPublicacaoComponent],
  template: `
    <input id="retificacao-etapa-0-inicio" />
    <textarea id="retificacao-motivo"></textarea>
    <input id="retificacao-orgao" />
    <ui-file-upload
      ><button type="button">Escolher edital</button
      ><input id="retificacao-edital" type="file" class="hidden"
    /></ui-file-upload>
    <ui-file-upload
      ><button type="button">Escolher anexos</button
      ><input id="pub-anexos" type="file" class="hidden"
    /></ui-file-upload>
    <input id="retificacao-herdado-0" />
    <input id="pub-anexo-nome-novo" />
    <sel-resumo-da-publicacao [faltas]="faltas()" [problema]="problema()" />
  `,
})
class TelaDeResumo {
  readonly faltas = signal([
    { campo: 'motivo', mensagem: 'Informe o motivo', mostraAntesDoEnvio: true },
  ]);
  readonly problema = signal<ProblemDetails | null>(null);
}

const documento = {
  ...documentoDaVersao('Processo'),
  etapas: [{ chave: 'etapa', nome: 'Etapa fictícia' }],
};
let fixture: ReturnType<typeof TestBed.createComponent<TelaDeResumo>>;
let arquivos: ArquivosDaRetificacao;
const tela = () => fixture.nativeElement as HTMLElement;

function conferirFoco(campo: string, identificador: string): void {
  fixture.componentInstance.faltas.set([
    { campo, mensagem: 'Confira o campo', mostraAntesDoEnvio: true },
  ]);
  fixture.detectChanges();
  const encontrado = tela().querySelector('#' + identificador);
  const destino = encontrado?.matches('input[type=file]')
    ? encontrado.closest('ui-file-upload')?.querySelector('button')
    : encontrado;
  expect(destino).not.toBeNull();
  tela().querySelector<HTMLButtonElement>('#resumo-das-faltas button')?.click();
  expect(document.activeElement).toBe(destino);
  tela().remove();
}

describe('resumo da publicação', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TelaDeResumo],
      providers: [
        ...provedoresDeLeitura,
        ArquivosDaRetificacao,
        AnexosDoEdital,
        LeituraDosAnexosDaVersaoVigente,
        {
          provide: PublicacaoDaRetificacao,
          useFactory: () => {
            arquivos = TestBed.inject(ArquivosDaRetificacao);
            return {
              edicao: { documento: () => documento },
              arquivos,
              nomeDoCampo: (campo: string) =>
                dadosDoCampo(campo, documento, arquivos)?.nome ?? null,
            };
          },
        },
      ],
    });
    fixture = TestBed.createComponent(TelaDeResumo);
    document.body.appendChild(tela());
    fixture.detectChanges();
  });

  it.each([
    ['/etapas/0/inicio', 'retificacao-etapa-0-inicio'],
    ['motivo', 'retificacao-motivo'],
    ['ato.orgao', 'retificacao-orgao'],
  ])('leva a falta de %s ao campo', conferirFoco);

  it('leva as faltas ao nome do anexo mantido e ao envio do anexo novo', () => {
    prepararAnexosDoResumo();
    conferirFoco('anexos[0].nome', 'retificacao-herdado-0');
    document.body.appendChild(tela());
    tela().querySelector('#pub-anexo-nome-novo')?.remove();
    conferirFoco('anexos[1].nome', 'pub-anexos');
  });

  it('usa a lista quando o envio não tem botão habilitado', () => {
    const envio = tela().querySelector('ui-file-upload');
    envio?.querySelector('button')?.setAttribute('disabled', '');
    const lista = document.createElement('div');
    lista.tabIndex = 0;
    envio?.appendChild(lista);
    fixture.componentInstance.faltas.set([
      { campo: 'documentoEditalId', mensagem: 'Envie o edital', mostraAntesDoEnvio: true },
    ]);
    fixture.detectChanges();
    tela().querySelector<HTMLButtonElement>('#resumo-das-faltas button')?.click();
    expect(document.activeElement).toBe(lista);
    tela().remove();
  });

  it('não quebra quando não há elemento para o campo', () => {
    fixture.componentInstance.faltas.set([
      { campo: 'desconhecido', mensagem: 'Confira', mostraAntesDoEnvio: true },
    ]);
    fixture.detectChanges();
    const linha = tela().querySelector<HTMLButtonElement>('#resumo-das-faltas button');
    expect(linha?.textContent).toContain('desconhecido');
    linha?.focus();
    linha?.click();
    expect(document.activeElement).toBe(linha);
    tela().remove();
  });

  it('mostra todas as regras reprovadas', () => {
    mostrarProblema({
      obrigatoriedadesReprovadas: [
        {
          regraCodigo: 'UM',
          descricaoHumana: 'Primeira regra',
          baseLegal: 'Lei primeira',
          motivo: 'Primeiro motivo',
        },
        {
          regraCodigo: 'DOIS',
          descricaoHumana: 'Segunda regra',
          baseLegal: 'Lei segunda',
          motivo: null,
        },
      ],
    });
    for (const texto of [
      'UM',
      'Primeira regra',
      'Lei primeira',
      'Primeiro motivo',
      'DOIS',
      'Segunda regra',
      'Lei segunda',
    ])
      expect(tela().textContent).toContain(texto);
    tela().remove();
  });

  it.each(['principal', 'lista'])('mostra ciclo novo no código %s', (origem) => {
    const codigo = 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado';
    mostrarProblema(
      origem === 'principal'
        ? { code: codigo, detail: 'Declare o ciclo.' }
        : { errors: [{ code: codigo, message: 'Declare o ciclo.' }] },
    );
    expect(tela().textContent).toContain('Declare o ciclo.');
    expect(tela().textContent).not.toContain('Esta tela ainda não declara ciclos novos');
    tela().remove();
  });

  it('identifica os anexos e mantém o campo desconhecido', () => {
    mostrarProblema({
      errors: [
        { field: 'anexos[0].nome', code: 'nome', message: 'Nome recusado' },
        { field: 'anexos[1].documentoId', code: 'documento', message: 'Documento recusado' },
        { field: 'campo.desconhecido', code: 'outro', message: 'Outra recusa' },
      ],
    });
    for (const texto of [
      'Nome do anexo',
      'Nome recusado',
      'Anexo',
      'Documento recusado',
      'campo.desconhecido',
      'Outra recusa',
    ])
      expect(tela().textContent).toContain(texto);
    tela().remove();
  });
});
function prepararAnexosDoResumo(): void {
  arquivos.formulario.controls.herdados.push(
    grupoDoAnexo({
      chave: 'anterior',
      nome: '',
      arquivo: 'anterior.pdf',
      formato: 'PDF',
      documentoAPublicarId: 'anterior',
    }),
  );
  arquivos.novos.arquivos.set([
    { id: 'novo', nome: '', nomeArquivo: 'novo.pdf', progress: 0, fase: 'iniciando' },
  ]);
}
function mostrarProblema(detalhes: object): void {
  fixture.componentInstance.problema.set({
    type: 'about:blank',
    traceId: '',
    title: 'Confira os dados',
    code: 'recusa',
    status: 422,
    ...detalhes,
  });
  fixture.detectChanges();
}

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

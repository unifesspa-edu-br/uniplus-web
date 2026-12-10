import { grupoDoAnexo } from './formulario-dos-anexos';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MENSAGEM_SEM_RESPOSTA, type ProblemDetails } from '@uniplus/shared-core/http';
import { beforeEach, describe, expect, it } from 'vitest';
import axe from 'axe-core';
import { dadosDoCampo } from './campos-da-retificacao';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { ResumoDaPublicacaoComponent } from './resumo-da-publicacao.component';
import { AnexosDoEdital } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';
import { LeituraDosAnexosDaVersaoVigente } from './leitura-dos-anexos-da-versao-vigente';
import { documentoDaVersao, provedoresDeLeitura } from './retificacao.testing';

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
              documentoDasRecusas: () => documento,
              recusasDasExigencias: () => [],
              arquivos,
              dadosDoCampo: (campo: string) =>
                dadosDoCampo(campo, documento, arquivos, {
                  tipos: [],
                  contexto: { fases: [], exigencias: [] },
                }),
              nomeDoCampo: (campo: string) =>
                dadosDoCampo(campo, documento, arquivos, {
                  tipos: [],
                  contexto: { fases: [], exigencias: [] },
                })?.nome ?? null,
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
    ['uniplus.client.unexpected_response', MENSAGEM_SEM_RESPOSTA],
    ['uniplus.selecao.recusa', 'Confira os dados'],
  ])('escolhe o texto da publicação: %s', (code, esperado) => {
    mostrarProblema({ code, status: 503 });
    expect(tela().querySelector('sel-falha-da-api')?.textContent).toContain(esperado);
    tela().remove();
  });

  it('nomeia o resumo focável sem região viva', () => {
    mostrarProblema({});
    const resumo = tela().querySelector('#resumo-da-falha') as HTMLElement;
    expect(resumo.getAttribute('role')).not.toBe('alert');
    expect(resumo.hasAttribute('aria-live')).toBe(false);
    expect(resumo.tabIndex).toBe(-1);
    expect(resumo.getAttribute('aria-labelledby')).toBeTruthy();
    expect(resumo.querySelector('#' + resumo.getAttribute('aria-labelledby'))).not.toBeNull();
    tela().remove();
  });

  it('associa ao resumo a descrição acessível da falha', async () => {
    mostrarProblema({ detail: 'Detalhe da falha' });
    const resumo = tela().querySelector('#resumo-da-falha') as HTMLElement;
    const descricao = resumo.querySelector('#' + resumo.getAttribute('aria-describedby'));
    expect(descricao).not.toBeNull();
    expect(descricao?.textContent).toContain('Confira os dados');
    expect(descricao?.textContent).toContain('Detalhe da falha');
    expect(resumo.querySelectorAll('#descricao-da-falha')).toHaveLength(1);
    expect(resumo.querySelector('[role="alert"], [aria-live]')).toBeNull();
    const resultado = await axe.run(resumo);
    expect(resultado.violations).toEqual([]);
    tela().remove();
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
    expect(tela().querySelector('#resumo-da-falha button')?.textContent).toContain(
      'Conferir Novos ciclos de recurso',
    );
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
    code: 'uniplus.selecao.recusa',
    status: 422,
    ...detalhes,
  });
  fixture.detectChanges();
}

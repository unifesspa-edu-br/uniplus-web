import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import * as leitura from '../../importacao-de-documento/leitura-do-documento-escolhido';
import { EscolhaDeDocumentoComponent } from '../../importacao-de-documento/escolha-de-documento.component';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { CarregarConfiguracaoPreparadaComponent } from './carregar-configuracao-preparada.component';
import { NomesDoArquivo } from './nomes-do-arquivo.service';

let lerDocumento: MockInstance<typeof leitura.lerDocumentoEscolhido>;
afterEach(() => lerDocumento.mockRestore());

const SUBSTITUI = 0;
const ACRESCENTA = 1;
const publicado = {
  ...baseDaRetificacao().documento,
  identificacao: { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' },
  etapas: [{ chave: 'publicada' }],
} as DocumentoDaConfiguracao;
const arquivos: Record<string, DocumentoDaConfiguracao> = {
  A: { ...publicado, etapas: [{ chave: 'do-arquivo-a' }] },
  B: { ...publicado, etapas: [{ chave: 'do-arquivo-b' }] },
};

describe('Dois arquivos escolhidos em seguida', () => {
  const concluir = new Map<string, () => void>();
  let edicao: RetificacaoEmEdicao;

  beforeEach(() => {
    concluir.clear();
    lerDocumento = vi.spyOn(leitura, 'lerDocumentoEscolhido');
    lerDocumento.mockImplementation(
      ({ name }) =>
        new Promise((resolver) =>
          concluir.set(name, () => resolver({ ok: true, texto: JSON.stringify(arquivos[name]) })),
        ),
    );
    TestBed.configureTestingModule({
      imports: [CarregarConfiguracaoPreparadaComponent],
      providers: [
        RetificacaoEmEdicao,
        { provide: NomesDoArquivo, useValue: { carregando: signal(true), erro: signal(null) } },
      ],
    });
    edicao = TestBed.inject(RetificacaoEmEdicao);
    edicao.abrir({ ...baseDaRetificacao(), documento: publicado });
  });

  function montar() {
    const tela = TestBed.createComponent(CarregarConfiguracaoPreparadaComponent);
    tela.detectChanges();
    const escolher = (botao: number, nome: string) => {
      const entrada = tela.debugElement
        .queryAll(By.directive(EscolhaDeDocumentoComponent))
        [botao].nativeElement.querySelector('input') as HTMLInputElement;
      Object.defineProperty(entrada, 'files', {
        value: [new File([''], nome)],
        configurable: true,
      });
      entrada.dispatchEvent(new Event('change'));
    };
    const terminar = async (nome: string) => {
      concluir.get(nome)?.();
      await Promise.resolve();
      tela.detectChanges();
    };
    return { tela, escolher, terminar };
  }

  const etapas = () => edicao.documento()?.etapas?.map(({ chave }) => chave);

  it.each([
    ['substitui e depois substitui', SUBSTITUI, SUBSTITUI, ['do-arquivo-b']],
    ['acrescenta e depois substitui', ACRESCENTA, SUBSTITUI, ['do-arquivo-b']],
    ['acrescenta e depois acrescenta', ACRESCENTA, ACRESCENTA, ['publicada', 'do-arquivo-b']],
    ['substitui e depois acrescenta', SUBSTITUI, ACRESCENTA, ['publicada', 'do-arquivo-b']],
  ])('%s: vale o segundo, nas duas ordens de conclusão', async (_caso, um, outro, esperadas) => {
    for (const ordem of ['AB', 'BA']) {
      edicao.abrir({ ...baseDaRetificacao(), documento: publicado });
      const { tela, escolher, terminar } = montar();
      escolher(um, 'A');
      escolher(outro, 'B');
      for (const nome of ordem) await terminar(nome);
      expect(etapas(), `ordem ${ordem}`).toEqual(esperadas);
      expect(edicao.arquivoCompleto()).toBe(outro === SUBSTITUI);
      expect(tela.nativeElement.textContent).not.toContain('mudou enquanto o arquivo era lido');
      tela.destroy();
    }
  });
});

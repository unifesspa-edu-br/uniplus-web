import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeFases } from '../../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { CatalogoDeUnidadesDoCadastro } from '../../wizard/passos/cronograma/catalogos/catalogo-de-unidades-do-cadastro.service';
import { AVISO_DO_ARQUIVO_RETIRADO } from '../exigencias/textos-das-exigencias';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { NomesDoArquivo } from './nomes-do-arquivo.service';
import { OpcoesDoResumo } from './opcoes-do-resumo.service';
import { ResumoDoArquivoComponent } from './resumo-do-arquivo.component';

const publicado = {
  ...baseDaRetificacao().documento,
  ordemDeRemanejamento: {},
  documentosExigidos: { exigencias: [{ chave: 'antiga', tipoDocumentoNome: 'CPF' }] },
} as unknown as DocumentoDaConfiguracao;
const arquivo = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  cronograma: {
    fases: [
      {
        chave: 'fase-nova',
        tipoFaseCodigo: 'HABILITACAO',
        bancasRequeridas: [{ chave: 'banca-nova', tipoBancaCodigo: 'BANCA_RECURSO' }],
      },
    ],
  },
  documentosExigidos: {
    exigencias: Array.from({ length: 11 }, (_, posicao) => ({
      chave: `documento-${posicao}`,
      tipoDocumentoCodigo: `TIPO_${posicao}`,
      faseChave: 'fase-nova',
    })),
  },
} as unknown as DocumentoDaConfiguracao;

describe('Resumo do arquivo', () => {
  const erro = signal<string | null>(null);
  const carregando = signal(false);
  const carregar = vi.fn();
  const leitura = { erro, carregando, carregar };
  let edicao: RetificacaoEmEdicao;

  beforeEach(() => {
    erro.set(null);
    carregando.set(false);
    carregar.mockClear();
    TestBed.configureTestingModule({
      providers: [
        RetificacaoEmEdicao,
        NomesDoArquivo,
        {
          provide: CatalogoDeUnidadesDoCadastro,
          useValue: { ...leitura, unidades: signal([]) },
        },
        { provide: CatalogoDasOpcoesDoRecurso, useValue: leitura },
        {
          provide: OpcoesDoResumo,
          useValue: {
            ...leitura,
            opcoes: signal([]),
            nomeDaRegra: ({ codigo }: { codigo: string }) => `Regra de exemplo ${codigo}`,
          },
        },
        {
          provide: CatalogoDeFases,
          useValue: { ...leitura, fases: signal([{ codigo: 'HABILITACAO', nome: 'Habilitação' }]) },
        },
        {
          provide: CatalogoDeBancas,
          useValue: {
            ...leitura,
            bancas: signal([{ codigo: { codigo: 'BANCA_RECURSO', rotulo: 'Banca de recurso' } }]),
          },
        },
        {
          provide: CatalogoDeDocumentos,
          useValue: { ...leitura, tiposDocumento: signal([{ codigo: 'TIPO_0', nome: 'RG' }]) },
        },
      ],
    });
    edicao = TestBed.inject(RetificacaoEmEdicao);
    edicao.abrir({ ...baseDaRetificacao(), documento: publicado });
  });

  function montar(documento = arquivo) {
    edicao.usarArquivoCompleto(documento);
    const fixture = TestBed.createComponent(ResumoDoArquivoComponent);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const listas = () =>
      [...tela.querySelectorAll('details')].map((lista) => ({
        titulo: lista.querySelector('summary')?.textContent,
        aberta: lista.open,
        itens: [...lista.querySelectorAll('li')].map((item) => item.textContent?.trim()),
      }));
    return { fixture, tela, listas };
  }

  it('mostra os nomes do cadastro, os totais e fecha só a lista longa', () => {
    const { tela, listas } = montar();
    const [fases, incluidos, retirados, bancas] = listas();
    expect(fases).toEqual({
      titulo: 'Incluídas: 1',
      aberta: true,
      itens: ['Habilitação: sem data definida'],
    });
    expect(incluidos.titulo).toBe('Incluídos: 11');
    expect(incluidos.aberta).toBe(false);
    expect(incluidos.itens).toHaveLength(11);
    expect(incluidos.itens[0]).toBe('RG — fase Habilitação');
    expect(retirados.itens).toEqual(['CPF — fase sem nome informado']);
    expect(bancas.itens).toEqual([
      'Banca de recurso, fase Habilitação Modalidades atendidas: todas',
    ]);
    expect(tela.textContent).toContain(AVISO_DO_ARQUIVO_RETIRADO);
    expect(tela.textContent).toContain('Ordem de remanejamento');
    expect(tela.textContent).not.toMatch(/fase-nova|banca-nova|documento-\d|TIPO_|HABILITACAO/);
  });

  it('espera os nomes antes de mostrar as listas', () => {
    carregando.set(true);
    const { fixture, tela, listas } = montar();
    expect(listas()).toEqual([]);
    expect(tela.textContent).toContain('Carregando os nomes das fases, das bancas');
    carregando.set(false);
    fixture.detectChanges();
    expect(listas()).toHaveLength(4);
  });

  it('avisa quando os nomes não chegam, mantém as listas e permite tentar de novo', () => {
    erro.set('Serviço indisponível.');
    const { tela, listas } = montar();
    expect(tela.textContent).toContain('Não foi possível carregar todos os nomes deste resumo');
    expect(listas()).toHaveLength(4);
    tela.querySelector<HTMLButtonElement>('ui-falha-de-leitura button')?.click();
    expect(carregar).toHaveBeenCalledTimes(6);
  });

  it('diz para que servem as regras de comprovação antes de listá-las, e só quando elas mudam', () => {
    const frase = 'Cada regra diz como os documentos exigidos são combinados';
    const textoCom = (regrasDeComprovacao: object[]) => {
      const documentosExigidos = { ...arquivo.documentosExigidos, regrasDeComprovacao };
      edicao.usarArquivoCompleto({ ...arquivo, documentosExigidos } as DocumentoDaConfiguracao);
      const tela = TestBed.createComponent(ResumoDoArquivoComponent);
      tela.detectChanges();
      return (tela.nativeElement as HTMLElement).textContent ?? '';
    };
    const texto = textoCom([{ forma: 'DOCUMENTO', exigenciaChave: 'documento-0' }]);

    expect(texto).toMatch(new RegExp(`Regras de comprovação\\s*${frase}[^]*Incluídas: 1`));
    expect(textoCom([])).not.toContain(frase);
  });

  it('diz que a ordem de remanejamento passa ao preenchimento das vagas, sem a dar por ausente', () => {
    const frase = 'A ordem de remanejamento passa a fazer parte do preenchimento das vagas.';
    const { tela } = montar({
      ...arquivo,
      identificacao: publicado.identificacao,
      preenchimentoDasVagas: {},
    } as DocumentoDaConfiguracao);
    expect(tela.textContent).toContain(frase);
    expect(tela.textContent).not.toContain('Elas ficam fora da nova versão');
    const semPreenchimento = montar().tela.textContent;
    expect(semPreenchimento).not.toContain(frase);
    expect(semPreenchimento).toContain('Ordem de remanejamento');
  });

  it('mostra a ordem de ocupação do arquivo com código e nome, só quando ela muda', () => {
    const distribuicaoVagas = [{ modalidades: [{ codigo: 'AC', nome: 'Ampla concorrência' }] }];
    const preenchimentoDasVagas = { ordemDeOcupacao: ['AC', 'NOVA'] };
    const comOrdem = { ...arquivo, preenchimentoDasVagas } as unknown as DocumentoDaConfiguracao;
    const abrir = (dados: object) =>
      edicao.abrir({
        ...baseDaRetificacao(),
        documento: {
          ...publicado,
          distribuicaoVagas,
          ...dados,
        } as unknown as DocumentoDaConfiguracao,
      });
    const nomesDaOrdem = () =>
      [...montar(comOrdem).tela.querySelectorAll('ol li')].map((item) => item.textContent?.trim());

    abrir({});
    expect(nomesDaOrdem()).toEqual(['AC — Ampla concorrência', 'NOVA']);
    abrir({ preenchimentoDasVagas });
    expect(nomesDaOrdem()).toEqual([]);
  });

  it('diz que nada entra nem sai quando o arquivo repete a versão publicada', () => {
    const { tela, listas } = montar(structuredClone(publicado));
    expect(listas()).toEqual([]);
    expect(tela.textContent).toContain('O arquivo não inclui nem retira fases');
    expect(tela.textContent).not.toContain(AVISO_DO_ARQUIVO_RETIRADO);
  });
});

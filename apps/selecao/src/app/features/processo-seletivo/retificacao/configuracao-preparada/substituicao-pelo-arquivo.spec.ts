import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { EscolhaDeDocumentoComponent } from '../../importacao-de-documento/escolha-de-documento.component';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDeUnidadesDoCadastro } from '../../wizard/passos/cronograma/catalogos/catalogo-de-unidades-do-cadastro.service';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeFases } from '../../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { NomesDoArquivo } from './nomes-do-arquivo.service';
import { OpcoesDoResumo } from './opcoes-do-resumo.service';
import { CarregarConfiguracaoPreparadaComponent } from './carregar-configuracao-preparada.component';

const arquivo: DocumentoDaConfiguracao = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  identificacao: { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' },
  etapas: [{ chave: 'do-arquivo' }],
};
const leituraConcluida = { erro: signal(null), carregando: signal(false) };
const publicado = {
  ...arquivo,
  versao: 3,
  ordemDeRemanejamento: {},
  etapas: [{ chave: 'publicada' }],
} as DocumentoDaConfiguracao;

describe('Substituição da configuração pelo arquivo', () => {
  let edicao: RetificacaoEmEdicao;
  const aplicado = vi.fn();

  beforeEach(() => {
    aplicado.mockClear();
    TestBed.configureTestingModule({
      imports: [CarregarConfiguracaoPreparadaComponent],
      providers: [
        RetificacaoEmEdicao,
        NomesDoArquivo,
        { provide: CatalogoDasOpcoesDoRecurso, useValue: leituraConcluida },
        { provide: OpcoesDoResumo, useValue: { ...leituraConcluida, opcoes: signal([]) } },
        { provide: CatalogoDeFases, useValue: { ...leituraConcluida, fases: signal([]) } },
        {
          provide: CatalogoDeUnidadesDoCadastro,
          useValue: { ...leituraConcluida, unidades: signal([]) },
        },
        { provide: CatalogoDeBancas, useValue: { ...leituraConcluida, bancas: signal([]) } },
        {
          provide: CatalogoDeDocumentos,
          useValue: { ...leituraConcluida, tiposDocumento: signal([]) },
        },
      ],
    });
    edicao = TestBed.inject(RetificacaoEmEdicao);
    edicao.abrir({ ...baseDaRetificacao(), documento: publicado });
  });

  function montar(haAlteracoes = false) {
    const fixture = TestBed.createComponent(CarregarConfiguracaoPreparadaComponent);
    fixture.componentRef.setInput('haAlteracoes', haAlteracoes);
    fixture.componentInstance.arquivoAplicado.subscribe(aplicado);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const opcoes = () =>
      fixture.debugElement
        .queryAll(By.directive(EscolhaDeDocumentoComponent))
        .map((elemento) => elemento.componentInstance as EscolhaDeDocumentoComponent);
    const carregar = (texto: string) => {
      const escolha = opcoes()[0];
      escolha.iniciada.emit();
      escolha.lido.emit(texto);
      fixture.detectChanges();
    };
    const clicar = (acao: 'confirm' | 'cancel' | 'close') => {
      tela.querySelector<HTMLElement>(`[data-testid="confirm-dialog-${acao}"]`)?.click();
      fixture.detectChanges();
    };
    const dialogoAberto = () => tela.querySelector('dialog')?.hasAttribute('open') ?? false;
    return { fixture, tela, opcoes, carregar, clicar, dialogoAberto };
  }

  it('usa o arquivo sem perguntar quando não há alteração na tela', () => {
    const { tela, opcoes, carregar, dialogoAberto } = montar();
    expect(opcoes().map((opcao) => opcao.rotulo())).toEqual([
      'Escolher arquivo que substitui tudo',
      'Escolher arquivo que só acrescenta',
    ]);

    carregar(JSON.stringify(arquivo));

    expect(dialogoAberto()).toBe(false);
    expect(edicao.documento()).toEqual(arquivo);
    expect(aplicado).toHaveBeenCalledOnce();
    expect(document.activeElement?.id).toBe('titulo-do-arquivo-em-uso');
    expect(tela.textContent).toContain('A configuração do arquivo está em uso');
    expect(opcoes().map((opcao) => opcao.rotulo())).toEqual([
      'Escolher arquivo que substitui tudo',
    ]);
  });

  it('avisa os blocos publicados que o arquivo não traz, sem recusar', () => {
    const { tela, carregar } = montar();
    carregar(JSON.stringify(arquivo));
    const blocos = [...tela.querySelectorAll('.resumo-do-arquivo > ul li')].map((item) =>
      item.textContent?.trim(),
    );
    expect(blocos).toEqual(['Ordem de remanejamento']);
  });

  it('pede confirmação quando há alteração na tela, e só então usa o arquivo', () => {
    edicao.aplicar((documento) => ({ ...documento, etapas: [{ chave: 'da-tela' }] }));
    const { carregar, clicar, dialogoAberto } = montar(true);

    carregar(JSON.stringify(arquivo));
    expect(dialogoAberto()).toBe(true);
    expect(edicao.documento()?.etapas).toEqual([{ chave: 'da-tela' }]);
    expect(aplicado).not.toHaveBeenCalled();

    clicar('confirm');
    expect(dialogoAberto()).toBe(false);
    expect(edicao.documento()).toEqual(arquivo);
    expect(aplicado).toHaveBeenCalledOnce();
    expect(document.activeElement?.id).toBe('titulo-do-arquivo-em-uso');
  });

  it.each(['cancel', 'close'] as const)('preserva a edição ao sair da pergunta: %s', (acao) => {
    edicao.aplicar((documento) => ({ ...documento, etapas: [{ chave: 'da-tela' }] }));
    const antes = edicao.documento();
    const { carregar, clicar, dialogoAberto } = montar(true);

    carregar(JSON.stringify(arquivo));
    clicar(acao);

    expect(dialogoAberto()).toBe(false);
    expect(edicao.documento()).toBe(antes);
    expect(edicao.arquivoCompleto()).toBe(false);
    expect(aplicado).not.toHaveBeenCalled();
    expect(document.activeElement?.textContent).toContain('Escolher arquivo que substitui tudo');
  });

  it('não pergunta de novo ao trocar um arquivo por outro', () => {
    const { carregar, dialogoAberto } = montar(true);
    edicao.usarArquivoCompleto(arquivo);
    const corrigido = { ...arquivo, etapas: [{ chave: 'corrigida' }] };
    carregar(JSON.stringify(corrigido));
    expect(dialogoAberto()).toBe(false);
    expect(edicao.documento()).toEqual(corrigido);
  });

  it('mostra todas as recusas, com foco, e não muda a edição nem pergunta', () => {
    const { tela, carregar, dialogoAberto } = montar(true);
    const antes = edicao.documento();
    carregar(
      JSON.stringify({
        ...arquivo,
        versaoFormato: 2,
        identificacao: {},
        etapas: [{ chave: 'a' }, { chave: 'a' }],
      }),
    );
    expect(dialogoAberto()).toBe(false);
    expect([...tela.querySelectorAll('li')]).toHaveLength(3);
    expect(tela.textContent).toContain('Não foi possível carregar a configuração');
    expect(document.activeElement?.textContent).toContain('etapa com a chave “a”');
    expect(edicao.documento()).toBe(antes);
    expect(aplicado).not.toHaveBeenCalled();
  });

  it('mantém o arquivo em uso quando o seguinte é recusado', () => {
    const { tela, carregar } = montar();
    carregar(JSON.stringify(arquivo));
    carregar(JSON.stringify({ ...arquivo, versaoFormato: 2 }));
    expect(edicao.documento()).toEqual(arquivo);
    expect(tela.textContent).toContain('A configuração do arquivo está em uso');
    expect(tela.textContent).toContain('O formato do arquivo não é aceito');
  });

  it('recusa o texto que não é JSON', () => {
    const { tela, carregar } = montar();
    carregar('{');
    expect(tela.textContent).toContain('Não foi possível ler o arquivo JSON');
    expect(edicao.arquivoCompleto()).toBe(false);
  });

  it('não usa o arquivo quando a versão trocou durante a leitura', () => {
    const { fixture, tela, opcoes } = montar();
    const escolha = opcoes()[0];
    escolha.iniciada.emit();
    edicao.abrir({ ...baseDaRetificacao(), versao: 4, etag: '"v4"', documento: publicado });
    fixture.detectChanges();
    escolha.lido.emit(JSON.stringify(arquivo));
    fixture.detectChanges();
    expect(edicao.arquivoCompleto()).toBe(false);
    expect(tela.textContent).toContain('mudou enquanto o arquivo era lido');
  });
});

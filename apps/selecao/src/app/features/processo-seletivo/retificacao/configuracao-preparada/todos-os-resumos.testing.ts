import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../wizard/passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDeAtos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-atos.service';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeFases } from '../../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { ResumoDasBancasAlteradasComponent } from '../bancas/resumo-das-bancas-alteradas.component';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao, provedoresDaPagina } from '../retificacao.testing';
import { ResumoDasDatasAlteradasComponent } from '../resumo-das-datas-alteradas.component';
import { catalogosDosNomes } from './catalogos-dos-nomes.testing';
import {
  documentoComTodosOsCampos,
  comOutroValor,
  valorDoCampoNoDocumento,
  type CampoDoContrato,
} from './documento-de-exemplo.testing';
import { NomesDoArquivo } from './nomes-do-arquivo.service';
import { OpcoesDoResumo } from './opcoes-do-resumo.service';
import { ResumoDoArquivoComponent } from './resumo-do-arquivo.component';

@Component({
  selector: 'sel-todos-os-resumos',
  imports: [
    ResumoDoArquivoComponent,
    ResumoDasBancasAlteradasComponent,
    ResumoDasDatasAlteradasComponent,
  ],
  template: `
    <sel-resumo-do-arquivo />
    <sel-resumo-das-bancas-alteradas />
    <sel-resumo-das-datas-alteradas />
  `,
})
class TodosOsResumosComponent {}

/** Dizem qual é o leiaute do arquivo, e não o que ele configura; a carga recusa outro valor. */
export const DO_LEIAUTE = ['formato', 'versaoFormato'];

const { valor, campos } = documentoComTodosOsCampos();
const completo = valor as DocumentoDaConfiguracao;

/** Os campos editáveis do contrato. */
export const daConfiguracao = campos.filter(
  ({ caminho }) => !DO_LEIAUTE.includes(String(caminho[0])),
);

const CAMPOS_POR_GRUPO = 40;

/** Os campos de cada bloco em grupos pequenos, para que cada teste caiba no tempo limite. */
export const gruposDeCampos = [
  ...new Set(daConfiguracao.map(({ caminho }) => String(caminho[0]))),
].flatMap((bloco) => {
  const doBloco = daConfiguracao.filter(({ caminho }) => caminho[0] === bloco);
  return Array.from({ length: Math.ceil(doBloco.length / CAMPOS_POR_GRUPO) }, (_, indice) => ({
    bloco,
    grupo: indice + 1,
    campos: doBloco.slice(indice * CAMPOS_POR_GRUPO, (indice + 1) * CAMPOS_POR_GRUPO),
  }));
});

const formaDaSessao = daConfiguracao.filter(
  ({ caminho }) => caminho.at(-1) === 'forma' && caminho.at(-2) === 'formaDaSessao',
);

/** Os dois documentos que o contrato aceita: o preenchimento e a ordem de remanejamento não vêm juntos. */
export const publicados: readonly DocumentoDaConfiguracao[] = [
  { ...completo, ordemDeRemanejamento: undefined },
  { ...formaDaSessao.reduce(comOutroValor, completo), preenchimentoDasVagas: undefined },
];

export const temOCampo = (campo: CampoDoContrato) => (documento: DocumentoDaConfiguracao) =>
  valorDoCampoNoDocumento(documento, campo) !== undefined;

/** Monta os três resumos da tela e devolve a leitura do texto deles para cada par de documentos. */
export function montarOsResumos() {
  TestBed.configureTestingModule({ providers: [...provedores(), CatalogoDeAtos] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  TestBed.inject(NomesDoArquivo).carregar();
  return leituraDaTela(edicao);
}

function provedores() {
  return [
    ...provedoresDaPagina(),
    RetificacaoEmEdicao,
    NomesDoArquivo,
    OpcoesDoResumo,
    CatalogoDasConsequenciasDeIndeferimento,
    CatalogoDasOpcoesDoRecurso,
    CatalogoDasRegrasDoPreenchimento,
    CatalogoDeBancas,
    CatalogoDeDocumentos,
    CatalogoDeFases,
    ...catalogosDosNomes(),
  ];
}

function leituraDaTela(edicao: RetificacaoEmEdicao) {
  const tela = TestBed.createComponent(TodosOsResumosComponent);
  return (publicado: DocumentoDaConfiguracao, arquivo: DocumentoDaConfiguracao): string => {
    edicao.abrir({ ...baseDaRetificacao(), documento: publicado });
    edicao.usarArquivoCompleto(arquivo);
    tela.detectChanges();
    return (tela.nativeElement as HTMLElement).textContent ?? '';
  };
}

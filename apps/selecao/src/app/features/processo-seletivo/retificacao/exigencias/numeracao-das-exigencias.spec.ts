import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { ArquivosDaRetificacao } from '../arquivos-da-retificacao';
import { dadosDoCampo } from '../campos-da-retificacao';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { retirarExigencia } from './alteracoes-das-exigencias';
import { ListaDasExigenciasDaFaseComponent } from './lista-das-exigencias-da-fase.component';
import { ResumoDasExigenciasAlteradasComponent } from './resumo-das-exigencias-alteradas.component';

const fase = {
  chave: 'fase',
  tipoFaseCodigo: 'INSCRICAO',
  tipoFaseNome: 'Inscrição',
  noMesmoMomentoDaAnterior: false,
};
const primeiro = {
  chave: 'primeiro',
  faseChave: 'fase',
  tipoDocumentoCodigo: 'DOC',
  tipoDocumentoNome: 'DOC',
  obrigatorio: true,
};
const segundo = { ...primeiro, chave: 'segundo' };

describe('numeração das exigências', () => {
  it.each(['retirada', 'nova e restaurada'])(
    'mantém linha, resumo e recusa iguais: %s',
    (situacao) => {
      TestBed.configureTestingModule({
        imports: [ListaDasExigenciasDaFaseComponent, ResumoDasExigenciasAlteradasComponent],
        providers: [
          RetificacaoEmEdicao,
          { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: signal(true) } },
          { provide: CatalogoDeDocumentos, useValue: { tiposDocumento: signal([]) } },
        ],
      });
      const edicao = TestBed.inject(RetificacaoEmEdicao);
      const base = baseDaRetificacao();
      const publicadas = situacao === 'retirada' ? [primeiro, segundo] : [];
      edicao.abrir({
        ...base,
        documento: {
          ...base.documento,
          cronograma: { fases: [fase] },
          documentosExigidos: { exigencias: publicadas },
        },
      });
      if (situacao === 'retirada')
        edicao.alterarExigencias((atuais) => retirarExigencia(atuais, primeiro.chave));
      else {
        edicao.registrarExigenciasRetiradasAntes([segundo]);
        edicao.alterarExigencias((atuais) => ({
          ...atuais,
          restauracoes: [{ exigencias: [segundo], regras: [] }],
          novas: { ...atuais.novas, exigencias: [primeiro] },
        }));
      }
      const lista = TestBed.createComponent(ListaDasExigenciasDaFaseComponent);
      lista.componentRef.setInput('fase', fase);
      lista.componentRef.setInput('tipos', []);
      lista.componentRef.setInput(
        'retiradasAntes',
        situacao === 'retirada'
          ? []
          : [{ restauracao: { exigencias: [segundo], regras: [] }, voltaForaDoGrupo: false }],
      );
      lista.detectChanges();
      const resumo = TestBed.createComponent(ResumoDasExigenciasAlteradasComponent);
      resumo.detectChanges();
      const documento = documentoParaRecusa(edicao, situacao);
      const indice = indiceDoPrimeiro(documento);
      const campo = `/documentosExigidos/exigencias/${indice}/obrigatorio`;
      const nome =
        situacao === 'retirada'
          ? 'DOC (1º de 2) — fase Inscrição'
          : 'DOC (2º de 2) — fase Inscrição';
      const recusa = dadosDoCampo(campo, documento, {} as ArquivosDaRetificacao, {
        contexto: edicao.contextoDoNomeDasExigencias(),
        tipos: [],
      });
      expect(
        (lista.nativeElement as HTMLElement)
          .querySelector(`[id="retificacao-exigencia-primeiro"]`)
          ?.getAttribute('aria-label'),
      ).toBe(nome);
      expect((resumo.nativeElement as HTMLElement).textContent).toContain(nome);
      expect(recusa?.nome).toContain(nome);
    },
  );
});

function documentoParaRecusa(edicao: RetificacaoEmEdicao, situacao: string) {
  const documento = situacao === 'retirada' ? edicao.base()?.documento : edicao.documento();
  if (!documento) throw new Error('Documento de teste ausente');
  return documento;
}

function indiceDoPrimeiro(
  documento: import('@uniplus/shared-data/selecao').DocumentoDaConfiguracao,
) {
  return (documento.documentosExigidos?.exigencias ?? []).findIndex(
    (item) => item.chave === primeiro.chave,
  );
}

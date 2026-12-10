import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { dadosDoCampo } from '../campos-da-retificacao';
import { ArquivosDaRetificacao } from '../arquivos-da-retificacao';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { ListaDasExigenciasDaFaseComponent } from './lista-das-exigencias-da-fase.component';
import { recusasPorExigencia } from './recusas-por-exigencia';

const fase = { chave: 'fase', tipoFaseCodigo: 'INSCRICAO', noMesmoMomentoDaAnterior: false };
const exigencia = {
  chave: 'documento',
  faseChave: 'fase',
  tipoDocumentoCodigo: 'DOC',
  obrigatorio: true,
};
const campo = '/documentosExigidos/exigencias/0/formatosPermitidos/lista/0/formato';
const mensagem = 'Mensagem livre fictícia da API';
const codigos = ['fase_concluida_alterada', 'alteracao_ainda_nao_aceita'];

function recusa(codigo: string, ponteiro = campo) {
  return {
    campo: ponteiro,
    codigo: `uniplus.selecao.retificacao.${codigo}`,
    mensagem,
    pagina: null,
    ordem: 0,
    identificadores: [],
  };
}

describe('identificação de recusas de documentos', () => {
  it.each(codigos)('usa mensagem da API para %s em todos os ponteiros', (codigo) => {
    for (const ponteiro of [
      campo,
      '/documentosExigidos/exigencias',
      '/documentosExigidos/regrasDeComprovacao/0',
    ]) {
      const [item] = recusasPorExigencia([recusa(codigo, ponteiro)], null, 'Confira');
      expect(item.recusa.mensagem).toBe(mensagem);
    }
  });
  it('mostra o campo junto à recusa no destino de foco', () => {
    TestBed.configureTestingModule({
      imports: [ListaDasExigenciasDaFaseComponent],
      providers: [
        RetificacaoEmEdicao,
        { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: signal(true) } },
      ],
    });
    const edicao = TestBed.inject(RetificacaoEmEdicao);
    const base = baseDaRetificacao();
    const documento = {
      ...base.documento,
      cronograma: { fases: [fase] },
      documentosExigidos: { exigencias: [exigencia] },
    };
    edicao.abrir({ ...base, documento });
    const tela = TestBed.createComponent(ListaDasExigenciasDaFaseComponent);
    tela.componentRef.setInput('fase', fase);
    tela.componentRef.setInput('tipos', []);
    tela.componentRef.setInput('retiradasAntes', []);
    tela.componentRef.setInput(
      'recusasRecebidas',
      recusasPorExigencia([recusa(codigos[0])], documento, 'Confira'),
    );
    tela.detectChanges();
    const dados = dadosDoCampo(campo, documento, {} as ArquivosDaRetificacao, {
      tipos: [],
      contexto: { fases: [fase], exigencias: [exigencia] },
    });
    expect(dados?.nome).toContain('formatos permitidos');
    const destino = tela.nativeElement.querySelector(`#${dados?.id}`) as HTMLElement;
    destino.focus();
    expect(document.activeElement).toBe(destino);
    expect(destino.textContent).toContain('formatos permitidos');
    expect(destino.getAttribute('aria-label')).toContain('formatos permitidos');
    expect(destino.textContent).toContain(mensagem);
  });
});

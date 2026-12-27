import { TestBed } from '@angular/core/testing';
import { ResultadoDoDocumentoCodigo, SentidoDoMotivoCodigo } from '@uniplus/shared-data/selecao';

import { AberturaDoArquivo } from './abertura-do-arquivo';
import { DecisoesDosDocumentos } from './decisoes-dos-documentos';
import type { DocumentoADecidir } from './documento-a-decidir';
import { DocumentosPorSituacaoComponent } from './documentos-por-situacao.component';

function documento(itemId: string, exigencia: string): DocumentoADecidir {
  return {
    itemId,
    exigencia,
    titulo: exigencia,
    pessoa: null,
    entrega: 'Entregue',
    semAcesso: false,
    datasQuandoAceito: ['dataDeEmissao'],
    arquivos: [],
    cpfDoDono: null,
    dadosComprovados: [],
  };
}

function decisoesDeDoisDocumentos(): DecisoesDosDocumentos {
  const decisoes = new DecisoesDosDocumentos();
  decisoes.receber(
    [documento('a', 'Histórico escolar'), documento('b', 'Comprovante de residência')],
    [
      {
        motivoDeDecisaoId: 'ilegivel',
        descricao: 'Documento ilegível',
        sentido: { codigo: SentidoDoMotivoCodigo.DESFAVORAVEL },
      },
    ],
  );
  return decisoes;
}

function naoAceitar(decisoes: DecisoesDosDocumentos, itemId: string): void {
  decisoes.campos.controls[itemId].patchValue({ resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO });
}

describe('DecisoesDosDocumentos', () => {
  it('cobra a decisão de cada documento e o motivo e o texto do não aceito', () => {
    const decisoes = decisoesDeDoisDocumentos();
    naoAceitar(decisoes, 'b');

    expect(decisoes.erros()).toEqual({
      a: { resultado: 'Decida se o documento é aceito ou não aceito.' },
      b: { motivoId: 'Escolha o motivo.', texto: 'Escreva o texto.' },
    });
  });

  it('manda no pedido só os documentos decididos, com a data pedida do aceito', () => {
    const decisoes = decisoesDeDoisDocumentos();
    decisoes.campos.controls['b'].patchValue({
      resultado: ResultadoDoDocumentoCodigo.ACEITO,
      dataDeEmissao: '2026-05-10',
    });

    expect(decisoes.itensDoPedido()).toEqual([
      {
        itemId: 'b',
        resultado: ResultadoDoDocumentoCodigo.ACEITO,
        motivoId: null,
        texto: null,
        itensDoEdital: [],
        dataDeEmissao: '2026-05-10',
      },
    ]);
  });

  it('põe a recusa no campo do documento e devolve a que não tem campo em tela', () => {
    const decisoes = decisoesDeDoisDocumentos();
    naoAceitar(decisoes, 'a');
    const doTexto = { field: 'itens[0].texto', code: 'texto', message: 'Texto recusado.' };
    const daData = { field: 'itens[0].dataDeEmissao', code: 'data', message: 'Data recusada.' };

    const recusas = decisoes.recusas([doTexto, daData], decisoes.itensDoPedido());

    expect(recusas).toEqual({ erros: { a: { texto: 'Texto recusado.' } }, restantes: [daData] });
  });

  it('mostra os documentos agrupados por situação só com o que recebe', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AberturaDoArquivo, useValue: { abrindo: () => null, recusa: () => null } },
      ],
    });
    const decisoes = decisoesDeDoisDocumentos();
    naoAceitar(decisoes, 'b');
    const fixture = TestBed.createComponent(DocumentosPorSituacaoComponent);
    fixture.componentRef.setInput('decisoes', decisoes);
    fixture.componentRef.setInput('erros', {});
    fixture.detectChanges();

    const tela = fixture.nativeElement as HTMLElement;
    const titulos = [...tela.querySelectorAll('h3, h5')].map((titulo) =>
      titulo.textContent?.trim(),
    );
    expect(titulos).toEqual([
      'Ainda não analisados (1)',
      'Histórico escolar',
      'Aceitos (0)',
      'Não aceitos (1)',
      'Comprovante de residência',
    ]);
  });
});

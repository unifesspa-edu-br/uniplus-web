import { TestBed } from '@angular/core/testing';
import { EMPTY } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { AberturaDoArquivo } from '../../comum-das-bancas/abertura-do-arquivo';
import { OrigemDosArquivos } from '../../comum-das-bancas/origem-dos-arquivos';
import { ResultadoContestadoComponent } from './resultado-contestado.component';

describe('ResultadoContestadoComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AberturaDoArquivo,
        {
          provide: OrigemDosArquivos,
          useValue: { acesso: () => EMPTY, retirouPelaRecusa: () => false },
        },
      ],
    });
  });

  const criar = (resultado: object) => {
    const fixture = TestBed.createComponent(ResultadoContestadoComponent);
    fixture.componentRef.setInput('resultado', resultado);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it.each(['Parecer', 'Sem parecer', 'Sem envio', 'Sem cálculo'])(
    'mostra a situação recebida: %s',
    (situacao) => {
      const tela = criar({ situacao, itensDoEdital: [], documentos: [] });
      expect(tela.textContent).toContain(situacao);
      expect(tela.textContent).not.toContain('Motivo');
      expect(tela.textContent).not.toContain('Documentos da análise');
      expect(tela.textContent).not.toContain('Cursos');
    },
  );

  it('mostra resultado, itens e documentos com justificativas como texto', () => {
    const tela = criar({
      situacao: 'Parecer',
      resultado: 'Deferido',
      motivo: 'Motivo geral',
      justificativa: 'Primeiro\n\n<script>Segundo</script>',
      itensDoEdital: ['2.1'],
      documentos: [
        {
          exigencia: 'Declaração',
          pessoa: 'Pessoa fictícia',
          resultado: 'Aceito',
          motivo: 'Motivo do documento',
          justificativa: 'Linha um\n\nLinha dois',
          arquivos: [{ arquivoId: 'arquivo', rotulo: 'arquivo.pdf' }],
        },
      ],
    });
    for (const valor of [
      'Deferido',
      'Motivo geral',
      '2.1',
      'Declaração',
      'Pessoa fictícia',
      'Aceito',
      'Motivo do documento',
      'arquivo.pdf',
    ])
      expect(tela.textContent).toContain(valor);
    const textos = tela.querySelectorAll('.texto');
    expect(textos[0].textContent).toBe('Primeiro\n\n<script>Segundo</script>');
    expect(textos[1].textContent).toBe('Linha um\n\nLinha dois');
    expect(tela.querySelector('script, a')).toBeNull();
  });

  it('mostra os dados dos cursos e das edições recebidas', () => {
    const tela = criar({
      situacao: 'Sem parecer',
      itensDoEdital: [],
      documentos: [],
      cursos: [
        {
          opcao: 1,
          nome: 'Curso fictício',
          eliminada: false,
          posicao: 0,
          notaFinal: 700,
          notaSemAcrescimo: 650,
          acrescimoAplicado: true,
          situacao: { rotulo: 'Classificada' },
          modalidades: [{ nome: 'Modalidade A' }],
          vaga: {
            modalidadeDaVaga: { nome: 'Modalidade A' },
            modalidadeUtilizada: { nome: 'Modalidade B' },
            remanejada: true,
          },
          colocacoesNaListaDeEspera: [{ modalidade: { nome: 'Modalidade C' }, colocacao: 3 }],
          desempate: { rotulo: 'Critério', area: { rotulo: 'Redação' } },
          empateSemCriterio: 2,
          causas: [
            {
              edicao: '2023',
              zeroPorAusencia: true,
              causas: [{ rotulo: 'Causa', descricao: 'Descrição' }],
            },
          ],
          edicoes: [
            {
              edicao: '2024',
              situacao: { rotulo: 'Comparada' },
              valor: 700,
              valorSemAcrescimo: 650,
              usada: true,
              motivoDaEscolha: { rotulo: 'Maior nota' },
              areaDoDesempate: { rotulo: 'Redação' },
              zeroPorAusencia: false,
              notasDasAreas: [{ area: { rotulo: 'Linguagens' }, nota: 600.25, presente: true }],
              causas: [],
            },
          ],
        },
      ],
    });
    for (const valor of [
      'Curso fictício',
      '700',
      '650',
      'Classificada',
      'Modalidade A',
      'Modalidade B',
      'Modalidade C',
      'Critério',
      'Redação',
      'Causa',
      'Descrição',
      '2023',
      '2024',
      'Comparada',
      'Maior nota',
      'Linguagens',
      '600,25',
      'Presente',
    ])
      expect(tela.textContent).toContain(valor);
    expect(tela.textContent).toContain('Posição0');
  });
});

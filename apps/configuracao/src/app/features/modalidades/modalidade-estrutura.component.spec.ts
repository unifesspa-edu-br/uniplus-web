import { TestBed } from '@angular/core/testing';
import {
  AcaoQuandoIndeferidoCodigo,
  dadoComOperadores,
  OperadorCodigo,
  type ModalidadeDto,
} from '@uniplus/shared-data/configuracao';
import { valorDeTeste } from '../../shared/contrato/valor-de-teste.testing';
import { CATALOGO } from './catalogo-de-dados.fixture';
import { modalidade } from './modalidades-de-teste.testing';
import { REGRAS } from './modalidades-tabela.testing';
import { ModalidadeEstruturaComponent } from './modalidade-estrutura.component';

function montar(valor: ModalidadeDto) {
  const fixture = TestBed.createComponent(ModalidadeEstruturaComponent);
  fixture.componentRef.setInput('modalidade', valor);
  fixture.detectChanges();
  return fixture;
}

function conferirModalidadesCitadas(raiz: HTMLElement) {
  const itens = Array.from(raiz.querySelectorAll('dl > div'));
  for (const [rotulo, nome] of [
    ['Origem da composição', 'Modalidade Origem'],
    ['Destino', 'Modalidade Destino'],
    ['Par', 'Modalidade Par'],
    ['Alternativa', 'Modalidade Alternativa'],
  ]) {
    const item = itens.find(
      (elemento) => elemento.querySelector('dt')?.textContent?.trim() === rotulo,
    );
    expect(item?.querySelector('dd')?.textContent).toContain(nome);
  }
}

function prepararModalidadesCitadas() {
  return ['Origem', 'Destino', 'Par', 'Alternativa'].map((nome) =>
    modalidade({ codigo: nome.toUpperCase(), nome: `Modalidade ${nome}` }),
  );
}

function modalidadeComReferencias() {
  return modalidade({
    composicaoOrigem: 'ORIGEM',
    remanejamento: {
      regra: REGRAS.segueOrdem,
      destino: 'DESTINO',
      par: 'PAR',
      fallback: 'ALTERNATIVA',
    },
  });
}

it('mostra o código quando a modalidade citada não é encontrada', () => {
  const valor = modalidade({ composicaoOrigem: 'DESCONHECIDA' });
  expect(montar(valor).nativeElement.textContent).toContain('DESCONHECIDA');
});

describe('Estrutura da modalidade', () => {
  const rotulosDaEstrutura = (valor: ModalidadeDto) => [
    'Vagas',
    valor.naturezaLegal.rotulo,
    valor.composicaoVagas.rotulo,
    'Remanejamento',
    REGRAS.segueOrdem.rotulo,
    'Quem concorre',
    'Enquadramento',
  ];

  it('apresenta as seções e os rótulos de vagas e remanejamento', () => {
    const valor = modalidade({
      remanejamento: { regra: REGRAS.segueOrdem, destino: null, par: null, fallback: null },
    });
    const texto = montar(valor).nativeElement.textContent as string;
    for (const esperado of rotulosDaEstrutura(valor)) {
      expect(texto).toContain(esperado);
    }
  });

  it('mostra cada modalidade citada junto ao rótulo correspondente', () => {
    const citadas = prepararModalidadesCitadas();
    const fixture = montar(modalidadeComReferencias());
    fixture.componentRef.setInput('opcoes', citadas);
    fixture.detectChanges();
    conferirModalidadesCitadas(fixture.nativeElement);
  });

  it('informa que não se aplica quando faltam remanejamento e ação', () => {
    const texto = montar(modalidade({ remanejamento: null, acaoQuandoIndeferido: null }))
      .nativeElement.textContent as string;
    expect(texto.match(/Não se aplica/g)?.length).toBe(5);
  });

  it('apresenta o rótulo da ação no indeferimento', () => {
    const valor = modalidade({
      acaoQuandoIndeferido: {
        codigo: AcaoQuandoIndeferidoCodigo.RETIRA_A_MODALIDADE,
        rotulo: 'Retira a modalidade',
      },
    });
    expect(montar(valor).nativeElement.textContent).toContain('Retira a modalidade');
  });

  it('descreve a regra usando os nomes do catálogo', () => {
    const valor = modalidade({
      regraDeAplicabilidade: [
        [{ dado: 'ESCOLA_PUBLICA', operador: valorDeTeste(OperadorCodigo.IGUAL), valor: true }],
      ],
    });
    const fixture = montar(valor);
    fixture.componentRef.setInput('dados', CATALOGO.map(dadoComOperadores));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cursou o ensino médio em escola pública');
  });

  it('mostra todos os candidatos quando a regra está vazia', () => {
    expect(montar(modalidade({ regraDeAplicabilidade: [] })).nativeElement.textContent).toContain(
      'Todos os candidatos',
    );
  });

  it('mostra a recusa da leitura do catálogo', () => {
    const fixture = montar(modalidade({}));
    fixture.componentRef.setInput('recusaDosDados', {
      status: 404,
      texto: 'Catálogo indisponível.',
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Catálogo indisponível.');
    expect(fixture.nativeElement.textContent).not.toContain('Todos os candidatos');
  });

  it('informa que a estrutura é definida pelo sistema', () => {
    expect(montar(modalidade({})).nativeElement.textContent).toContain(
      'A estrutura da modalidade é definida pelo sistema e não pode ser alterada aqui.',
    );
  });

  it('não apresenta campos de formulário', () => {
    expect(
      montar(modalidade({})).nativeElement.querySelector('input, select, textarea'),
    ).toBeNull();
  });
});

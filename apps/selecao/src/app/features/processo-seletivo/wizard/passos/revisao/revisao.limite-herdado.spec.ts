import { expect, it } from 'vitest';
import { RevisaoPassoComponent } from './revisao.component';
import { usarRevisao } from './revisao-publicacao.testing';
import {
  CenarioDaRevisao,
  criarProcesso,
  flushProntidaoVerde,
  prepararCamposLocais,
  responderLeituraDosAnexos,
  ROTA_PUBLICACAO,
} from './revisao.testing';

let cenario: CenarioDaRevisao;
let componente: RevisaoPassoComponent;
usarRevisao((montado) => {
  cenario = montado;
  componente = montado.componente;
});

it('exibe a recusa de publicação do tamanho herdado junto às demais causas', async () => {
  prepararCamposLocais(cenario);
  await criarProcesso(cenario);
  await flushProntidaoVerde(cenario);
  const gravacao = componente.persistir();
  await responderLeituraDosAnexos(cenario);
  const mensagem =
    'O tamanho máximo informado (25 MB) passa do limite de 20 MB que o sistema aceita.';
  cenario.controller.expectOne(ROTA_PUBLICACAO).flush(
    {
      type: 'https://erros.exemplo/uniplus.validacao',
      title: 'Recusada',
      status: 422,
      code: 'uniplus.validacao',
      errors: [
        {
          field: '/regrasDeComprovacao/0/documento/requisitos/tamanhoMaximoBytes',
          code: 'limite',
          message: mensagem,
        },
        { code: 'outra', message: 'Outra causa independente.' },
      ],
    },
    {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: { 'Content-Type': 'application/problem+json' },
    },
  );
  await gravacao;
  await responderLeituraDosAnexos(cenario);
  await flushProntidaoVerde(cenario);
  cenario.fixture.detectChanges();
  const resumo = (cenario.fixture.nativeElement as HTMLElement).querySelector(
    'sel-recusas-da-publicacao',
  );
  expect(resumo?.textContent).toContain(mensagem);
  expect(resumo?.textContent).toContain('Outra causa independente.');
});

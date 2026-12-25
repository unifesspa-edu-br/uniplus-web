import { HttpTestingController } from '@angular/common/http/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { EstadoDaDesignacaoNaBancaCodigo } from '@uniplus/shared-data/selecao';
import {
  composicao,
  designacao,
  PRESIDENCIA,
  VICE,
  PROCESSO,
  ROTA_DA_BANCA_DA_FASE,
} from './bancas.testing';
import {
  assentar,
  clicar,
  escolher,
  escrever,
  CPF_FICTICIO,
  CONTA_ENCONTRADA,
} from './dialogos.testing';
import { ROTA_DA_CONSULTA } from './incluir-integrante-dialog.testing';

type Tela = ComponentFixture<unknown>;
export const dados = composicao([
  designacao({ designacaoId: 'a', ...PRESIDENCIA }),
  designacao({ designacaoId: 'b', ...VICE }),
  designacao({
    designacaoId: 'c',
    estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM, rotulo: 'Em montagem' },
    portaria: null,
  }),
]);
export const leitura = `${ROTA_DA_BANCA_DA_FASE}/composicao`;

export async function abrir(fixture: Tela, http: HttpTestingController): Promise<void> {
  // A banca só aparece depois que a consulta das bancas cadastradas é respondida.
  await assentar(fixture);
  await clicar(fixture, 'Banca de homologação das inscrições');
  http.expectOne(leitura).flush(dados);
  await assentar(fixture);
}
async function incluir(
  fixture: Tela,
  http: HttpTestingController,
  processo?: string,
): Promise<void> {
  await escrever(fixture, 'CPF da pessoa', CPF_FICTICIO);
  await clicar(fixture, 'Consultar conta');
  http
    .expectOne(processo ? ROTA_DA_CONSULTA.replace(PROCESSO, processo) : ROTA_DA_CONSULTA)
    .flush(CONTA_ENCONTRADA);
  await assentar(fixture);
  await escolher(fixture, 'Titularidade', 'TITULAR');
  await escolher(fixture, 'Função na banca', 'PRESIDENCIA');
  await escrever(fixture, 'Início da vigência', '2027-01-10T08:00');
}
async function substituir(fixture: Tela): Promise<void> {
  await escolher(fixture, 'Quem será substituído', 'a');
  await escolher(fixture, 'Quem substitui', 'b');
  await escrever(fixture, 'Início da substituição', '2027-03-01T08:00');
  await escrever(fixture, 'Fim da substituição', '2027-03-15T18:00');
  await escrever(fixture, 'Motivo', 'Licença');
}
export function enviar(fixture: Tela, seletor: string, texto: string): void {
  const dialogo = fixture.nativeElement.querySelector(seletor) as HTMLElement;
  const botao = Array.from(dialogo.querySelectorAll('button')).find((b) =>
    b.textContent?.includes(texto),
  );
  if (!botao) throw new Error(`Botão não encontrado: ${texto}`);
  botao.click();
}
export const casos = [
  {
    nome: 'confirmar',
    abrir: 'Confirmar composição',
    seletor: 'sel-confirmar-composicao-dialog',
    botao: 'Confirmar composição',
    rota: '/designacoes/confirmacao',
    preencher: async (f: Tela) => escrever(f, 'Número da portaria', 'Portaria 12/2027'),
  },
  {
    nome: 'incluir',
    abrir: 'Incluir integrante',
    seletor: 'sel-incluir-integrante-dialog',
    botao: 'Incluir pessoa',
    rota: '/designacoes',
    preencher: incluir,
  },
  {
    nome: 'revogar',
    abrir: 'Revogar',
    seletor: 'sel-revogar-designacao-dialog',
    botao: 'Revogar designação',
    rota: '/designacoes/a/revogacao',
    preencher: async () => undefined,
  },
  {
    nome: 'substituir',
    abrir: 'Registrar substituição',
    seletor: 'sel-registrar-substituicao-dialog',
    botao: 'Registrar substituição',
    rota: '/substituicoes',
    preencher: substituir,
  },
];

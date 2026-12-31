import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import {
  RESUMO,
  URL_DA_BANCA,
  assentar,
  clicar,
  montar,
  responder,
  sessaoPresencial,
  type Montagem,
} from './sessoes-da-banca.testing';

export const DIALOGO = 'dialog[open]';
export const RESUMO_COM_MOTIVO = {
  chamadas: RESUMO.chamadas.map((chamada) => ({
    ...chamada,
    motivosDaFalta: [{ id: 'm1', codigo: 'M1', descricao: 'Motivo de exemplo' }],
  })),
};
export const PERMITIDA = { permitida: true };

export async function abrir(
  sessao: SessaoAgendadaDto = sessaoPresencial({
    registrarPresenca: PERMITIDA,
    registrarFalta: PERMITIDA,
  }),
): Promise<Montagem> {
  const montagem = await montar();
  await responder(montagem, { sessoes: [sessao], resumo: RESUMO_COM_MOTIVO });
  await clicar(montagem.tela, 'Registrar presença');
  return montagem;
}

export async function escolher(
  montagem: Montagem,
  indice: number,
  situacao: 'PRESENTE' | 'FALTA',
): Promise<void> {
  const campos = document.querySelectorAll<HTMLInputElement>(
    `${DIALOGO} input[value="${situacao}"]`,
  );
  campos[indice].click();
  await assentar(montagem.tela);
}

export async function enviar(montagem: Montagem, nome = 'Registrar presença'): Promise<void> {
  await clicar(montagem.tela, nome, DIALOGO);
}

export function pedido(montagem: Montagem) {
  return montagem.http.expectOne((req) => req.url === `${URL_DA_BANCA}/sessoes/s1/presencas`);
}

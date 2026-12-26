import type {
  CadastroAbertoDto,
  ParecerVigenteDto,
  PedidoDeParecerDto,
} from '@uniplus/shared-data/selecao';

import type { ConclusaoDaConsulta } from '../../comum-das-bancas/envio-conferido';

type Decisoes = Pick<
  PedidoDeParecerDto,
  'motivoFavoravelId' | 'textoDoAceite' | 'itens' | 'marcacoes'
>;

/** O texto como a API o grava: sem espaço nas pontas e em NFC. */
export function textoGravado(texto: string | null | undefined): string {
  return (texto ?? '').trim().normalize('NFC');
}

function itensComparaveis(itens: Decisoes['itens']): string[] {
  return itens
    .map((item) =>
      JSON.stringify([
        item.itemId,
        item.resultado,
        item.motivoId ?? null,
        textoGravado(item.texto),
        (item.itensDoEdital ?? []).map(textoGravado),
        item.dataDeEmissao ?? null,
        item.dataDeVencimento ?? null,
      ]),
    )
    .sort();
}

function comparavel({ motivoFavoravelId, textoDoAceite, itens, marcacoes }: Decisoes): string {
  return JSON.stringify([
    motivoFavoravelId ?? null,
    textoGravado(textoDoAceite),
    itensComparaveis(itens),
    marcacoes.map(({ chave, resposta }) => JSON.stringify([chave, resposta])).sort(),
  ]);
}

function doVigente(vigente: ParecerVigenteDto): Decisoes {
  const { motivoFavoravelId, textoDoAceite, itens, marcacoes } = vigente;
  return { motivoFavoravelId, textoDoAceite, itens: [...itens], marcacoes: [...marcacoes] };
}

/**
 * Reconhece o envio pelo parecer que vale depois dele. O que a consulta não traz por inteiro não
 * se dá por igual.
 */
export function conclusaoDoParecer(anteriorId: string | null, enviado: PedidoDeParecerDto) {
  return ({ parecerVigente }: CadastroAbertoDto): ConclusaoDaConsulta => {
    if (!parecerVigente || parecerVigente.parecerId === anteriorId) return 'nao-registrado';
    const igual = comparavel(doVigente(parecerVigente)) === comparavel(enviado);
    return igual ? 'registrado' : 'diferente';
  };
}

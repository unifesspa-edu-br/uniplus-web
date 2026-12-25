import type { PedidoDePessoaDaPortaria } from '@uniplus/shared-data/selecao';
import type { RecusaDoComando } from '@uniplus/shared-core/http';
import { digitosDoTelefone } from '@uniplus/shared-utils';

import type { TermoEnviado } from './envio-do-termo';
import type { FormularioDaPessoa } from './formulario-da-pessoa';

/** O que vai no corpo: o telefone só com os dígitos, e o termo apenas quando há arquivo novo. */
export function pedidoDaPessoa(
  formulario: FormularioDaPessoa,
  termo: TermoEnviado | null,
): PedidoDePessoaDaPortaria {
  const { cpf, telefone, email } = formulario.getRawValue();
  const contato = { cpf, telefone: digitosDoTelefone(telefone) ?? telefone, email: email.trim() };
  return termo === null ? contato : { ...contato, termo };
}

export function recusouCom(recusa: RecusaDoComando | null, sufixo: string): boolean {
  const problema = recusa?.problema;
  const codigos = [problema?.code, ...(problema?.errors ?? []).map(({ code }) => code)];
  return codigos.some((codigo) => codigo?.endsWith(`.${sufixo}`) ?? false);
}

/**
 * A portaria pode não ser mais a lida: o envio ficou sem resposta, ou a pessoa passou a constar
 * por outra análise durante o pedido.
 */
export function pedeReleitura(recusa: RecusaDoComando | null): boolean {
  return (recusa?.incerta ?? false) || recusouCom(recusa, 'conflito');
}

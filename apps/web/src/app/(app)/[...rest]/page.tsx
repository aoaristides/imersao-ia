import { notFound } from "next/navigation";

/**
 * Endereço do chat que ainda não tem tela (canais, conversas e afins, nas próximas funcionalidades).
 * Cair aqui passa pelo layout logado, que verifica a Sessão; sem Sessão, leva a "Entrar" com o
 * caminho pedido em `?para=`. As telas novas, por serem mais específicas, vencem esta rota.
 */
export default function UnknownPage() {
  notFound();
}

import { Link } from "react-router";
import { EtiquetaStatus } from "./EtiquetaStatus.jsx";
import { formatarData } from "../dominio/regras.js";

// Reutilizado na listagem de campanhas e nas campanhas recentes da página inicial.
export function CartaoCampanha({ campanha }) {
  return (
    <article className="cartao">
      <EtiquetaStatus status={campanha.status} />
      <h3>{campanha.nome}</h3>
      <p><strong>Anunciante:</strong> {campanha.anuncianteNome}</p>
      <p><strong>Local:</strong> {campanha.estabelecimentoNome}</p>
      <p><strong>Período:</strong> {formatarData(campanha.inicio)} a {formatarData(campanha.fim)}</p>
      <Link className="botao" to={"/campanhas/" + campanha.id} aria-label={"Ver detalhes de " + campanha.nome}>
        Ver detalhes
      </Link>
    </article>
  );
}

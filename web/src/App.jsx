import { Link, Route, Routes } from "react-router";
import { DadosProvider } from "./estado/DadosContext.jsx";
import { NotificacoesProvider } from "./estado/NotificacoesContext.jsx";
import { Layout } from "./componentes/Layout.jsx";
import { Inicio } from "./paginas/Inicio.jsx";
import { Campanhas } from "./paginas/Campanhas.jsx";
import { NovaCampanha } from "./paginas/NovaCampanha.jsx";
import { DetalheCampanha } from "./paginas/DetalheCampanha.jsx";
import { EditarCampanha } from "./paginas/EditarCampanha.jsx";
import { Anunciantes } from "./paginas/Anunciantes.jsx";

function NaoEncontrada() {
  return (
    <section>
      <h2>Página não encontrada</h2>
      <p className="mensagem vazio">Este endereço não existe. <Link to="/">Voltar ao início</Link></p>
    </section>
  );
}

// Árvore da aplicação: provedores de estado por fora, rotas por dentro.
export function App() {
  return (
    <NotificacoesProvider>
      <DadosProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Inicio />} />
            <Route path="campanhas" element={<Campanhas />} />
            <Route path="campanhas/nova" element={<NovaCampanha />} />
            <Route path="campanhas/:id" element={<DetalheCampanha />} />
            <Route path="campanhas/:id/editar" element={<EditarCampanha />} />
            <Route path="anunciantes" element={<Anunciantes />} />
            <Route path="*" element={<NaoEncontrada />} />
          </Route>
        </Routes>
      </DadosProvider>
    </NotificacoesProvider>
  );
}

import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page">
      <h1>Página não encontrada</h1>
      <p>Essa casa ou banda não está no mapa (ou ainda está esperando aprovação).</p>
      <p>
        <Link href="/">Voltar para o mapa</Link>
      </p>
    </main>
  );
}

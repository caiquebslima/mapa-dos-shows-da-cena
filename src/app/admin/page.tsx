import { requireAdmin } from "@/lib/auth/admin";
import { signOut } from "./actions";

export default async function AdminHome() {
  const { email } = await requireAdmin();
  return (
    <>
      <h1>Painel</h1>
      <p className="muted">
        Entrou como <strong>{email}</strong>
      </p>
      <form action={signOut}>
        <button type="submit" className="close-button">
          Sair
        </button>
      </form>
    </>
  );
}

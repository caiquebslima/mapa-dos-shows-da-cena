import { signOut } from "../actions";

export default function NoAccess() {
  return (
    <>
      <h1>Sem acesso</h1>
      <p>Sua conta do Google não está na lista de administradores.</p>
      <form action={signOut}>
        <button type="submit" className="close-button">
          Sair e tentar outra conta
        </button>
      </form>
    </>
  );
}

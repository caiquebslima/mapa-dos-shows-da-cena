import { GoogleLoginButton } from "@/components/admin/GoogleLoginButton";

export default function AdminLogin() {
  return (
    <>
      <h1>Entrar no painel</h1>
      <p>Área só para quem aprova shows, bandas e casas.</p>
      <GoogleLoginButton />
    </>
  );
}

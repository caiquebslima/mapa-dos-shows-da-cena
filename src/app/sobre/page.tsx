import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SITE_NAME } from "@/lib/site";
import { ConsentChoice } from "@/components/AnalyticsConsent";

export const metadata: Metadata = {
  title: `Sobre, créditos e privacidade | ${SITE_NAME}`,
  description:
    "O que é o Mapa dos Shows da Cena, de onde vêm os dados e o que guardamos de quem usa o site.",
  alternates: { canonical: "/sobre" },
};

const CONTACT = "caiquebslima@gmail.com";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="scribble text-xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener" className="underline underline-offset-4">
      {children}
    </a>
  );
}

export default function AboutPage() {
  return (
    <main className="page flex flex-col gap-8 pb-16">
      <header className="flex flex-col gap-3">
        <h1>Sobre o Mapa dos Shows da Cena</h1>
        <p>
          Um mapa das casas independentes de São Paulo e dos shows que vão rolar nelas: dá para
          achar onde sua banda vai tocar e conhecer outras casas da cena. Qualquer pessoa pode{" "}
          <Link href="/enviar" className="underline underline-offset-4">
            enviar um show
          </Link>
          ; tudo passa por aprovação antes de aparecer.
        </p>
      </header>

      <Section id="creditos" title="Créditos">
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>
            Lista de casas e mapa de referência: <strong>A Newsletter da Música</strong>.
          </li>
          <li>
            Bandas e casas iniciais: a planilha <strong>“Nova cena BR - SP”</strong>. Obrigado a
            quem criou e mantém.
          </li>
          <li>
            Limites dos municípios: <strong>IBGE</strong>, Malha Municipal 2025.
          </li>
          <li>
            Localização e bairros das casas: dados ©{" "}
            <A href="https://www.openstreetmap.org/copyright">colaboradores do OpenStreetMap</A>,
            sob a licença ODbL.
          </li>
          <li>Shows: enviados pela comunidade e conferidos antes de publicar.</li>
        </ul>
        <p className="text-sm text-muted-foreground">
          É seu material e você quer outro crédito, ou prefere que ele saia do site? Escreva para{" "}
          <a href={`mailto:${CONTACT}`} className="underline underline-offset-4">
            {CONTACT}
          </a>
          .
        </p>
      </Section>

      <Section id="privacidade" title="Privacidade">
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>
            Ninguém precisa de conta para usar o site, e não há anúncios nem rastreamento entre
            sites.
          </li>
          <li>
            Para saber quais páginas são mais vistas, usamos o{" "}
            <A href="https://vercel.com/docs/analytics/privacy-policy">Vercel Web Analytics</A>: ele
            conta visitas sem cookies e sem guardar seu IP nem dados pessoais. Cada visitante vira
            um código embaralhado que muda todo dia, então não dá para seguir ninguém de um dia para
            o outro.
          </li>
          <li className="flex flex-col gap-2">
            <span>
              Para entender como o site é usado (o que é clicado, onde as pessoas se perdem), usamos
              o <A href="https://posthog.com/privacy">PostHog</A>. Sem a sua permissão, ele conta
              visitas sem cookies e sem guardar nada no seu navegador. Se você aceitar, ele guarda
              um cookie e pode gravar a sessão para a gente rever (o que você digita nos campos fica
              escondido). Envios de shows e erros do site também são contados por ele, sem
              identificar quem enviou. Dá para mudar a escolha aqui:
            </span>
            <ConsentChoice />
          </li>
          <li>
            O botão “Perto de mim” do mapa pede a sua localização ao navegador só quando você toca
            nele. Ela é usada no próprio navegador para centralizar o mapa e não é enviada nem
            guardada.
          </li>
          <li>
            A escolha entre tema claro e escuro fica salva só no seu navegador; não vai para a
            gente.
          </li>
          <li>
            Os formulários (enviar show e sugerir correção de banda) não pedem nome nem e-mail. O
            que você envia sobre shows e bandas vira informação pública depois de aprovado.
          </li>
          <li>
            Para separar pessoas de robôs, esses formulários usam o{" "}
            <A href="https://www.cloudflare.com/turnstile-privacy-policy/">Cloudflare Turnstile</A>,
            que analisa sinais do seu navegador.
          </li>
          <li>
            Para limitar envios em massa, guardamos por até 24 horas uma versão embaralhada do seu
            endereço IP (com uma chave secreta). Não dá para recuperar o IP a partir dela, e depois
            de 24 horas ela é apagada.
          </li>
          <li>
            Como qualquer site, a hospedagem (Vercel) registra acessos tecnicamente, para manter o
            serviço funcionando.
          </li>
          <li>Só quem administra o site faz login, com uma conta Google.</li>
        </ul>
      </Section>

      <Section id="contato" title="Contato">
        <p>
          Correções, remoção de informações ou qualquer dúvida:{" "}
          <a href={`mailto:${CONTACT}`} className="font-bold underline underline-offset-4">
            {CONTACT}
          </a>
          . Para corrigir dados de uma banda, também dá para usar o botão “Sugerir correção” na
          página dela.
        </p>
      </Section>
    </main>
  );
}

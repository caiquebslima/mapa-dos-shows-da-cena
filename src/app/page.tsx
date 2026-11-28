import { StateHome } from "@/components/home/StateHome";
import { DEFAULT_UF } from "@/components/map/cities";

/** "/" stays São Paulo's map, so old links (/?venue=…, /?view=agenda) keep working. */
export default function Home() {
  return <StateHome uf={DEFAULT_UF} />;
}

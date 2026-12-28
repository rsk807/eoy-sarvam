import { ChaiStall } from "@/chai-stall";
import { useGoBack } from "@/design";

export default function BuyScreen() {
  return <ChaiStall onLeave={useGoBack()} />;
}

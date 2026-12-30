import { useState } from "react";
import {
  useProducts,
  useActions,
  usePurchase,
  useIntroductoryOffer,
  useVariables,
} from "superwall/hooks";
import Flow from "../components/Flow";
import copy from "../messages/en";

const ids = ["family", "annual", "monthly"] as const;
const termsURL =
  "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";

function localizedZero(currency?: string, locale?: string) {
  if (!currency || currency === "USD") return "$0.00";
  try {
    return new Intl.NumberFormat(locale?.replaceAll("_", "-") || undefined, {
      style: "currency",
      currency,
    }).format(0);
  } catch {
    return "free";
  }
}

export default function Index() {
  const { getProduct } = useProducts();
  const { close, restore, openUrl } = useActions();
  const { purchase } = usePurchase();
  const { eligible } = useIntroductoryOffer();
  const { params } = useVariables();
  const [notice, setNotice] = useState("");
  const privacy = params.privacyUrl;
  const plans = ids.flatMap((id) => {
    const v = getProduct(id)?.variables;
    if (!v?.price?.trim()) return [];
    // Eligibility is shared across this Apple group. Offer length and price belong to the SKU.
    const days = Number(v.trialPeriodDays);
    const free =
      eligible === true &&
      id !== "monthly" &&
      Number.isInteger(days) &&
      days > 0 &&
      Number(v.rawTrialPeriodPrice ?? 0) === 0;
    return [
      {
        id,
        price: v.price,
        monthly: v.monthlyPrice,
        days: free ? days : 0,
        zero: localizedZero(v.currencyCode, v.locale),
      },
    ];
  });
  return (
    <Flow
      plans={plans}
      close={() => close()}
      notice={notice}
      buy={async (id) => {
        const ref = ids.find((x) => x === id);
        if (!ref) return;
        setNotice("");
        try {
          if ((await purchase(ref)).status === "failed")
            setNotice(copy.purchaseFailed);
        } catch {
          setNotice(copy.purchaseFailed);
        }
      }}
      restore={async () => {
        setNotice("");
        try {
          setNotice(
            (await restore()).status === "restored"
              ? copy.restored
              : copy.restoreFailed,
          );
        } catch {
          setNotice(copy.restoreFailed);
        }
      }}
      privacy={
        typeof privacy === "string" && privacy.startsWith("https://")
          ? () => openUrl(privacy)
          : undefined
      }
      terms={() => openUrl(termsURL)}
    />
  );
}

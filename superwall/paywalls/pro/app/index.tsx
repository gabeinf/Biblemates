import * as React from "react";
import {
  useActions,
  useHaptics,
  useIntroductoryOffer,
  useProducts,
  usePurchase,
  useTranslation,
  useVariables,
  type ProductReference,
} from "superwall/hooks";
import woolly from "@/assets/woolly.png";
import { Button } from "@/components/Button";

const TERMS_URL = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
const PLANS: ProductReference[] = ["annual", "monthly"];
const DAY_MS = 86_400_000;

export default function Index() {
  const { restore, openUrl } = useActions();
  const { getProduct } = useProducts();
  const { purchase } = usePurchase();
  const { eligible } = useIntroductoryOffer();
  const { params } = useVariables();
  const { t } = useTranslation();
  const haptics = useHaptics();

  const [picked, setPicked] = React.useState<ProductReference>("annual");
  // One line of copy for an outcome worth saying; nothing for an abandoned sheet.
  const [notice, setNotice] = React.useState<string>();

  // The host sends the products with their prices before it shows the page: a plan without a price is not for sale.
  const plans = PLANS.filter((plan) => getProduct(plan)?.variables.price);
  const selected = plans.includes(picked) ? picked : plans[0];
  const chosen = selected && getProduct(selected)?.variables;
  const price = chosen?.price;
  const period = chosen?.period;

  // Store values arrive as strings on device: Number() before any arithmetic.
  const yearly = Number(getProduct("annual")?.variables.rawPrice);
  const perMonth = Number(getProduct("monthly")?.variables.rawPrice);
  const percent = Math.round((1 - yearly / (perMonth * 12)) * 100);
  const save = Number.isFinite(percent) && percent > 0 ? percent : null;

  // Trial words only when the store says one is open to this person, on the plan they picked.
  const days = Number(chosen?.trialPeriodDays);
  const trial = eligible === true && period && days > 0 ? days : null;
  const billed = new Date(Date.now() + (trial ?? 0) * DAY_MS).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
  });

  // The app's own policy address (EXPO_PUBLIC_PRIVACY_URL), sent along with the placement.
  const privacy = typeof params.privacyUrl === "string" ? params.privacyUrl : undefined;

  return (
    <main className="page">
      <div className="lede">
        <img className="sheep" src={woolly} alt={t("paywall.sheep")} />
        <h1>{t(trial === 7 ? "paywall.titleWeek" : trial ? "paywall.titleTrial" : "paywall.title")}</h1>
        <p>{trial ? t("paywall.subtitleTrial", { days: trial }) : t("paywall.subtitle")}</p>
      </div>

      <ul className="benefits">
        <li>{t("benefits.sessions")}</li>
        <li>{t("benefits.circle")}</li>
        <li>{t("benefits.pasture")}</li>
      </ul>

      {selected ? (
        <div className="plans" role="radiogroup" aria-label={t("paywall.plans")}>
          {plans.map((plan) => {
            const v = getProduct(plan)?.variables;
            const isAnnual = plan === "annual";
            return (
              <button
                key={plan}
                type="button"
                role="radio"
                aria-checked={selected === plan}
                className="plan"
                onClick={() => {
                  haptics.selection();
                  setNotice(undefined);
                  setPicked(plan);
                }}
              >
                <span>
                  <span className="plan-name">
                    {t(`plan.${plan}`)}
                    {isAnnual && save ? <span className="badge">{t("plan.save", { percent: save })}</span> : null}
                  </span>
                  <span className="plan-sub">
                    {isAnnual
                      ? v?.monthlyPrice
                        ? t("plan.perMonth", { price: v.monthlyPrice })
                        : null
                      : t("plan.billedMonthly")}
                  </span>
                </span>
                <span className="plan-price">{v?.price}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {trial && price && period ? (
        <ol className="timeline">
          <li>
            <strong>{t("timeline.today")}</strong>
            <span>{t("timeline.starts")}</span>
          </li>
          <li>
            <strong>{billed}</strong>
            <span>{t("timeline.billed", { price, period })}</span>
          </li>
        </ol>
      ) : null}

      <div className="actions">
        {notice ? (
          <p className="notice" role="status">
            {notice}
          </p>
        ) : null}
        {selected && price ? (
          <>
            {trial ? <p className="no-payment">{t("paywall.noPayment")}</p> : null}
            <p className="fine">
              {trial && period
                ? t("paywall.renewsTrial", { days: trial, price, period })
                : period
                  ? t("paywall.renewsPeriod", { price, period })
                  : t("paywall.renews", { price })}
            </p>
            <Button
              variant="primary"
              onClick={async () => {
                haptics.light();
                setNotice(undefined);
                // Never a loading state: the store sheet is the feedback and the SDK owns it.
                const result = await purchase(selected);
                if (result.status === "completed") haptics.success(); // the SDK dismisses the paywall
                else if (result.status === "failed") setNotice(t("purchase.failed")); // iOS only; the button stays enabled
                // abandoned: the user closed the sheet — nothing changes, nothing is said
              }}
            >
              {trial ? t("paywall.ctaTrial", { days: trial }) : t("paywall.cta", { price })}
            </Button>
          </>
        ) : (
          <p className="no-store" role="status">
            {t("paywall.noStore")}
          </p>
        )}
        <div className="links">
          <button
            type="button"
            className="link"
            onClick={async () => {
              haptics.light();
              setNotice(undefined);
              // "Nothing to restore" and a store error both resolve `failed`; the copy covers both.
              const result = await restore();
              if (result.status === "restored") haptics.success();
              setNotice(result.status === "restored" ? t("restore.restored") : t("restore.failed"));
            }}
          >
            {t("paywall.restore")}
          </button>
          <button type="button" className="link" onClick={() => openUrl(TERMS_URL)}>
            {t("paywall.terms")}
          </button>
          {privacy ? (
            <button type="button" className="link" onClick={() => openUrl(privacy)}>
              {t("paywall.privacy")}
            </button>
          ) : null}
        </div>
      </div>
    </main>
  );
}

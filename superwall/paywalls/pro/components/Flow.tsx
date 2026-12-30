import { useState } from "react";
import Pasture from "./Pasture";
export type Plan = {
  id: string;
  price: string;
  monthly?: string;
  days: number;
  zero?: string;
};
type Props = {
  plans: Plan[];
  close: () => void;
  buy: (id: string) => void;
  restore: () => void;
  terms: () => void;
  privacy?: () => void;
  notice?: string;
  start?: boolean;
};
const features = [
  [
    "Guided Bible reading",
    "Follow a plan, one passage at a time.",
    "M3 5Q8 3 12 6Q16 3 21 5V19Q16 17 12 20Q8 17 3 19ZM12 6V20",
  ],
  [
    "Stay close to your circle",
    "Nudge a friend and keep your streak going.",
    "M12 21C9 18 2 14 2 8A5 5 0 0 1 12 7A5 5 0 0 1 22 8C22 14 15 18 12 21Z",
  ],
  [
    "Make your pasture yours",
    "Dress up your sheep as you grow.",
    "M12 22V11Q12 3 22 3Q22 13 12 13M12 18Q2 18 2 8Q12 8 12 18",
  ],
];
export default function Flow(p: Props) {
  const [choose, set] = useState(!!p.start),
    [pick, select] = useState("annual");
  const plan = p.plans.find((x) => x.id === pick) || p.plans[0];
  const trial =
    p.plans.find((x) => x.id === "annual" && x.days > 0) ??
    p.plans.find((x) => x.days > 0);
  return (
    <main className={choose ? "plans" : "intro"}>
      <section key={String(choose)}>
        <header>
          {choose && (
            <button aria-label="Back" onClick={() => set(false)}>
              ←
            </button>
          )}
          <span>
            Biblemates <b>PRO</b>
          </span>
        </header>
        {choose ? (
          <>
            <h1>Choose a plan</h1>
            {Array.from(new Set(p.plans.map((x) => x.days)))
              .sort((a, b) => b - a)
              .map((days) => (
                <div key={days}>
                  <div className="rule">
                    {days
                      ? days + "-day free trial"
                      : trial
                        ? "No free trial"
                        : "Subscription options"}
                  </div>
                  {p.plans
                    .filter((x) => x.days === days)
                    .map((x) => (
                      <button
                        key={x.id}
                        className="card"
                        aria-pressed={plan === x}
                        onClick={() => select(x.id)}
                      >
                        {x.id !== "monthly" && (
                          <small>
                            {x.id === "family" ? "2–6 members" : "Individual"}
                          </small>
                        )}
                        <strong>
                          {x.id === "family"
                            ? "Family"
                            : x.id === "annual"
                              ? "Annual"
                              : "Monthly"}
                        </strong>
                        {(x.id === "monthly" || x.monthly) && (
                          <span>
                            {x.id === "monthly" ? x.price : x.monthly}
                            <em> / mo</em>
                          </span>
                        )}
                        {x.id !== "monthly" && (
                          <div>{x.price} billed yearly</div>
                        )}
                      </button>
                    ))}
                </div>
              ))}
          </>
        ) : (
          <>
            <h1>
              Grow in faith,
              <br />
              one <i>day together</i> at a time.
            </h1>
            <Pasture />
            <article>
              {features.map(([title, copy, path]) => (
                <div className="benefit" key={title}>
                  <svg viewBox="0 0 24 24">
                    <path d={path} />
                  </svg>
                  <div>
                    <strong>{title}</strong>
                    <p>{copy}</p>
                  </div>
                </div>
              ))}
            </article>
          </>
        )}
      </section>
      <footer>
        {choose ? (
          <>
            {p.notice && <p role="status">{p.notice}</p>}
            {plan ? (
              <>
                <p>
                  {plan.days ? plan.days + " days free, then " : ""}
                  {plan.price}/{plan.id === "monthly" ? "month" : "year"}.<br />
                  Auto-renews until canceled in the App Store.
                </p>
                <button className="cta" onClick={() => p.buy(plan.id)}>
                  {plan.days ? "Start free trial" : "Continue"}
                </button>
              </>
            ) : (
              <p>Plans unavailable. Try again later.</p>
            )}
            <nav>
              <button onClick={p.restore}>Restore purchases</button>
              <button onClick={p.terms}>Terms</button>
              {p.privacy && <button onClick={p.privacy}>Privacy</button>}
            </nav>
          </>
        ) : (
          <>
            <button
              className="cta"
              onClick={() => {
                if (trial && !plan?.days) select(trial.id);
                set(true);
              }}
            >
              {trial
                ? trial.zero === "free"
                  ? "Try free"
                  : "Try for " + (trial.zero ?? "$0.00")
                : "See plans"}
            </button>
            <button className="skip" onClick={p.close}>
              No thanks
            </button>
          </>
        )}
      </footer>
    </main>
  );
}

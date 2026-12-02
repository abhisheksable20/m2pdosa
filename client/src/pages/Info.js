import {SITE, fmtPhone} from "../site";
import {contactLinks, ICONS} from "../components/Footer";
import {Link} from "react-router-dom";
import {Arrow, Clock, Icon} from "../components/icons";

const reachUs = [SITE.phone && `call us on ${fmtPhone(SITE.phone)}`,
  SITE.email && `email ${SITE.email}`].filter(Boolean).join(" or ") || "ask our staff at the counter";

const TERMS = [
  ["Using this website", `These terms apply when you order from ${SITE.name} through this
    website. By placing an order you agree to them. You don't need an account: your phone
    or browser remembers your orders.`],
  ["Your order", `An order is a request until our kitchen accepts it. We may decline an
    order, for example when a dish runs out, the kitchen is too busy or we are closed.
    Check your order before sending it.`],
  ["Prices and payment", `Prices are in Indian rupees and include taxes. Once your order is
    accepted, pay by UPI or cash. We start cooking after your payment is confirmed. Never
    share your UPI PIN with anyone, including our staff.`],
  ["I'm Hungry", `When the wait is long you can pay a small extra fee, shown before you
    order, to move your order ahead in the queue. It speeds things up but doesn't promise
    an exact time.`],
  ["Wait times", `Wait times and token positions are estimates and can change when the
    kitchen is busy.`],
  ["Cancellations and refunds", `You can cancel before you pay by telling our staff. Once
    cooking has started, an order can't be cancelled. If we can't serve an order you've paid
    for, we refund the full amount by the same method or in cash. If something is wrong with
    your food, tell us at the counter straight away.`],
  ["Food and allergies", `Our kitchen is pure vegetarian, but dishes may contain dairy, nuts,
    gluten, soy or other allergens. If you have an allergy, tell our staff before ordering.`],
  ["Ratings", `Ratings should be honest and about dishes you've had. We may remove abusive
    or fake ones.`],
  ["Recovery key", `Your recovery key brings your order history back on a new phone. Keep it
    private: anyone with it can see your orders.`],
  ["Fair use", `Don't place fake orders or try to misuse the website. We may block
    orders that look like abuse.`],
  ["Changes", `We may update these terms. The date at the top shows the latest version.`],
  ["Questions", `For anything about these terms, ${reachUs}.`],
];

const PRIVACY = [
  ["What we collect", `The name you give with an order, your phone number if you add it, your
    table and notes, the dishes you order and the ratings you leave. A small cookie keeps
    you signed in so you can see your orders. We don't use advertising or tracking cookies.`],
  ["Why we use it", `To make your order, call you when it's ready, show your past orders,
    suggest dishes in Feed me, and see which dishes people like so we can improve the menu.`],
  ["Payments", `You pay with your own UPI app or in cash. We never see your UPI PIN, bank
    details or card numbers.`],
  ["Recovery key", `We store only a scrambled version (a hash) of your recovery key, so even
    we can't read it.`],
  ["Who can see it", `Our staff see your name, phone and order so they can serve you. Your
    data is stored securely with Google Firebase. We never sell your data or share it for
    marketing.`],
  ["Spam protection", `Your internet address is checked for a short time to stop spam
    orders. It isn't saved with your order.`],
  ["How long we keep it", `We keep your order history so you can see it later and for our
    accounts. Ask us any time and we'll delete your personal details.`],
  ["Your choices", `You can order without giving a phone number. You can ask us to show,
    correct or delete the details we hold about you.`],
  ["Changes", `We may update this policy. The date at the top shows the latest version.`],
  ["Contact", `For anything about your data, ${reachUs}.`],
];

const VALUES = [
  ["Fresh off the tawa", "Every dosa is made when you order it, never kept waiting."],
  ["Pure veg", "A fully vegetarian kitchen, from the batter to the chutneys."],
  ["No queue", "Order and track from your table. We'll call your token."],
];

const LEGAL = {
  terms: {title: "Terms & conditions", sections: TERMS,
    intro: "The simple rules for ordering from your table.",
    short: ["Pay only after we accept your order", "Full refund if we can't serve you",
      "Tell us about allergies before ordering"]},
  privacy: {title: "Privacy policy", sections: PRIVACY,
    intro: "What we know about you, and why. Short and plain.",
    short: ["No ads or tracking cookies", "We never sell your data",
      "Ask us any time to delete it"]},
};
const TICK = "M5 12.5l4.5 4.5L19 7";

function Legal({page}) {
  const {title, intro, short, sections} = LEGAL[page];
  return (
    <main className="wrap legal">
      <header className="legal-hero">
        <span className="legal-tag">Legal · Updated {SITE.legalUpdated}</span>
        <h1>{title}</h1>
        <p>{intro}</p>
        <ul className="legal-short" aria-label="In short">
          {short.map((t) => <li key={t}><Icon d={TICK} size={16} />{t}</li>)}
        </ul>
      </header>
      <div className="legal-grid">
        <nav className="legal-toc" aria-label="On this page">
          <h2 className="eyebrow">On this page</h2>
          <ol>{sections.map(([h], i) => <li key={h}><a href={`#s${i + 1}`}>{h}</a></li>)}</ol>
        </nav>
        <div className="legal-body">
          {sections.map(([h, t], i) => (
            <section key={h} id={`s${i + 1}`} className="legal-card">
              <span className="legal-num">{String(i + 1).padStart(2, "0")}</span>
              <h2>{h}</h2><p>{t}</p>
            </section>
          ))}
          <Link to="/contact" className="legal-ask">
            <span><b>Still have a question?</b>We're happy to explain anything here.</span>
            <span className="legal-ask-go">Contact us <Arrow size={16} /></span>
          </Link>
        </div>
      </div>
    </main>
  );
}

function About() {
  return (
    <main className="wrap info">
      <header className="info-head">
        <span className="eyebrow">About us</span>
        <h1>From Mumbai's streets to your table in Pune</h1>
        <p>{SITE.name} brings the dosas Mumbai loves to eat on the go: crisp, buttery and
          loaded with fillings, from classic masala to cheese, Schezwan and pav bhaji. Made
          to order on a hot tawa, the way street cooks do it.</p>
      </header>
      <ul className="info-values">
        {VALUES.map(([h, t]) => <li key={h}><h2>{h}</h2><p>{t}</p></li>)}
      </ul>
    </main>
  );
}

function Contact() {
  const links = contactLinks();
  return (
    <main className="wrap info">
      <header className="info-head">
        <span className="eyebrow">Contact us</span>
        <h1>We'd love to hear from you</h1>
        <p>Questions, feedback or a big group order? Get in touch. For a problem with an
          order, show your token number at the counter.</p>
      </header>
      {links.length > 0 ? (
        <ul className="info-contact">
          {links.map(({icon, label, text, ...a}) => (
            <li key={label}><a {...a}>
              <span className="info-ic"><Icon d={ICONS[icon]} size={22} /></span>
              <span><b>{label}</b>{text}</span>
            </a></li>
          ))}
        </ul>
      ) : <p className="card">Ask our staff at the counter. They're happy to help.</p>}
      {SITE.address && !SITE.mapsUrl && <p><b>Address:</b> {SITE.address}</p>}
      {SITE.hours && <p className="info-hours"><Clock size={18} />{SITE.hours}</p>}
    </main>
  );
}

export default function Info({page}) {
  if (page === "about") return <About />;
  if (page === "contact") return <Contact />;
  return <Legal page={page} />;
}

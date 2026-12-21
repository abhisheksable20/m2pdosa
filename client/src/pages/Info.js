import {SITE, fmtPhone} from "../site";
import {contactLinks, ICONS} from "../components/Footer";
import {Link} from "react-router-dom";
import {Arrow, Clock, Icon, P} from "../components/icons";

const reachUs = [SITE.phone && `call us on ${fmtPhone(SITE.phone)}`,
  SITE.email && `email ${SITE.email}`].filter(Boolean).join(" or ") || "ask our staff at the counter";

const owner = SITE.legalName && SITE.legalName !== SITE.name ?
  `${SITE.name} (operated by ${SITE.legalName})` : SITE.name;
const where = SITE.address ? `, ${SITE.address}` : "";
const PAY = `Online payments are processed securely by Razorpay Software Private Limited,
  an RBI-authorised payment aggregator.`;

const TERMS = [
  ["Who we are", `This website is run by ${owner}${where}. These terms apply when you order
    through it. By placing an order you agree to them.`],
  ["Your order", `An order is a request until our kitchen accepts it. We may decline an
    order, for example when a dish runs out, the kitchen is too busy or we are closed.
    Check your order before sending it. You don't need an account: your phone or browser
    remembers your orders.`],
  ["Prices", `Prices are in Indian rupees (INR) and include applicable taxes. Takeaway orders
    may include a packaging charge, shown on each dish and in your bill before you order.`],
  ["Payment", `Once your order is accepted, pay online by UPI or in cash at the counter.
    ${PAY} We start cooking after your payment is confirmed. We never see or store your UPI
    PIN, card or bank details. Never share your UPI PIN or OTP with anyone, including our
    staff.`],
  ["Dine-in and takeaway", `We don't deliver. Your food is served at the restaurant or packed
    for takeaway and handed over at the counter. Our Shipping & delivery policy has the
    details.`],
  ["I'm Hungry", `When the wait is long you can pay a small extra fee, shown before you
    order, to move your order ahead in the queue. It speeds things up but doesn't promise
    an exact time.`],
  ["Wait times", `Wait times and token positions are estimates and can change when the
    kitchen is busy.`],
  ["Cancellations and refunds", `You can cancel before cooking starts. If we can't serve an
    order you've paid for, you get the full amount back. Our Refund & cancellation policy
    has the details and timelines.`],
  ["Food and allergies", `Our kitchen is pure vegetarian, but dishes may contain dairy, nuts,
    gluten, soy or other allergens. If you have an allergy, tell our staff before ordering.`],
  ["Ratings", `Ratings should be honest and about dishes you've had. We may remove abusive
    or fake ones.`],
  ["Recovery key", `Your recovery key brings your order history back on a new phone. Keep it
    private: anyone with it can see your orders.`],
  ["Fair use", `Don't place fake orders or try to misuse the website or payments. We may
    block orders that look like abuse or fraud.`],
  ["Our responsibility", `We take care to keep the website working and the information on it
    correct, but it may sometimes be unavailable. Our liability for any order is limited to
    the amount you paid for it.`],
  ["Governing law", `These terms are governed by the laws of India. Any dispute is subject
    to the courts in Pune, Maharashtra.`],
  ["Changes", `We may update these terms. The date at the top shows the latest version.`],
  ["Questions and complaints", `For anything about these terms or an order, ${reachUs}. We
    reply within 2 working days.`],
];

const PRIVACY = [
  ["Who we are", `${owner}${where} collects and uses the details below. This policy explains
    what we collect and why.`],
  ["What we collect", `The name you give with an order, your phone number if you add it, your
    table and notes, the dishes you order and the ratings you leave. A small cookie keeps
    you signed in so you can see your orders. We don't use advertising or tracking cookies.`],
  ["Why we use it", `To make your order, call you when it's ready, show your past orders,
    suggest dishes in Feed me, and see which dishes people like so we can improve the menu.`],
  ["Payments", `${PAY} When you pay online, Razorpay collects the details needed for the
    payment, such as your UPI ID, under its own privacy policy. We only receive the payment
    status, amount and reference number. We never see or store your UPI PIN, card or bank
    details.`],
  ["Recovery key", `We store only a scrambled version (a hash) of your recovery key, so even
    we can't read it.`],
  ["Who can see it", `Our staff see your name, phone and order so they can serve you. Your
    data is stored securely with Google Firebase. Payment details are shared with Razorpay
    only to process your payment. We never sell your data or share it for marketing.`],
  ["Spam protection", `Your internet address is checked for a short time to stop spam
    orders. It isn't saved with your order.`],
  ["How long we keep it", `We keep your order history so you can see it later and for our
    accounts and tax records. Ask us any time and we'll delete your personal details,
    except what the law requires us to keep.`],
  ["Your choices", `You can order without giving a phone number. You can ask us to show,
    correct or delete the details we hold about you.`],
  ["Changes", `We may update this policy. The date at the top shows the latest version.`],
  ["Contact", `For anything about your data, ${reachUs}. We reply within 2 working days.`],
];

const SHIPPING = [
  ["No home delivery", `We don't ship or deliver orders. Every order placed on this website
    is served at our restaurant${where}.`],
  ["Dine-in", `Order from your table. When your token is called, collect your food at the
    counter and enjoy it at the restaurant.`],
  ["Takeaway", `Choose Takeaway at checkout. We pack your food and hand it over at the
    counter when your token is called. A packaging charge may apply, shown before you
    order.`],
  ["When it's ready", `Dishes are made fresh after your payment is confirmed, usually within
    10 to 30 minutes depending on how busy the kitchen is. Your order page shows your token
    and its place in the queue.`],
  ["Collecting your order", `Please collect your order on the same day, while we're open.
    Food left uncollected can't be kept or refunded once it has been made.`],
  ["No shipping charges", `As we don't deliver, there are no shipping or delivery charges.`],
  ["Questions", `For anything about your order, ${reachUs}.`],
];

const {check: TICK, ticket: TICKET} = P;
const VALUES = [
  [<Clock size={22} />, "Fresh off the tawa", "Every dosa is made when you order it, never kept waiting."],
  [<span className="veg" />, "Pure veg", "A fully vegetarian kitchen, from the batter to the chutneys."],
  [<Icon d={TICKET} size={22} />, "No queue", "Order and track from your table. We'll call your token."],
];
const STEPS = [
  ["Pick your dosas", "Browse the menu and send your order from your table."],
  ["Kitchen says yes", "We accept it, then you pay by UPI or cash."],
  ["On the tawa", "Watch your token move up as we cook."],
  ["Token called", "Pick up your plate, hot and crisp."],
];
const HELP = ["Keep your token number handy", "Come to the counter and show it",
  "We'll sort it out on the spot"];

// Plum header card shared by the About, Contact and legal pages.
const Hero = ({tag, title, intro, points, art}) => (
  <header className={`page-hero ${art ? "has-art" : ""}`}>
    <div className="hero-text">
      <span className="hero-tag">{tag}</span>
      <h1>{title}</h1>
      <p>{intro}</p>
      <ul className="hero-points" aria-label="In short">
        {points.filter(Boolean).map((t) => <li key={t}><Icon d={TICK} size={16} />{t}</li>)}
      </ul>
    </div>
    {art}
  </header>
);

const Ask = ({title, text, to, label}) => (
  <Link to={to} className="ask-card">
    <span><b>{title}</b>{text}</span>
    <span className="ask-go">{label} <Arrow size={16} /></span>
  </Link>
);

const REFUNDS = [
  ["Before you pay", `An order isn't charged until our kitchen accepts it and you pay. Until
    then you can cancel at no cost: just tell our staff at the counter.`],
  ["After you pay, before cooking", `If our kitchen hasn't started your food yet, ask our
    staff to cancel it and we'll refund the full amount.`],
  ["Once cooking has started", `Every dish is made fresh for you, so an order can't be
    cancelled once it's on the tawa.`],
  ["If we can't serve you", `If we decline your order after you've paid, a dish runs out or
    we can't complete it for any reason, we refund what you paid for it in full.`],
  ["Wrong or unsatisfactory food", `If you get the wrong dish or something isn't right, tell
    us at the counter straight away. We'll remake it, or refund it if we can't.`],
  ["I'm Hungry fee", `The priority fee is refunded together with the order if we cancel or
    can't serve it. It isn't refunded because the food took longer than estimated, as wait
    times are estimates.`],
  ["How refunds are paid", `Cash payments are refunded in cash at the counter. Online
    payments are refunded through Razorpay to the same UPI account or payment method you
    paid with. We start the refund within 2 working days of approving it, and it usually
    reaches your account within 5 to 7 working days, depending on your bank.`],
  ["Double or failed payments", `If money left your account but the order shows unpaid, or
    you were charged twice, it's returned automatically, usually within 5 to 7 working
    days. If it hasn't arrived by then, contact us with your token number.`],
  ["Questions about a refund", `Show your token number at the counter, or ${reachUs}.`],
];

export const LEGAL = {
  terms: {title: "Terms & conditions", sections: TERMS,
    intro: "The simple rules for ordering from your table.",
    short: ["Pay only after we accept your order", "Full refund if we can't serve you",
      "Tell us about allergies before ordering"]},
  privacy: {title: "Privacy policy", sections: PRIVACY,
    intro: "What we know about you, and why. Short and plain.",
    short: ["No ads or tracking cookies", "We never sell your data",
      "Ask us any time to delete it"]},
  refunds: {title: "Refund & cancellation policy", sections: REFUNDS,
    intro: "When you can cancel, and how you get your money back.",
    short: ["Free to cancel before cooking starts", "Full refund if we can't serve you",
      "Refunds within 5 to 7 working days"]},
  shipping: {title: "Shipping & delivery policy", sections: SHIPPING,
    intro: "How you get your food: at our restaurant, dine-in or takeaway.",
    short: ["No home delivery", "Dine-in or takeaway at the counter",
      "Made fresh, usually in 10 to 30 minutes"]},
};

function Legal({page}) {
  const {title, intro, short, sections} = LEGAL[page];
  return (
    <main className="wrap info-page">
      <Hero tag={`Legal · Updated ${SITE.legalUpdated}`} title={title} intro={intro} points={short} />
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
          <Ask title="Still have a question?" text="We're happy to explain anything here."
            to="/contact" label="Contact us" />
        </div>
      </div>
    </main>
  );
}

function About() {
  return (
    <main className="wrap info-page">
      <Hero tag="About us" title="From Mumbai's streets to your table in Pune"
        intro={`${SITE.name} brings the dosas Mumbai loves to eat on the go: crisp, buttery
          and loaded with fillings, from classic masala to cheese, Schezwan and pav bhaji.
          Made to order on a hot tawa, the way street cooks do it.`}
        points={["Made to order", "Pure veg kitchen", "Order from your table"]}
        art={<div className="hero-art" aria-hidden="true"><img src="/logo.png" alt="" /></div>} />

      <section className="info-sec" aria-labelledby="why-h">
        <h2 id="why-h">What makes us different</h2>
        <ul className="value-grid">
          {VALUES.map(([icon, h, t]) => (
            <li key={h}><span className="value-ic">{icon}</span><h3>{h}</h3><p>{t}</p></li>
          ))}
        </ul>
      </section>

      <section className="info-sec" aria-labelledby="steps-h">
        <h2 id="steps-h">From order to plate</h2>
        <ol className="steps">
          {STEPS.map(([h, t], i) => (
            <li key={h}><span className="step-num">{i + 1}</span><h3>{h}</h3><p>{t}</p></li>
          ))}
        </ol>
      </section>

      <Ask title="Want to say hello?" text="Feedback, ideas or a big group order. We'd love to hear it."
        to="/contact" label="Contact us" />
    </main>
  );
}

function Contact() {
  const links = contactLinks();
  return (
    <main className="wrap info-page">
      <Hero tag="Contact us" title="We'd love to hear from you"
        intro="Questions, feedback or a big group order? Pick whatever's easiest for you."
        points={[SITE.hours, "Group orders welcome", "Order help at the counter"]} />

      <div className="contact-grid">
        <section className="info-sec" aria-labelledby="reach-h">
          <h2 id="reach-h">Reach us</h2>
          {links.length > 0 ? (
            <ul className="contact-cards">
              {links.map(({icon, label, text, ...a}) => (
                <li key={label}><a {...a}>
                  <span className="value-ic"><Icon d={ICONS[icon]} size={22} /></span>
                  <span className="contact-txt"><b>{label}</b>{text}</span>
                  <Arrow size={18} />
                </a></li>
              ))}
            </ul>
          ) : (
            <div className="contact-empty">
              <span className="value-ic"><Icon d={ICONS.pin} size={22} /></span>
              <p><b>Find us at the counter</b>Our staff are happy to help with anything.</p>
            </div>
          )}
          {SITE.address && !SITE.mapsUrl && <p className="muted">{SITE.address}</p>}
        </section>

        <aside className="help-card" aria-labelledby="help-h">
          <span className="value-ic"><Icon d={TICKET} size={22} /></span>
          <h2 id="help-h">Problem with an order?</h2>
          <ol>{HELP.map((t, i) => <li key={t}><span>{i + 1}</span>{t}</li>)}</ol>
        </aside>
      </div>
    </main>
  );
}

export default function Info({page}) {
  if (page === "about") return <About />;
  if (page === "contact") return <Contact />;
  return <Legal page={page} />;
}

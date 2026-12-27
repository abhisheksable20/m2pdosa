import {Link, useLocation} from "react-router-dom";
import {api, useLoad} from "../api";
import {SITE, tel, wa, fmtPhone} from "../site";
import {Arrow, Clock, Icon, P} from "./icons";

export const ICONS = {
  Instagram: P.instagram, Facebook: P.facebook, YouTube: P.youtube, WhatsApp: P.whatsapp,
  pin: P.pin, dir: P.dir, mail: P.mail, phone: P.phone,
};
const EXPLORE = [["/about", "About us"], ["/contact", "Contact us"], ["/menu", "Menu"],
  ["/my-orders", "My orders"]];
const LEGAL = [["/terms", "Terms & conditions"], ["/privacy", "Privacy policy"],
  ["/refunds", "Refund & cancellation"], ["/shipping", "Shipping & delivery"]];
// Pages that already lead to ordering, or have their own buttons, don't need
// the "See the menu" card.
const NO_CTA = /^\/(menu|checkout|order\/|my-orders|recover|feed-me)/;
// Until the kitchen has orders to measure, assume one dish takes this long.
const DISH_MIN = 7;
const COLLECT = "Order from your phone, then collect at the counter when your token is ready.";

const ext = {target: "_blank", rel: "noopener noreferrer"};

// Only the contact options that have been filled in, in site.js.
export const contactLinks = () => [
  SITE.phone && {icon: "phone", label: "Call", text: fmtPhone(SITE.phone), href: tel(SITE.phone)},
  SITE.mapsUrl && {icon: "dir", label: "Directions", text: SITE.address, href: SITE.mapsUrl, ...ext},
  SITE.whatsapp && {icon: "WhatsApp", label: "WhatsApp", text: fmtPhone(SITE.whatsapp),
    href: wa(SITE.whatsapp), ...ext},
  SITE.email && {icon: "mail", label: "Email", text: SITE.email, href: `mailto:${SITE.email}`},
].filter(Boolean);

const Links = ({title, items}) => (
  <nav aria-label={title}>
    <h2 className="foot-label">{title}</h2>
    <ul>{items.map(([to, label]) => <li key={to}><Link to={to}>{label}</Link></li>)}</ul>
  </nav>
);

export default function Footer() {
  const {pathname} = useLocation();
  const cta = !NO_CTA.test(pathname);
  const kitchen = useLoad(() => cta ? api("/kitchen") : Promise.resolve(null),
    [cta, pathname]).data;
  // A new order waits for the queue, then for its own dish.
  const mins = kitchen && kitchen.waitMin + (kitchen.avgPrepMin || DISH_MIN);
  const actions = contactLinks();
  const social = Object.entries(SITE.social).filter(([, url]) => url);
  if (SITE.whatsapp) social.push(["WhatsApp", wa(SITE.whatsapp)]);

  return (
    <footer className={`site-foot ${cta ? "with-cta" : ""}`}>
      {cta && (
        <div className="wrap foot-cta-wrap">
          <div className="foot-cta">
            {kitchen && !kitchen.open ? (
              <div>
                <p className="foot-cta-title">We're closed right now</p>
                <p>Have a look at the menu and order next time you're here.</p>
              </div>
            ) : kitchen ? (
              <div>
                <span className="open-pill"><i />Open now</span>
                <p className="foot-cta-title">Hot dosas in about {mins}{"\u00a0"}min</p>
                <p>{COLLECT}</p>
              </div>
            ) : (
              <div>
                <p className="foot-cta-title">Fresh off the tawa, made for you</p>
                <p>{COLLECT}</p>
              </div>
            )}
            <Link to="/menu" className="foot-cta-btn">See the menu<span><Arrow size={18} /></span></Link>
          </div>
        </div>
      )}
      <div className="foot-body">
        <div className="wrap foot-grid">
          <div className="foot-brand">
            <Link to="/" className="foot-logo">
              <img src="/logo.png" alt="" width="52" height="52" loading="lazy" />
              <span>{SITE.name}<small>Fusion Dosa's & Frankie's</small></span>
            </Link>
            <p className="foot-tag">{SITE.tagline}</p>
            {actions.length > 0 && (
              <div className="foot-actions">
                {actions.filter((a) => a.icon !== "mail").map(({icon, label, text, ...a}) => (
                  <a key={label} {...a}><Icon d={ICONS[icon]} size={22} />{label}</a>
                ))}
              </div>
            )}
            {social.length > 0 && (
              <div className="foot-social">
                {social.map(([name, url]) => (
                  <a key={name} href={url} {...ext} aria-label={name}>
                    <Icon d={ICONS[name]} size={19} />
                  </a>
                ))}
              </div>
            )}
          </div>
          <Links title="Explore" items={EXPLORE} />
          <Links title="Legal" items={LEGAL} />
          {(SITE.address || SITE.phone || SITE.email || SITE.hours) && (
            <div className="foot-visit">
              <h2 className="foot-label">Visit us</h2>
              <ul>
                {SITE.address && <li><Icon d={ICONS.pin} size={17} />{SITE.address}</li>}
                {SITE.phone && <li><Icon d={ICONS.phone} size={17} />
                  <a href={tel(SITE.phone)}>{fmtPhone(SITE.phone)}</a></li>}
                {SITE.email && <li><Icon d={ICONS.mail} size={17} />
                  <a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>}
                {SITE.hours && <li><Clock size={17} />{SITE.hours}</li>}
              </ul>
            </div>
          )}
        </div>
        <div className="foot-bottom">
          <div className="wrap">
            <p><span>© {new Date().getFullYear()} {SITE.name}</span><span>Prices include taxes</span></p>
            <span className="veg" role="img" aria-label="Pure veg" title="Pure veg" />
          </div>
        </div>
      </div>
    </footer>
  );
}

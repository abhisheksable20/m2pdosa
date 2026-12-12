import {Link, useLocation} from "react-router-dom";
import {SITE, tel, wa, fmtPhone} from "../site";
import {Arrow, Clock, Icon, NAV_ICONS} from "./icons";

export const ICONS = {
  Instagram: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM17.5 6.5h.01",
  Facebook: "M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z",
  YouTube: "M6 5h12a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4zM10 9l5 3-5 3z",
  WhatsApp: "M3 21l1.6-4.6A9 9 0 1 1 8 20zM9 9c0 3 3 6 6 6l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z",
  pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  dir: "m3 11 18-8-8 18-2-8z",
  mail: "M3 5h18v14H3zM3 7l9 6 9-6",
  phone: NAV_ICONS.phone,
};

const EXPLORE = [["/about", "About us"], ["/contact", "Contact us"], ["/menu", "Menu"],
  ["/my-orders", "My orders"]];
const LEGAL = [["/terms", "Terms & conditions"], ["/privacy", "Privacy policy"],
  ["/refunds", "Refund & cancellation"]];
// Pages that already lead to ordering don't need the "See the menu" card.
const NO_CTA = /^\/(menu|checkout|order\/)/;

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
  const actions = contactLinks();
  const social = Object.entries(SITE.social).filter(([, url]) => url);
  if (SITE.whatsapp) social.push(["WhatsApp", wa(SITE.whatsapp)]);

  return (
    <footer className={`site-foot ${cta ? "with-cta" : ""}`}>
      {cta && (
        <div className="wrap foot-cta-wrap">
          <div className="foot-cta">
            <div>
              <p className="foot-cta-title">Hungry? Skip the line.</p>
              <p>Order from your table — we'll call your token when it's hot.</p>
            </div>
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

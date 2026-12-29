// Restaurant details used by the footer and the About, Contact and legal pages.
// Leave a value empty ("") to hide it everywhere.
export const SITE = {
  name: "Mumbai 2 Pune Dosa",
  legalName: "Asha Suresh Sable",              // registered business or owner name, as in your Razorpay KYC
  tagline: "Street-style dosas from Mumbai, made fresh on the tawa in Pune.",
  address: "Streets of Europe, 24, Maan Rd, Phase 1, Rajiv Gandhi Infotech Park, Pune, Maharashtra 411057",      // e.g. "Shop 4, FC Road, Shivajinagar, Pune 411005"
  mapsUrl: "https://maps.app.goo.gl/vSq1tusxFzCFpFuz8",      // Google Maps share link for the shop
  phone: "8793416073",        // 10 digits; also change "telephone" in public/index.html
  whatsapp: "8793416073",     // 10 digits; often the same as phone
  email: "mumbai2pune84@gmail.com",
  hours: "Open daily · 10 am - 11 pm",        // e.g. "Open daily · 8 am – 11 pm"
  social: {
    Instagram: "https://www.instagram.com/mumbai2punedosa",  // full profile link
    Facebook: "",
    YouTube: "",
  },
  legalUpdated: "19 December 2026",
};

export const tel = (n) => `tel:+91${n}`;
export const wa = (n) => `https://wa.me/91${n}`;
export const fmtPhone = (n) => `+91 ${n.slice(0, 5)} ${n.slice(5)}`;

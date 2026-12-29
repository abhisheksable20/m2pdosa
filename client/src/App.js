import {lazy, Suspense, useEffect} from "react";
import {Route, Routes, useLocation} from "react-router-dom";
import {CartProvider} from "./cart";
import Header from "./components/Header";
import BasketBar from "./components/BasketBar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import Menu from "./pages/Menu";
import {PageSkeleton} from "./components/Skeleton";
import {SITE} from "./site";

// Pages off the first-visit path load on demand. Customers never download
// the admin panel or the Firebase Auth library.
const Checkout = lazy(() => import("./pages/Checkout"));
const Order = lazy(() => import("./pages/Order"));
const MyOrders = lazy(() => import("./pages/MyOrders"));
const Recover = lazy(() => import("./pages/Recover"));
const FeedMe = lazy(() => import("./pages/FeedMe"));
const Info = lazy(() => import("./pages/Info"));
const AdminApp = lazy(() => import("./admin/AdminApp"));

const loading = <PageSkeleton />;

const TITLES = {
  "/menu": "Menu", "/checkout": "Checkout", "/my-orders": "My orders",
  "/recover": "Find my orders", "/feed-me": "Feed me", "/about": "About us",
  "/contact": "Contact", "/terms": "Terms", "/privacy": "Privacy",
  "/refunds": "Refunds", "/shipping": "Shipping & delivery",
};

function Shop() {
  const {pathname} = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0); // new page starts at the top
    const t = pathname.startsWith("/order/") ? "Your order" : TITLES[pathname];
    document.title = t ? `${t} · ${SITE.name}` : `${SITE.name} · Order dosas online`;
    document.querySelector("link[rel=canonical]").href =
      `https://mumbai2punedosa.com${TITLES[pathname] ? pathname : "/"}`;
  }, [pathname]);
  return (
    <CartProvider>
      <Header />
      <Suspense fallback={loading}>
        <Routes>
          <Route index element={<Home />} />
          <Route path="menu" element={<Menu />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order/:id" element={<Order />} />
          <Route path="my-orders" element={<MyOrders />} />
          <Route path="recover" element={<Recover />} />
          <Route path="feed-me" element={<FeedMe />} />
          {["about", "contact", "terms", "privacy", "refunds", "shipping"].map((p) => (
            <Route key={p} path={p} element={<Info page={p} />} />))}
          <Route path="*" element={<Home />} />
        </Routes>
      </Suspense>
      <Footer />
      {/* Phones: the basket stays one tap away on every page. The menu,
          checkout and Feed me show their own. */}
      {!["/menu", "/checkout", "/feed-me"].includes(pathname) && <BasketBar className="basket-phone" />}
    </CartProvider>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={
        <Suspense fallback={loading}><AdminApp /></Suspense>} />
      <Route path="/*" element={<Shop />} />
    </Routes>
  );
}

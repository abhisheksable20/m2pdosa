import {lazy, Suspense} from "react";
import {Route, Routes} from "react-router-dom";
import {CartProvider} from "./cart";
import Header from "./components/Header";
import Home from "./pages/Home";
import Menu from "./pages/Menu";

// Pages off the first-visit path load on demand. Customers never download
// the admin panel or the Firebase Auth library.
const Checkout = lazy(() => import("./pages/Checkout"));
const Order = lazy(() => import("./pages/Order"));
const MyOrders = lazy(() => import("./pages/MyOrders"));
const Recover = lazy(() => import("./pages/Recover"));
const FeedMe = lazy(() => import("./pages/FeedMe"));
const AdminApp = lazy(() => import("./admin/AdminApp"));

const loading = <main className="wrap"><p>Loading…</p></main>;

function Shop() {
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
          <Route path="*" element={<Home />} />
        </Routes>
      </Suspense>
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

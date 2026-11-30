import {lazy, Suspense} from "react";
import {Route, Routes} from "react-router-dom";
import {CartProvider} from "./cart";
import Header from "./components/Header";
import Home from "./pages/Home";
import Menu from "./pages/Menu";

// Pages off the first-visit path load on demand.
const Checkout = lazy(() => import("./pages/Checkout"));
const Order = lazy(() => import("./pages/Order"));
const MyOrders = lazy(() => import("./pages/MyOrders"));
const Recover = lazy(() => import("./pages/Recover"));

export default function App() {
  return (
    <CartProvider>
      <Header />
      <Suspense fallback={<main className="wrap"><p>Loading…</p></main>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/menu" element={<Menu />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order/:id" element={<Order />} />
          <Route path="/my-orders" element={<MyOrders />} />
          <Route path="/recover" element={<Recover />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </Suspense>
    </CartProvider>
  );
}

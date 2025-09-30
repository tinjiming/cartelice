import { Routes, Route } from "react-router-dom";
import { AuthProvider } from "./pages/authcontext.jsx";
import './styles/index.css'
import Index from "./index.jsx";
import H_Navbar from './pages/header_nav.jsx';
import Header from './pages/header.jsx';
import Footer from './pages/footer.jsx';
import Login from './pages/login.jsx';
import Register from './pages/register.jsx';
import Member from './pages/member.jsx';
import UpdateInfo from './pages/updateinfo.jsx';
import AllRestaurants from './pages/allrestaurant.jsx';
import RestaurantsDetail from './pages/RestaurantsDetail.jsx';
import UserTerms from './pages/userTerms.jsx';
import PrivacyTerns from './pages/PrivacyTerns.jsx';
import { HistoryProvider } from "./pages/historycontext";
import TicketPage from "./pages/ticket.jsx";
import ForgetPassword from "./pages/forgetPassword.jsx";
import GoogleChoice from "./pages/googlechoice.jsx";
import GoogleBind from "./pages/googlebind.jsx";
import GoogleRegister from "./pages/googleregister.jsx";
import RestaurantAddForm from "./pages/RestaurantAddForm.jsx";
import RestaurantBackstage from "./pages/restaurantbackstage.jsx";
import { LanguageProvider } from "./pages/LanguageContext.jsx";
import ProtectedRoute from "./pages/ProtectedRoute";
import RestaurantEditForm from "./pages/RestaurantEditForm.jsx";
import { useLocation } from "react-router-dom";
import React, { useEffect, useState } from "react";

function App() {
  const location = useLocation();
  const [fadeOut, setFadeOut] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [fill, setFill] = useState(0);

  useEffect(() => {
    if (location.pathname === "/") {
      const timer = setTimeout(() => {
        setFadeOut(true);
        setTimeout(() => setHidden(true), 1000);
      }, 3000);
      const interval = setInterval(() => {
        setFill((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            return 100;
          }
          return prev + 2;
        });
      }, 60);

      return () => {
        clearTimeout(timer);
        clearInterval(interval);
      }
    }
  }, [location]);

  return (
    <HistoryProvider>
      <AuthProvider>
        <LanguageProvider>
          {location.pathname === "/" && !hidden && (
            <div className={`flex justify-center items-center fixed inset-0 z-[9999] bg-michelin transition-opacity duration-1000 ease-in-out pointer-events-none ${fadeOut ? "opacity-0" : "opacity-100"}`}>
              <div className="relative w-40 h-40">
                <img className="absolute bottom-0 w-full h-full transition-all duration-100 ease-linear"
                  style={{ clipPath: `inset(${100 - fill}% 0 0 0)` }} src="/backgrounds/michelin.svg"
                />
              </div>
            </div>
          )}
          <header>
            <Header />
          </header>

          <div className="pt-[var(--header-height)]">
            <nav>
              <H_Navbar />
            </nav>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/login/" element={<Login />} />
              <Route path="/login/googlechoice/" element={<GoogleChoice />} />
              <Route path="/login/googlebind/" element={<GoogleBind />} />
              <Route path="/login/googleregister/" element={<GoogleRegister />} />
              <Route path="/updateinfo/" element={<UpdateInfo />} />
              <Route path="/register/" element={<Register />} />
              <Route path="/forget/" element={<ForgetPassword />} />
              <Route path="/member/" element={
                <ProtectedRoute role="user">
                  <Member />
                </ProtectedRoute>
              } />
              <Route path="/allrestaurant/" element={<AllRestaurants />} />
              <Route path="/restaurant/:id" element={<RestaurantsDetail />} />
              <Route path="/userTerms" element={<UserTerms />} />
              <Route path="/privacyTerms" element={<PrivacyTerns />} />
              <Route path="/ticket/:id" element={<TicketPage />} />
              <Route path="/restaurantbackstage/" element={
                <ProtectedRoute role="restaurant">
                  <RestaurantBackstage />
                </ProtectedRoute>
              } />
              <Route path="/restaurantaddform/" element={
                <ProtectedRoute role="admin">
                  <RestaurantAddForm />
                </ProtectedRoute>
              } />
              <Route path="/restauranteditform/" element={
                <ProtectedRoute role="admin">
                  <RestaurantEditForm />
                </ProtectedRoute>
              } />
            </Routes>
            <footer>
              <Footer />
            </footer>
          </div>
        </LanguageProvider>
      </AuthProvider>
    </HistoryProvider>
  );
}
export default App;

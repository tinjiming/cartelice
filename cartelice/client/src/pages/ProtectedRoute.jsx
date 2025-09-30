import { Navigate } from "react-router-dom";

export default function ProtectedRoute({ children, role }) {
  const userRole = sessionStorage.getItem("role");

  if (role !== "restaurant" && userRole === "restaurant") {
    return <Navigate to="/restaurantbackstage/" replace />;
  }

  if (role !== "admin" && userRole === "admin") {
    return <Navigate to="/restaurantaddform/" replace />;
  }

  return children;
}
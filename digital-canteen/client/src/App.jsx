import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { Navbar } from './components/layout/Navbar.jsx';
import { ProtectedRoute } from './components/layout/ProtectedRoute.jsx';
import { LoginPage } from './pages/auth/LoginPage.jsx';
import { RegisterPage } from './pages/auth/RegisterPage.jsx';
import { MenuPage } from './pages/student/MenuPage.jsx';
import { CartCheckoutPage } from './pages/student/CartCheckoutPage.jsx';
import { OrderTrackingPage } from './pages/student/OrderTrackingPage.jsx';
import { OrderHistoryPage } from './pages/student/OrderHistoryPage.jsx';
import { KitchenQueuePage } from './pages/kitchen/KitchenQueuePage.jsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.jsx';
import { AdminMenuPage } from './pages/admin/AdminMenuPage.jsx';
import { AdminStaffPage } from './pages/admin/AdminStaffPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <div className="min-h-screen bg-stone-50">
              <Navbar />
              <main>
                <Routes>
                  {/* Public routes */}
                  <Route path="/" element={<MenuPage />} />
                  <Route path="/cart" element={<CartCheckoutPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />

                  {/* Student routes */}
                  <Route
                    path="/orders"
                    element={
                      <ProtectedRoute allowedRoles={['STUDENT']}>
                        <OrderHistoryPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/orders/:id"
                    element={
                      <ProtectedRoute allowedRoles={['STUDENT', 'KITCHEN', 'ADMIN']}>
                        <OrderTrackingPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Kitchen & Admin routes */}
                  <Route
                    path="/kitchen"
                    element={
                      <ProtectedRoute allowedRoles={['KITCHEN', 'ADMIN']}>
                        <KitchenQueuePage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Admin routes */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute allowedRoles={['ADMIN']}>
                        <AdminDashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/menu"
                    element={
                      <ProtectedRoute allowedRoles={['ADMIN']}>
                        <AdminMenuPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/staff"
                    element={
                      <ProtectedRoute allowedRoles={['ADMIN']}>
                        <AdminStaffPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Fallback */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>
            </div>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

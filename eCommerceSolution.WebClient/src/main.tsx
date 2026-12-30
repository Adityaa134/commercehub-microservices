import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store';
import './index.css';
import App from './App';
import { AdminLayout, ProtectedRoute } from './components';
import { ProductsPage, ProductListingPage, ProductDetailsPage, TrendingPage, LoginPage, RegisterPage, ForgotPasswordPage, VerifyEmailPage, ConfirmEmailPage, CartPage, WishlistPage, CheckoutPage, OrdersPage, OrderDetailsPage, AdminProductsPage, AdminProductFormPage, AdminCategoriesPage, AdminCategoryFormPage, AdminOrdersPage, AdminOrderDetailsPage, NotFoundPage } from './pages';

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      {
        index: true,
        element: <ProductsPage />,
      },
      {
        path: 'products',
        element: <ProductListingPage />,
      },
      {
        path: 'products/:productId',
        element: <ProductDetailsPage />,
      },
      {
        path: 'trending',
        element: <TrendingPage />,
      },
      {
        path: 'cart',
        element: <CartPage />,
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: 'checkout',
            element: <CheckoutPage />,
          },
          {
            path: 'orders',
            element: <OrdersPage />,
          },
          {
            path: 'orders/:orderId',
            element: <OrderDetailsPage />,
          },
          {
            path: 'wishlist',
            element: <WishlistPage />,
          },
        ],
      },
      {
        path: 'login',
        element: <LoginPage />,
      },
      {
        path: 'register',
        element: <RegisterPage />,
      },
      {
        path: 'verify-email',
        element: <VerifyEmailPage />,
      },
      {
        path: 'confirm-email',
        element: <ConfirmEmailPage />,
      },
      {
        path: 'forgot-password',
        element: <ForgotPasswordPage />,
      },
      {
        element: <ProtectedRoute allowedRoles={['Admin']} />,
        children: [
          {
            path: 'admin',
            element: <AdminLayout />,
            children: [
              {
                index: true,
                element: <Navigate to="/admin/products" replace />,
              },
              {
                path: 'products',
                element: <AdminProductsPage />,
              },
              {
                path: 'products/new',
                element: <AdminProductFormPage />,
              },
              {
                path: 'products/:productId/edit',
                element: <AdminProductFormPage />,
              },
              {
                path: 'categories',
                element: <AdminCategoriesPage />,
              },
              {
                path: 'categories/new',
                element: <AdminCategoryFormPage />,
              },
              {
                path: 'categories/:categoryId/edit',
                element: <AdminCategoryFormPage />,
              },
              {
                path: 'orders',
                element: <AdminOrdersPage />,
              },
              {
                path: 'orders/:orderId',
                element: <AdminOrderDetailsPage />,
              },
              {
                path: '*',
                element: <Navigate to="/admin/products" replace />,
              },
            ],
          },
        ],
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  </StrictMode>
);

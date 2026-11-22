import { useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import { RootState } from '../../store';
import { Orders } from '../../components';

export function OrdersPage() {
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to="/login?redirect=/orders" replace />;
  }

  return <Orders />;
}

export default OrdersPage;

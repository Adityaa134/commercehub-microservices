import { useSelector } from 'react-redux';
import { Navigate, useParams } from 'react-router-dom';
import { RootState } from '../../store';
import { OrderDetails } from '../../components';

export function OrderDetailsPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to={`/login?redirect=/orders/${orderId || ''}`} replace />;
  }

  return <OrderDetails />;
}

export default OrderDetailsPage;

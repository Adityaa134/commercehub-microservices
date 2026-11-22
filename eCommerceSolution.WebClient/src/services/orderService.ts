import axiosInstance from './axios';
import {
  OrderResponse,
  OrderAddRequest,
  OrderQueryParameters,
} from '../types/order.types';

export class OrderService {
  async createOrder(data: OrderAddRequest): Promise<OrderResponse> {
    const response = await axiosInstance.post<OrderResponse>('/api/orders', data);
    return response.data;
  }

  async getOrderById(orderId: string): Promise<OrderResponse> {
    const response = await axiosInstance.get<OrderResponse>(`/api/orders/${orderId}`);
    return response.data;
  }

  async getUserOrders(params?: OrderQueryParameters): Promise<OrderResponse[]> {
    const response = await axiosInstance.get<OrderResponse[]>('/api/orders', {
      params,
    });
    return response.data;
  }

  async cancelOrder(orderId: string): Promise<OrderResponse> {
    const response = await axiosInstance.patch<OrderResponse>(
      `/api/orders/${orderId}/cancel`
    );
    return response.data;
  }
}

export const orderService = new OrderService();
export default orderService;

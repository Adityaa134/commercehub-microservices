import axiosInstance from './axios';
import {
  OrderResponse,
  AdminOrderResponse,
  OrderAddRequest,
  OrderQueryParameters,
  AdminOrderQueryParameters,
  OrderStatusUpdateRequest,
} from '../types/order.types';
import { PagedResult } from '../types/product.types';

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

  async getOrdersAdmin(params?: AdminOrderQueryParameters): Promise<PagedResult<AdminOrderResponse>> {
    const response = await axiosInstance.get<PagedResult<AdminOrderResponse>>('/api/orders/admin', {
      params,
    });
    return response.data;
  }

  async getOrderByIdAdmin(orderId: string): Promise<OrderResponse> {
    const response = await axiosInstance.get<OrderResponse>(`/api/orders/admin/${orderId}`);
    return response.data;
  }

  async updateOrderStatus(orderId: string, data: OrderStatusUpdateRequest): Promise<OrderResponse> {
    const response = await axiosInstance.patch<OrderResponse>(
      `/api/orders/${orderId}/status`,
      data
    );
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

import axiosInstance from './axios';
import {
  ProductAddRequest,
  ProductUpdateRequest,
  ProductStatusUpdateRequest,
  ProductResponse,
  ProductQueryParameters,
  AdminProductQueryParameters,
  PagedResult,
} from '../types/product.types';

export const productService = {
  getProducts: async (params?: ProductQueryParameters): Promise<PagedResult<ProductResponse>> => {
    const response = await axiosInstance.get<PagedResult<ProductResponse>>('/api/products', {
      params,
    });
    return response.data;
  },

  getProductsAdmin: async (
    params?: AdminProductQueryParameters
  ): Promise<PagedResult<ProductResponse>> => {
    const response = await axiosInstance.get<PagedResult<ProductResponse>>('/api/products/admin', {
      params,
    });
    return response.data;
  },

  getProductById: async (productId: string): Promise<ProductResponse> => {
    const response = await axiosInstance.get<ProductResponse>(`/api/products/${productId}`);
    return response.data;
  },

  getProductByIdAdmin: async (productId: string): Promise<ProductResponse> => {
    const response = await axiosInstance.get<ProductResponse>(`/api/products/admin/${productId}`);
    return response.data;
  },

  addProduct: async (data: ProductAddRequest | FormData): Promise<ProductResponse> => {
    const response = await axiosInstance.post<ProductResponse>('/api/products', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  updateProduct: async (
    productId: string,
    data: ProductUpdateRequest | FormData
  ): Promise<ProductResponse> => {
    const response = await axiosInstance.put<ProductResponse>(`/api/products/${productId}`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  updateProductStatus: async (
    productId: string,
    data: ProductStatusUpdateRequest
  ): Promise<ProductResponse> => {
    const response = await axiosInstance.patch<ProductResponse>(
      `/api/products/${productId}/status`,
      data
    );
    return response.data;
  },
};

export default productService;

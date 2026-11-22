import axiosInstance from './axios';
import {
  AddressResponse,
  AddAddressRequest,
  UpdateAddressRequest,
} from '../types/address.types';

export class AddressService {
  async getUserAddresses(): Promise<AddressResponse[]> {
    const response = await axiosInstance.get<AddressResponse[]>('/api/address');
    return response.data;
  }

  async getAddressById(addressId: string): Promise<AddressResponse> {
    const response = await axiosInstance.get<AddressResponse>(`/api/address/${addressId}`);
    return response.data;
  }

  async addAddress(data: AddAddressRequest): Promise<AddressResponse> {
    const response = await axiosInstance.post<AddressResponse>('/api/address', data);
    return response.data;
  }

  async updateAddress(
    addressId: string,
    data: UpdateAddressRequest
  ): Promise<AddressResponse> {
    const response = await axiosInstance.put<AddressResponse>(
      `/api/address/${addressId}`,
      data
    );
    return response.data;
  }

  async deleteAddress(addressId: string): Promise<void> {
    await axiosInstance.delete(`/api/address/${addressId}`);
  }

  async setDefaultAddress(addressId: string): Promise<AddressResponse> {
    const response = await axiosInstance.patch<AddressResponse>(
      `/api/address/${addressId}/set-default`
    );
    return response.data;
  }
}

export const addressService = new AddressService();
export default addressService;

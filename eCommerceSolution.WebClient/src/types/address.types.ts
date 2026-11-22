export enum AddressType {
  Home = 0,
  Work = 1,
  Other = 2,
}

export type AddressTypeString = 'Home' | 'Work' | 'Other';

export interface AddressResponse {
  addressId: string;
  userId: string;
  fullName: string;
  phoneNumber: string;
  pinCode: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  landmark?: string | null;
  type: string;
  isDefault: boolean;
}

export interface AddAddressRequest {
  fullName: string;
  phoneNumber: string;
  pinCode: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  landmark?: string | null;
  type: AddressType | number | string;
  isDefault?: boolean;
}

export interface UpdateAddressRequest {
  fullName: string;
  phoneNumber: string;
  pinCode: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  landmark?: string | null;
  type: AddressType | number | string;
}

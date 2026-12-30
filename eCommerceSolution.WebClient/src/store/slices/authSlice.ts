import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { UserProfileResponse } from '../../types/user.types';

export interface AuthState {
  user: UserProfileResponse | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
}

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isInitialized: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<UserProfileResponse>) => {
      state.user = action.payload;
      state.isAuthenticated = true;
      state.isInitialized = true;
    },
    logout: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.isInitialized = true;
    },
    setAuthInitialized: (state) => {
      state.isInitialized = true;
    },
  },
});

export const { setUser, logout, setAuthInitialized } = authSlice.actions;
export default authSlice.reducer;


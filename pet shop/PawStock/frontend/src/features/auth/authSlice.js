import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api from '@/services/api';
import { ENDPOINTS } from '@/services/endpoints';

export const loginUser = createAsyncThunk(
  'auth/loginUser',
  async ({ email, password }, { rejectWithValue }) => {
    try {
      const res = await api.post(ENDPOINTS.AUTH.LOGIN, { email, password });
      const { user, permissions, accessToken, refreshToken } = res.data.data;
      localStorage.setItem('pawstock_access_token', accessToken);
      if (refreshToken) {
        localStorage.setItem('pawstock_refresh_token', refreshToken);
      }
      return { user, permissions };
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || 'Unable to sign in. Check your credentials.'
      );
    }
  }
);

export const fetchCurrentUser = createAsyncThunk(
  'auth/fetchCurrentUser',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get(ENDPOINTS.AUTH.ME);
      return res.data.data;
    } catch (err) {
      localStorage.removeItem('pawstock_access_token');
      localStorage.removeItem('pawstock_refresh_token');
      return rejectWithValue(err.response?.data?.message || 'Session expired');
    }
  }
);

export const logoutUser = createAsyncThunk('auth/logoutUser', async () => {
  const refreshToken = localStorage.getItem('pawstock_refresh_token');
  try {
    await api.post(ENDPOINTS.AUTH.LOGOUT, { refreshToken });
  } catch {
    // Clear local session regardless of server response
  } finally {
    localStorage.removeItem('pawstock_access_token');
    localStorage.removeItem('pawstock_refresh_token');
  }
});

const initialState = {
  user: null,
  permissions: [],
  businessSettings: null,
  isAuthenticated: false,
  initializing: Boolean(localStorage.getItem('pawstock_access_token')),
  loading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearAuthError(state) {
      state.error = null;
    },
    setBusinessSettings(state, action) {
      state.businessSettings = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.permissions = action.payload.permissions || [];
        state.initializing = false;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchCurrentUser.pending, (state) => {
        state.initializing = true;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.initializing = false;
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.permissions = action.payload.permissions || [];
        state.businessSettings = action.payload.businessSettings || null;
      })
      .addCase(fetchCurrentUser.rejected, (state) => {
        state.initializing = false;
        state.isAuthenticated = false;
        state.user = null;
        state.permissions = [];
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.isAuthenticated = false;
        state.user = null;
        state.permissions = [];
        state.businessSettings = null;
      });
  },
});

export const { clearAuthError, setBusinessSettings } = authSlice.actions;
export default authSlice.reducer;

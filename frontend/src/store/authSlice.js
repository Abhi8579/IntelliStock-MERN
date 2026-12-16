import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api, setAccessToken } from '../services/api';

export const hydrateSession = createAsyncThunk('auth/hydrate', async (_, { rejectWithValue }) => {
  try {
    const res = await api.post('/auth/refresh');
    const { user, accessToken } = res.data.data;
    setAccessToken(accessToken);
    return { user, accessToken };
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'No active session');
  }
});

export const loginPortal = createAsyncThunk(
  'auth/loginPortal',
  async ({ identifier, password, portal, rememberMe }, { rejectWithValue }) => {
    try {
      const res = await api.post('/auth/login', { identifier, password, portal, rememberMe });
      const { user, accessToken } = res.data.data;
      setAccessToken(accessToken);
      return { user, accessToken };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Login failed');
    }
  }
);

export const registerInitialAdmin = createAsyncThunk(
  'auth/registerInitialAdmin',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await api.post('/auth/register-admin', payload);
      const { user, accessToken } = res.data.data;
      setAccessToken(accessToken);
      return { user, accessToken };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Registration failed');
    }
  }
);

export const logoutUser = createAsyncThunk('auth/logout', async () => {
  try {
    await api.post('/auth/logout');
  } finally {
    setAccessToken(null);
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    accessToken: null,
    loading: false,
    hydrated: false,
    error: null,
  },
  reducers: {
    setUser(state, action) {
      state.user = action.payload;
    },
    clearAuth(state) {
      state.user = null;
      state.accessToken = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydrateSession.pending, (state) => {
        state.loading = true;
      })
      .addCase(hydrateSession.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.loading = false;
        state.hydrated = true;
      })
      .addCase(hydrateSession.rejected, (state) => {
        state.user = null;
        state.accessToken = null;
        state.loading = false;
        state.hydrated = true;
      })
      .addCase(loginPortal.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginPortal.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.loading = false;
        state.hydrated = true;
      })
      .addCase(loginPortal.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(registerInitialAdmin.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerInitialAdmin.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.loading = false;
        state.hydrated = true;
      })
      .addCase(registerInitialAdmin.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.accessToken = null;
        state.error = null;
      });
  },
});

export const { setUser, clearAuth } = authSlice.actions;
export default authSlice.reducer;

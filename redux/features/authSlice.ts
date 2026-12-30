import API from "@/lib/api";
import { getOrCreateGuest, saveGuest } from "@/lib/guest";
import { getApiErrorMessage } from "@/lib/get-api-error";
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import Cookies from "js-cookie";

export interface User {
  _id: string;
  email: string;
  name: string;
  avatar?: string;
  isGuest?: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface PendingRegistration {
  registrationId: string;
  email: string;
  /** Số giây phải chờ trước khi gửi lại mã */
  resendAfter: number;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  error: string | null;
}

export const initialState: AuthState = {
  user: null,
  token: null,
  loading: false,
  error: null,
};

const saveToken = (token: string) =>
  Cookies.set("token", token, {
    expires: 1,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

// ================================
// LOGIN
// ================================

export const login = createAsyncThunk<
  AuthResponse,
  LoginPayload,
  {
    rejectValue: string;
  }
>("auth/login", async (data, thunkAPI) => {
  try {
    const response = await API.post<AuthResponse>("/auth/login", data);

    const result = response.data;

    saveToken(result.token);

    return result;
  } catch (error) {
    return thunkAPI.rejectWithValue(getApiErrorMessage(error, "Login failed"));
  }
});

// ================================
// GUEST LOGIN
// ================================

export const loginAsGuest = createAsyncThunk<
  AuthResponse,
  void,
  { rejectValue: string }
>("auth/guest", async (_, thunkAPI) => {
  try {
    const guest = getOrCreateGuest();
    const { data } = await API.post<AuthResponse>("/auth/guest", {
      deviceId: guest.deviceId,
    });
    saveGuest({ ...guest, userId: data.user._id, name: data.user.name });
    saveToken(data.token);
    return data;
  } catch (error) {
    // Máy chủ bản cũ chưa có đường dẫn này
    if (isAxiosError(error) && error.response?.status === 404)
      return thunkAPI.rejectWithValue(
        "Tài khoản khách chưa mở, vui lòng thử lại sau",
      );
    return thunkAPI.rejectWithValue(
      getApiErrorMessage(error, "Không vào được bằng tài khoản khách"),
    );
  }
});

// ================================
// REGISTER (bước 1: gửi mã, bước 2: nhập mã mới tạo tài khoản)
// ================================

export const register = createAsyncThunk<
  PendingRegistration,
  RegisterPayload,
  { rejectValue: string }
>("auth/register", async (data, thunkAPI) => {
  try {
    const response = await API.post<PendingRegistration>(
      "/auth/register",
      data,
    );
    return response.data;
  } catch (error) {
    return thunkAPI.rejectWithValue(
      getApiErrorMessage(error, "Đăng ký thất bại"),
    );
  }
});

export const verifyRegistration = createAsyncThunk<
  AuthResponse,
  { registrationId: string; code: string },
  { rejectValue: string }
>("auth/verifyRegistration", async (data, thunkAPI) => {
  try {
    const response = await API.post<AuthResponse>(
      "/auth/register/verify",
      data,
    );
    saveToken(response.data.token);
    return response.data;
  } catch (error) {
    return thunkAPI.rejectWithValue(
      getApiErrorMessage(error, "Xác minh thất bại"),
    );
  }
});

// ================================
// GET PROFILE
// ================================

export const getProfile = createAsyncThunk<
  User,
  void,
  {
    rejectValue: string;
  }
>("auth/getProfile", async (_, thunkAPI) => {
  try {
    const response = await API.get<User>("/auth/profile");
    console.log("🚀 ~ response:", response);

    return response.data;
  } catch (error) {
    return thunkAPI.rejectWithValue(getApiErrorMessage(error, "Login failed"));
  }
});

// ================================
// SLICE
// ================================

const authSlice = createSlice({
  name: "auth",

  initialState,

  reducers: {
    logout: (state) => {
      state.user = null;
      state.token = null;

      Cookies.remove("token");
      Cookies.remove("refreshToken");
    },
  },

  extraReducers: (builder) => {
    builder

      // ================================
      // LOGIN
      // ================================

      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })

      .addCase(login.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })

      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Login failed";
      })

      // ================================
      // REGISTER
      // ================================

      .addCase(register.pending, (state) => {
        state.loading = true;
        state.error = null;
      })

      // Mới gửi mã, chưa có tài khoản nên chưa đăng nhập
      .addCase(register.fulfilled, (state) => {
        state.loading = false;
      })

      .addCase(register.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Register failed";
      })

      .addCase(verifyRegistration.pending, (state) => {
        state.loading = true;
        state.error = null;
      })

      .addCase(verifyRegistration.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })

      .addCase(verifyRegistration.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Đăng nhập thất bại";
      })

      .addCase(loginAsGuest.pending, (state) => {
        state.loading = true;
        state.error = null;
      })

      .addCase(loginAsGuest.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })

      .addCase(loginAsGuest.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Đăng nhập thất bại";
      })

      // ================================
      // GET PROFILE
      // ================================

      .addCase(getProfile.pending, (state) => {
        state.loading = true;
        state.error = null;
      })

      .addCase(getProfile.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
      })

      .addCase(getProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Unauthorized";
      });
  },
});

export const { logout } = authSlice.actions;

export default authSlice.reducer;

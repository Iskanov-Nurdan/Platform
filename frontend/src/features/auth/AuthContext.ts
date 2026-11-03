import { createContext, useContext } from "react";
import type { User } from "@/api/types";

export interface RegisterData { email: string; password: string; full_name: string; language: "ky" | "ru" | "uz"; accept_policy: boolean; account_type?: "buyer" | "seller" }

export interface AuthValue {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: RegisterData) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const noop = async () => {
  throw new Error("AuthProvider missing");
};

export const AuthContext = createContext<AuthValue>({
  user: null, ready: true, login: noop, register: noop, logout: () => {}, refreshUser: async () => {},
});

export const useAuth = () => useContext(AuthContext);

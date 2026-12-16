import { createContext, useContext } from "react";

export const AdminContext = createContext(null);

// { api, admin: { email, user_id }, signOut }
export const useAdmin = () => useContext(AdminContext);

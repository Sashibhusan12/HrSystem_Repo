import { createContext, useContext, useState, useEffect, useRef } from "react";
import axios from "axios";
import API_BASE_URL from "../context/Apiconfig"; // ← single source of truth

const ApiService = createContext();
export const useAuth = () => useContext(ApiService);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(
    localStorage.getItem("user")
      ? JSON.parse(localStorage.getItem("user"))
      : null
  );

  const logoutRef = useRef(null);

  const clearSession = () => {
    setUser(null);
    ["user", "token", "tenantId", "role"].forEach((k) => localStorage.removeItem(k));
  };

  // ── AXIOS INTERCEPTOR (auto-logout on 401/403) ─────────────────────────────
  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        const status = error.response?.status;
        if (status === 401 || status === 403) {
          if (logoutRef.current) logoutRef.current();
        }
        return Promise.reject(error);
      }
    );
    return () => axios.interceptors.response.eject(interceptor);
  }, []);

  const saveSession = (data, emailFallback) => {
    localStorage.setItem("token", data.token);
    if (data.tenantId) {
      localStorage.setItem("tenantId", data.tenantId);
    } else {
      localStorage.removeItem("tenantId");
    }
    localStorage.setItem("role", data.role);
    const userData = {
      email: data.email ?? emailFallback,
      role: data.role,
      name: data.username,
      username: data.username,
      userId: data.userId,
    };
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
    clearSession();
    window.location.href = "/login";
  };

  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);

  // ── AUTH ───────────────────────────────────────────────────────────────────

  const login = async (email, password) => {
    try {
      const { data } = await axios.post(
        `${API_BASE_URL}/LoginResistarion/login`,
        { email, password }
      );
      saveSession(data, email);
      return { success: true, role: data.role };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Invalid email or password." };
    }
  };

  const sendOtp = async (email) => {
    try {
      const { data } = await axios.post(
        `${API_BASE_URL}/LoginResistarion/send-otp`,
        { email }
      );
      return { success: true, message: data?.message };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to send OTP. Try again." };
    }
  };

  const verifyOtp = async (email, otp) => {
    try {
      const { data } = await axios.post(
        `${API_BASE_URL}/LoginResistarion/verify-otp`,
        { email, otp }
      );
      saveSession(data, email);
      return { success: true, role: data.role };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Invalid or expired OTP." };
    }
  };

  const sendResetLink = async (email) => {
    try {
      const { data } = await axios.post(
        `${API_BASE_URL}/LoginResistarion/forgot-password`,
        { email }
      );
      return { success: true, message: data?.message };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Could not send reset link. Try again." };
    }
  };

  const getUserById = async (userId) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/LoginResistarion/getusersbyid/${userId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data: data[0] };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch user." };
    }
  };

  const uploadProfilePicture = async (file, userId) => {
    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("file", file);
      formData.append("userId", userId);
      const { data } = await axios.post(
        `${API_BASE_URL}/LoginResistarion/upload-profile-picture`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to upload image." };
    }
  };

  const updateProfile = async (userId, profileData) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/LoginResistarion/updateuser/${userId}`,
        profileData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update profile." };
    }
  };

  const changePassword = async (userId, currentPassword, newPassword) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/LoginResistarion/change-password`,
        { userId, currentPassword, newPassword },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, message: data?.message };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to change password." };
    }
  };


  const resetPassword = async (email, token, newPassword) => {
    try {
      const { data } = await axios.post(
        `${API_BASE_URL}/LoginResistarion/reset-password`,
        { email, token, newPassword }
      );
      return { success: true, message: data?.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message ?? "Something went wrong. Please try again.",
      };
    }
  };
  // ── PLAN SERVICES ──────────────────────────────────────────────────────────

  const createPlan = async (planName, price, employeeLimit) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/Plan/create-plan`,
        {
          planName,
          price: parseFloat(price),
          employeeLimit: employeeLimit !== "" && employeeLimit != null
            ? parseInt(employeeLimit, 10)
            : null,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return {
        success: false,
        message:
          err.response?.data?.message ??
          err.response?.data?.title ??
          "Failed to create plan. Please try again.",
      };
    }
  };

  const getPlans = async () => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/Plan/get-plans`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch plans." };
    }
  };

  const updatePlan = async (id, planName, price, employeeLimit) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/Plan/update-plan/${id}`,
        {
          planName,
          price: parseFloat(price),
          employeeLimit: employeeLimit !== "" && employeeLimit != null
            ? parseInt(employeeLimit, 10)
            : null,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update plan." };
    }
  };

  const deletePlan = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.delete(
        `${API_BASE_URL}/Plan/delete-plan/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to delete plan." };
    }
  };

  // ──────────────────────────────────────────────────────────────────────────


  // ── TENANT SERVICES ───────────────────────────────────────────────────────


  const getTenants = async () => {

    try {

      const token = localStorage.getItem("token");


      const { data } = await axios.get(

        `${API_BASE_URL}/Tenant`,

        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }

      );


      return {
        success: true,
        data: data.data
      };


    }

    catch (err) {

      return {

        success: false,

        message:
          err.response?.data?.message ??
          "Failed to fetch tenants."

      };

    }

  };






  const getTenantById = async (id) => {


    try {


      const token = localStorage.getItem("token");


      const { data } = await axios.get(

        `${API_BASE_URL}/Tenant/${id}`,

        {

          headers: {

            Authorization: `Bearer ${token}`

          }

        }

      );



      return {

        success: true,

        data: data.data

      };


    }

    catch (err) {


      return {

        success: false,

        message:
          err.response?.data?.message ??
          "Failed to fetch tenant."

      };


    }


  };

  const createTenant = async (tenant) => {


    try {


      const token = localStorage.getItem("token");



      const { data } = await axios.post(

        `${API_BASE_URL}/Tenant`,

        tenant,

        {

          headers: {

            Authorization: `Bearer ${token}`,

            "Content-Type": "application/json"

          }

        }


      );



      return {

        success: true,

        data: data.data

      };



    }

    catch (err) {


      return {


        success: false,


        message:

          err.response?.data?.message ??

          "Failed to create tenant."


      };


    }



  };

  const updateTenant = async (tenant) => {

    try {

      const token = localStorage.getItem("token");

      console.log("Update Payload:", tenant);


      const { data } = await axios.put(

        `${API_BASE_URL}/Tenant/${tenant.TenantId}`,

        tenant,

        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          }
        }

      );


      return {
        success: true,
        data: data.data,
        message: data.message
      };


    }
    catch (err) {

      console.log("API ERROR", err.response);

      return {
        success: false,
        message:
          err.response?.data?.message ||
          "Update failed"
      };

    }

  };



  const deleteTenant = async (id) => {


    try {


      const token = localStorage.getItem("token");


      const { data } = await axios.delete(

        `${API_BASE_URL}/Tenant/${id}`,

        {

          headers: {

            Authorization: `Bearer ${token}`

          }

        }


      );



      return {

        success: true,

        data

      };


    }

    catch (err) {


      return {

        success: false,

        message:
          err.response?.data?.message ??
          "Failed to delete tenant."

      };


    }


  };



  // ──────────────────────────────────────────────────────────────────────────
  // ── ROLE SERVICES ──────────────────────────────────────────────────────────

  const createRole = async (roleName, isActive) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/Role/create`,
        {
          roleName,
          isActive,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return {
        success: false,
        message:
          err.response?.data?.message ??
          err.response?.data?.title ??
          "Failed to create role. Please try again.",
      };
    }
  };

  const getRoles = async () => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/Role/get-roles`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch roles." };
    }
  };

  const updateRole = async (id, roleName, isActive) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/Role/update`,
        {
          roleId: id,
          roleName,
          isActive,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update role." };
    }
  };

  const deleteRole = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.delete(
        `${API_BASE_URL}/Role/delete/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to delete role." };
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // ── PERMISSION SERVICES ──────────────────────────────────────────────────

  const getAllMenus = async () => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/Menu/get-all-menus`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch menus." };
    }
  };

  const getRolePermissions = async (roleId, tenantId = null) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/RoleMenuPermission`,
        {
          params: { roleId, tenantId: tenantId ?? undefined },
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      return { success: true, data }; // array of { permissionId, roleId, menuId, tenantId, isActive, createdOn }
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch permissions." };
    }
  };

  const addPermission = async (roleId, menuId, tenantId = null) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/RoleMenuPermission`,
        { roleId, menuId, tenantId, isActive: true },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to add permission." };
    }
  };

  const removePermission = async (roleId, menuId, tenantId = null) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.delete(
        `${API_BASE_URL}/RoleMenuPermission`,
        {
          params: { roleId, menuId, tenantId: tenantId ?? undefined },
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to remove permission." };
    }
  };

  const getDashboard = async () => {
    try {
      const token = localStorage.getItem("token");

      const { data } = await axios.get(
        `${API_BASE_URL}/Dashboard/dashboard`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      return {
        success: true,
        data: data.data,
      };
    } catch (err) {
      return {
        success: false,
        message:
          err.response?.data?.message ??
          "Failed to load dashboard.",
      };
    }
  };
  // ────────────────────────────────────────────────────────────────────────
  return (
    <ApiService.Provider
      value={{
        user,
        login,
        logout,

        sendOtp,
        verifyOtp,
        sendResetLink,
        resetPassword,

        getUserById,
        uploadProfilePicture,
        updateProfile,
        changePassword,


        createPlan,
        getPlans,
        updatePlan,
        deletePlan,


        getTenants,
        getTenantById,
        createTenant,
        updateTenant,
        deleteTenant,


        createRole,
        getRoles,
        updateRole,
        deleteRole,

        getAllMenus,
        getRolePermissions,
        addPermission,
        removePermission,
        getDashboard,
      }}
    >
      {children}
    </ApiService.Provider>
  );
};

// Paste this in place of the existing useMenus export inside AuthContext.jsx
export const useMenus = () => {
  const [menus, setMenus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const normalizePath = (path) => {
    if (!path) return "/app";
    if (path === "/app" || path.startsWith("/app/")) return path;
    if (path.startsWith("/")) return `/app${path}`;
    return `/app/${path}`;
  };

  const fetchMenus = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("token");
      if (!token) { setMenus([]); setLoading(false); return; }
      const res = await fetch(`${API_BASE_URL}/Menu/get-menus`, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      });

      if (res.status === 401 || res.status === 403) {
        ["user", "token", "tenantId", "role"].forEach((k) => localStorage.removeItem(k));
        window.location.href = "/";
        return;
      }

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const flat = await res.json();
      const map = {};
      flat.forEach((m) => { map[m.menuId] = { ...m, path: normalizePath(m.path), children: [] }; });
      const roots = [];
      flat.forEach((m) => {
        if (m.parentId && map[m.parentId]) { map[m.parentId].children.push(map[m.menuId]); }
        else { roots.push(map[m.menuId]); }
      });
      setMenus(roots);
    } catch (err) {
      console.error("Menu fetch error:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMenus();

    // FIX: refetch whenever something (e.g. the Permissions page) signals
    // that role→menu assignments changed, so the sidebar updates without
    // requiring a full page reload. See Permissions.jsx — it dispatches
    // this event after every successful add/remove permission call.
    const handleRefresh = () => fetchMenus();
    window.addEventListener("menus:refresh", handleRefresh);
    return () => window.removeEventListener("menus:refresh", handleRefresh);
  }, []);

  // Exposed so any consumer can force a refetch directly too (e.g. a
  // manual "Refresh" button), not just via the event.
  return { menus, loading, error, refetchMenus: fetchMenus };
};
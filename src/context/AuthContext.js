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
      console.log("USer login details", data);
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

  const getDesignations = async () => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/Role/get-designations`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch designations." };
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

  // ================= GET USERS (by tenant) =================
  const getUsers = async (tenantId) => {
    try {
      console.log("tenantId called", tenantId);

      const token = localStorage.getItem("token");
      const storedUser = JSON.parse(localStorage.getItem("user"));
      const isSuperAdmin = storedUser?.role === "1"; // match however you store role

      const resolvedTenantId = tenantId ?? localStorage.getItem("tenantId");
      console.log("resolvedTenantId called", resolvedTenantId);

      const url = isSuperAdmin
        ? `${API_BASE_URL}/LoginResistarion/users`
        : `${API_BASE_URL}/LoginResistarion/users/${resolvedTenantId}`;

      if (!isSuperAdmin && !resolvedTenantId) {
        return { success: false, message: "Tenant ID is missing." };
      }

      const { data } = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log("getUsers called", data);
      return { success: true, data };

    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message ?? "Failed to fetch users."
      };
    }
  };

  // ================= CREATE USER =================
  const createUser = async (payload) => {
    try {
      const token = localStorage.getItem("token");

      const { data } = await axios.post(
        `${API_BASE_URL}/LoginResistarion/create-user`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      return { success: true, data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message ?? "Failed to create user."
      };
    }
  };

  // ================= UPDATE USER =================
  const updateUser = async (payload) => {
    try {
      const token = localStorage.getItem("token");

      // userId goes in the URL for this endpoint, not the body
      const { UserId, ...rest } = payload;

      const { data } = await axios.put(
        `${API_BASE_URL}/LoginResistarion/updateuserlist/${UserId}`,
        rest,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      return { success: true, data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message ?? "Failed to update user."
      };
    }
  };

  // ================= DELETE USER =================
  const deleteUser = async (userId) => {
    try {
      const token = localStorage.getItem("token");

      const { data } = await axios.delete(
        `${API_BASE_URL}/LoginResistarion/delete-user/${userId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      return { success: true, data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message ?? "Failed to delete user."
      };
    }
  };


  //Company Profile APi
  const getCompanyProfile = async () => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/Company/get-profile`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      // 404 just means no company exists yet - not a real error
      if (err.response?.status === 404) {
        return { success: false, notFound: true };
      }
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch company profile." };
    }
  };

  const getTenantPrefill = async () => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/Company/get-tenant-prefill`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch tenant details." };
    }
  };

  const createCompany = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/Company/save`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to save company profile." };
    }
  };

  const updateCompany = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/Company/update`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update company profile." };
    }
  };

  const uploadCompanyLogo = async (file) => {
    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await axios.post(
        `${API_BASE_URL}/Company/upload-logo`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data"
          }
        }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to upload logo." };
    }
  };

  const getCompanyHistory = async ({ page = 1, pageSize = 5 } = {}) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/Company/get-history`,
        {
          params: { page, pageSize },
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch company history." };
    }
  };


  const getBranches = async ({ page = 1, pageSize = 10 } = {}) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/BranchManagement/get-all`,
        { params: { page, pageSize }, headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch branches." };
    }
  };

  const createBranch = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/BranchManagement/create-branch`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      const apiData = err.response?.data;
      const message =
        apiData?.message ??
        apiData?.title ??
        (apiData?.errors ? Object.values(apiData.errors).flat().join(" ") : null) ??
        "Failed to create branch.";
      console.error("createBranch error:", err.response?.status, apiData);
      return { success: false, message };
    }
  };
  const updateBranch = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/BranchManagement/update`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update branch." };
    }
  };
  const getDepartments = async ({ page = 1, pageSize = 10 } = {}) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/DepartmentManagement/get-all`,
        { params: { page, pageSize }, headers: { Authorization: `Bearer ${token}` } }
      );
      console.error("getDepartments:", data);
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch departments." };
    }
  };

  const createDepartment = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/DepartmentManagement/create`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create department." };
    }
  };

  const updateDepartment = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/DepartmentManagement/update`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update department." };
    }
  };

  const getDesignationshr = async ({ page = 1, pageSize = 10 } = {}) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/DesignationManagement/get-all`,
        { params: { page, pageSize }, headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch designations." };
    }
  };

  const createDesignation = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/DesignationManagement/create`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create designation." };
    }
  };

  const updateDesignation = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/DesignationManagement/update`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update designation." };
    }
  };
  const getEmployeeCategories = async ({ page = 1, pageSize = 10 } = {}) => {
    try {
      const token = localStorage.getItem("token");

      const { data } = await axios.get(
        `${API_BASE_URL}/EmployeeCategory/get-all`,
        {
          params: { page, pageSize },
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      return {
        success: true,
        data
      };
    } catch (err) {
      return {
        success: false,
        message:
          err.response?.data?.message ??
          "Failed to fetch employee categories."
      };
    }
  };

  const createEmployeeCategory = async (payload) => {
    try {
      const token = localStorage.getItem("token");

      const { data } = await axios.post(
        `${API_BASE_URL}/EmployeeCategory/create`,
        payload,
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
    } catch (err) {
      return {
        success: false,
        message:
          err.response?.data?.message ??
          "Failed to create employee category."
      };
    }
  };

  const updateEmployeeCategory = async (payload) => {
    try {
      const token = localStorage.getItem("token");

      const { data } = await axios.put(
        `${API_BASE_URL}/EmployeeCategory/update`,
        payload,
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
    } catch (err) {
      return {
        success: false,
        message:
          err.response?.data?.message ??
          "Failed to update employee category."
      };
    }
  };

  const getEmploymentTypes = async ({ page = 1, pageSize = 10 } = {}) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/EmploymentTypes/get-all`,
        { params: { page, pageSize }, headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch employment types." };
    }
  };

  const createEmploymentType = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/EmploymentTypes/create`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create employment type." };
    }
  };

  const updateEmploymentType = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/EmploymentTypes/update`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update employment type." };
    }
  };

  const getShifts = async ({ page = 1, pageSize = 10 } = {}) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/ShiftManagement/get-all`,
        { params: { page, pageSize }, headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch shifts." };
    }
  };

  const createShift = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/ShiftManagement/create`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create shift." };
    }
  };

  const updateShift = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/ShiftManagement/update`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update shift." };
    }
  };

  const getHolidays = async ({ page = 1, pageSize = 10 } = {}) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/Holidaycalendar/get-all`,
        { params: { page, pageSize }, headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch holidays." };
    }
  };

  const createHoliday = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/Holidaycalendar/create`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create holiday." };
    }
  };

  const updateHoliday = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/Holidaycalendar/update`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update holiday." };
    }
  };

  const getLeaveTypes = async ({ page = 1, pageSize = 10 } = {}) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/LeaveTypes/get-all`,
        { params: { page, pageSize }, headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch leave types." };
    }
  };

  const createLeaveType = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/LeaveTypes/create`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create leave type." };
    }
  };

  const updateLeaveType = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/LeaveTypes/update`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update leave type." };
    }
  };
  const getAttendanceRules = async ({ page = 1, pageSize = 10 } = {}) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/AttendanceRule/get-all`,
        { params: { page, pageSize }, headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch attendance rules." };
    }
  };

  const createAttendanceRule = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/AttendanceRule/create`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create attendance rule." };
    }
  };

  const updateAttendanceRule = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/AttendanceRule/update`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update attendance rule." };
    }
  };
  const getSalaryComponents = async ({ page = 1, pageSize = 10 } = {}) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/SalaryComponents/get-all`,
        { params: { page, pageSize }, headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to fetch salary components." };
    }
  };

  const createSalaryComponent = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/SalaryComponents/create`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create salary component." };
    }
  };

  const updateSalaryComponent = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/SalaryComponents/update`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update salary component." };
    }
  };

  const getEmployees = async (params) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/EmployeeMaster/GetEmployees`,
        params,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      return { success: true, data };
    } catch (err) {
      console.log("GetEmployees error", err);
      return { success: false, message: err.response?.data?.message ?? "Failed to get employees." };
    }
  };
  const createEmployee = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/EmployeeMaster/CreateEmployee`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      console.log(err.response);
      console.log(err.response?.data);
      console.log(err.response?.data?.errors);
      return { success: false, message: err.response?.data?.message ?? "Failed to create attendance rule." };
    }
  };


  const updateEmployee = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/EmployeeMaster/UpdateEmployee`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update employee." };
    }
  };
  //address
  const getEmployeeAddresses = async (employeeId) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/EmployeeMaster/GetEmployeeAddresses/${employeeId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to get addresses." };
    }
  };

  const createEmployeeAddress = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/EmployeeMaster/CreateEmployeeAddress`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create address." };
    }
  };

  const updateEmployeeAddress = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/EmployeeMaster/UpdateEmployeeAddress`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update address." };
    }
  };

  const deleteEmployeeAddress = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.delete(
        `${API_BASE_URL}/EmployeeMaster/DeleteEmployeeAddress/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to delete address." };
    }
  };

  //Bank
  const getEmployeeBankDetails = async (employeeId) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/EmployeeMaster/GetEmployeeBankDetails/${employeeId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to get bank details." };
    }
  };

  const createEmployeeBankDetail = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/EmployeeMaster/CreateEmployeeBankDetail`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create bank detail." };
    }
  };

  const updateEmployeeBankDetail = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/EmployeeMaster/UpdateEmployeeBankDetail`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update bank detail." };
    }
  };

  const deleteEmployeeBankDetail = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.delete(
        `${API_BASE_URL}/EmployeeMaster/DeleteEmployeeBankDetail/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to delete bank detail." };
    }
  };
  //Emergency Contact
  const getEmployeeEmergencyContacts = async (employeeId) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/EmployeeMaster/GetEmployeeEmergencyContacts/${employeeId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to get emergency contacts." };
    }
  };

  const createEmployeeEmergencyContact = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/EmployeeMaster/CreateEmployeeEmergencyContact`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create emergency contact." };
    }
  };

  const updateEmployeeEmergencyContact = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/EmployeeMaster/UpdateEmployeeEmergencyContact`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update emergency contact." };
    }
  };

  const deleteEmployeeEmergencyContact = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.delete(
        `${API_BASE_URL}/EmployeeMaster/DeleteEmployeeEmergencyContact/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to delete emergency contact." };
    }
  };
  //Education
  const getEmployeeEducation = async (employeeId) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/EmployeeMaster/GetEmployeeEducation/${employeeId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to get education details." };
    }
  };

  const createEmployeeEducation = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/EmployeeMaster/CreateEmployeeEducation`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create education." };
    }
  };

  const updateEmployeeEducation = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/EmployeeMaster/UpdateEmployeeEducation`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update education." };
    }
  };

  const deleteEmployeeEducation = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.delete(
        `${API_BASE_URL}/EmployeeMaster/DeleteEmployeeEducation/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to delete education." };
    }
  };
  //Experience
  const getEmployeeExperience = async (employeeId) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/EmployeeMaster/GetEmployeeExperience/${employeeId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to get experience." };
    }
  };

  const createEmployeeExperience = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/EmployeeMaster/CreateEmployeeExperience`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create experience." };
    }
  };

  const updateEmployeeExperience = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/EmployeeMaster/UpdateEmployeeExperience`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update experience." };
    }
  };

  const deleteEmployeeExperience = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.delete(
        `${API_BASE_URL}/EmployeeMaster/DeleteEmployeeExperience/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to delete experience." };
    }
  };
  //Documents
  const getEmployeeDocuments = async (employeeId) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/EmployeeMaster/GetEmployeeDocuments/${employeeId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to get documents." };
    }
  };

  const createEmployeeDocument = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/EmployeeMaster/CreateEmployeeDocument`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create document." };
    }
  };

  const updateEmployeeDocument = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/EmployeeMaster/UpdateEmployeeDocument`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update document." };
    }
  };

  const deleteEmployeeDocument = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.delete(
        `${API_BASE_URL}/EmployeeMaster/DeleteEmployeeDocument/${id}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        });
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to delete document." };
    }
  };
  //Assets
  const getEmployeeAssets = async (employeeId) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(
        `${API_BASE_URL}/EmployeeMaster/GetEmployeeAssets/${employeeId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to get assets." };
    }
  };

  const createEmployeeAsset = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_BASE_URL}/EmployeeMaster/CreateEmployeeAsset`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to create asset." };
    }
  };

  const updateEmployeeAsset = async (payload) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(
        `${API_BASE_URL}/EmployeeMaster/UpdateEmployeeAsset`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to update asset." };
    }
  };

  const deleteEmployeeAsset = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.delete(
        `${API_BASE_URL}/EmployeeMaster/DeleteEmployeeAsset/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ?? "Failed to delete asset." };
    }
  };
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
        getDesignations,
        updateRole,
        deleteRole,

        getAllMenus,
        getRolePermissions,
        addPermission,
        removePermission,
        getDashboard,

        getUsers,
        createUser,
        updateUser,
        deleteUser,

        getCompanyProfile,
        createCompany,
        updateCompany,
        getTenantPrefill,
        uploadCompanyLogo,
        getCompanyHistory,

        getBranches,
        createBranch,
        updateBranch,

        getDepartments,
        createDepartment,
        updateDepartment,

        getDesignationshr,
        createDesignation,
        updateDesignation,

        getEmployeeCategories,
        createEmployeeCategory,
        updateEmployeeCategory,

        getEmploymentTypes,
        createEmploymentType,
        updateEmploymentType,

        getShifts,
        createShift,
        updateShift,

        getHolidays,
        createHoliday,
        updateHoliday,

        getLeaveTypes,
        createLeaveType,
        updateLeaveType,

        getAttendanceRules,
        createAttendanceRule,
        updateAttendanceRule,

        getSalaryComponents,
        createSalaryComponent,
        updateSalaryComponent,



        getEmployees,
        createEmployee,
        updateEmployee,

        getEmployeeAddresses,
        createEmployeeAddress,
        updateEmployeeAddress,
        deleteEmployeeAddress,

        getEmployeeBankDetails,
        createEmployeeBankDetail,
        updateEmployeeBankDetail,
        deleteEmployeeBankDetail,

        getEmployeeEmergencyContacts,
        createEmployeeEmergencyContact,
        updateEmployeeEmergencyContact,
        deleteEmployeeEmergencyContact,

        getEmployeeEducation,
        createEmployeeEducation,
        updateEmployeeEducation,
        deleteEmployeeEducation,

        getEmployeeExperience,
        createEmployeeExperience,
        updateEmployeeExperience,
        deleteEmployeeExperience,

        getEmployeeDocuments,
        createEmployeeDocument,
        updateEmployeeDocument,
        deleteEmployeeDocument,

        getEmployeeAssets,
        createEmployeeAsset,
        updateEmployeeAsset,
        deleteEmployeeAsset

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
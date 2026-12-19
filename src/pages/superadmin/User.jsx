import React, { useEffect, useRef, useState } from "react";
import {
    Sparkles,
    Check,
    AlertCircle,
    Loader2,
    X,
    Plus,
    Edit3
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import "../../styles/tenant.css";

const PAGE_SIZE = 20;


const INITIAL_FORM = {

    UserId: null,

    FirstName: "",
    LastName: "",
    Email: "",
    PhoneNumber: "",
    Password: "",

    DesignationId: "",
    Location: "",
    JoinDate: "",

    RoleId: "",

    IsActive: true,
    IsEmailVerified: false

};



function Toast({ type, message, onClose }) {
    // auto-dismiss after 4s
    useEffect(() => {
        if (!message) return undefined;
        const t = setTimeout(() => onClose && onClose(), 4000);
        return () => clearTimeout(t);
    }, [message]); // eslint-disable-line react-hooks/exhaustive-deps



    if (!message) return null;


    return (

        <div className={`toast ${type}`}>

            {
                type === "success"

                    ?
                    <Check size={15} />

                    :

                    <AlertCircle size={15} />

            }


            <span>{message}</span>


            <button onClick={onClose}>

                <X size={12} />

            </button>


        </div>

    )

}




export default function UserManagement() {



    const {
        getUsers,
        createUser,
        updateUser,
        getRoles,
        getDesignations
    } = useAuth();



    const [users, setUsers] = useState([]);
    const [roles, setRoles] = useState([]);
    const [designations, setDesignations] = useState([]);

    const [form, setForm] = useState(INITIAL_FORM);

    const [mode, setMode] = useState("list");

    const [loading, setLoading] = useState(false);

    const [toast, setToast] = useState(null);

    const [errors, setErrors] = useState({});

    /* ---------- list: search / filters / paging (server side) ---------- */
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [roleFilter, setRoleFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalRecords, setTotalRecords] = useState(0);
    const [listLoading, setListLoading] = useState(false);
    const listSeq = useRef(0);



    useEffect(() => {

        const load = async () => {

            await loadRoles();

            await loadDesignations();

        };

        load();

    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Debounce the search box; a new search always starts at page 1.
    useEffect(() => {
        const t = setTimeout(() => {
            setQuery(search.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(t);
    }, [search]);

    useEffect(() => {
        loadUsers();
    }, [page, query, roleFilter, statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps




    // Normalizes a user record coming from the API, regardless of whether
    // the backend sends PascalCase (UserId, FirstName...) or camelCase
    // (userId, firstName...) field names.
    const normalizeUser = (u) => ({

        userId: u.userId ?? u.UserId,
        tenantId: u.tenantId ?? u.TenantId,
        firstName: u.firstName ?? u.FirstName ?? "",
        lastName: u.lastName ?? u.LastName ?? "",
        email: u.email ?? u.Email ?? "",
        phoneNumber: u.phoneNumber ?? u.PhoneNumber ?? "",
        designationId: u.designationId ?? u.DesignationId ?? "",
        designationName: u.designationName ?? u.DesignationName ?? "",
        location: u.location ?? u.Location ?? "",
        joinDate: u.joinDate ?? u.JoinDate ?? "",
        roleId: u.roleId ?? u.RoleId ?? "",
        roleName: u.roleName ?? u.RoleName ?? "",
        isActive: u.isActive ?? u.IsActive ?? false,
        isEmailVerified: u.isEmailVerified ?? u.IsEmailVerified ?? false

    });

    // Same idea for roles: normalize RoleId/RoleName -> roleId/roleName.
    const normalizeRole = (r) => ({

        roleId: r.roleId ?? r.RoleId,
        roleName: r.roleName ?? r.RoleName ?? ""

    });

    // Designation lookup table: DesignationId/DesignationName -> designationId/designationName.
    // Also carries roleId, since each Designation belongs to a specific Role
    // (per the Designation table schema) and the dropdown is filtered by it.
    const normalizeDesignation = (d) => ({

        designationId: d.designationId ?? d.DesignationId,
        designationName: d.designationName ?? d.DesignationName ?? "",
        roleId: d.roleId ?? d.RoleId ?? ""

    });


    // Loads the current page with the current search / filters.
    const loadUsers = async () => {

        const seq = ++listSeq.current;
        setListLoading(true);

        const res = await getUsers({
            pageNumber: page,
            pageSize: PAGE_SIZE,
            search: query,
            roleId: roleFilter,
            isActive: statusFilter
        });

        if (seq !== listSeq.current) return; // a newer request superseded this one
        setListLoading(false);

        if (res.success) {

            const rows = (res.data || []).map(normalizeUser);
            const pages = Math.max(1, res.paging?.totalPages ?? 1);

            // e.g. the last user on the last page was removed — step back.
            if (rows.length === 0 && page > pages) {
                setPage(pages);
                return;
            }

            setUsers(rows);
            setTotalPages(pages);
            setTotalRecords(res.paging?.totalRecords ?? rows.length);

        }

        else {

            setUsers([]);
            setToast({ type: "error", message: res.message });

        }

    };

    const hasFilters = Boolean(search || roleFilter || statusFilter);

    const clearFilters = () => {
        setSearch("");
        setQuery("");
        setRoleFilter("");
        setStatusFilter("");
        setPage(1);
    };

    const loadRoles = async () => {

        const res = await getRoles();

        if (res.success) {
            setRoles((res.data || []).map(normalizeRole));
        }

    };

    const loadDesignations = async () => {

        const res = await getDesignations();

        if (res.success) {
            setDesignations((res.data || []).map(normalizeDesignation));
        }

    };

    const designationNameFor = (u) => {

        if (u.designationName) return u.designationName;

        const match = designations.find(
            d => String(d.designationId) === String(u.designationId)
        );

        return match ? match.designationName : "-";

    };

    const change = (field) => (e) => {

        const value = e.target.type === "checkbox"
            ? e.target.checked
            : e.target.value;


        setForm(prev => ({

            ...prev,

            [field]: value,

            // Designations are scoped to a Role (Designation.RoleId), so
            // switching the Role invalidates whatever Designation was
            // previously selected.
            ...(field === "RoleId" ? { DesignationId: "" } : {})

        }));

    };

    const openAdd = () => {


        setForm({

            ...INITIAL_FORM,

            UserId: null

        });


        setMode("form");


    };





    const cancelForm = () => {


        setForm(INITIAL_FORM);

        setMode("list");


    };

    const openEdit = (item) => {

        console.log("=== DEBUG openEdit ===");
        console.log("raw item:", item);
        console.log("item.designationId:", item.designationId, typeof item.designationId);
        console.log("item.roleId:", item.roleId, typeof item.roleId);
        console.log("designations state:", designations);
        console.log("======================");

        setForm({

            UserId: item.userId,


            FirstName: item.firstName || "",

            LastName: item.lastName || "",

            Email: item.email || "",

            PhoneNumber: item.phoneNumber || "",

            Password: "",


            DesignationId: item.designationId !== undefined && item.designationId !== null
                ? String(item.designationId)
                : "",

            Location: item.location || "",

            JoinDate: item.joinDate
                ? String(item.joinDate).substring(0, 10)
                : "",


            // Cast to string so it always matches the <option value="">
            // strings rendered from the roles list, even if the API
            // returns roleId as a number on the user record.
            RoleId: item.roleId !== undefined && item.roleId !== null
                ? String(item.roleId)
                : "",


            IsActive: item.isActive,


            IsEmailVerified: item.isEmailVerified

        });


        setMode("form");

    };

    const validateForm = () => {

        let newErrors = {};

        if (!form.FirstName.trim())
            newErrors.FirstName = "First Name is required";


        if (!form.LastName.trim())
            newErrors.LastName = "Last Name is required";


        if (!form.Email.trim())
            newErrors.Email = "Email is required";

        else if (!/^\S+@\S+\.\S+$/.test(form.Email))
            newErrors.Email = "Invalid email format";


        if (!form.PhoneNumber.trim())
            newErrors.PhoneNumber = "Phone is required";

        else if (!/^[0-9]{10}$/.test(form.PhoneNumber))
            newErrors.PhoneNumber = "Enter valid 10 digit phone number";


        // Password only required when creating a new user
        if (!form.UserId && !form.Password.trim())
            newErrors.Password = "Password is required";

        else if (form.Password && form.Password.length < 6)
            newErrors.Password = "Password must be at least 6 characters";


        if (!form.RoleId)
            newErrors.RoleId = "Role is required";


        if (!form.DesignationId)
            newErrors.DesignationId = "Designation is required";


        if (!form.JoinDate)
            newErrors.JoinDate = "Join Date is required";


        setErrors(newErrors);


        return Object.keys(newErrors).length === 0;

    };
    const save = async (e) => {


        e.preventDefault();

        if (!validateForm()) {
            return;
        }
        setLoading(true);



        const payload = {

            UserId: form.UserId,


            firstName: form.FirstName,


            lastName: form.LastName,


            email: form.Email,


            phoneNumber: form.PhoneNumber,


            ...(form.Password
                ? { password: form.Password }
                : {}),


            designationId: Number(form.DesignationId),


            location: form.Location,


            joinDate: form.JoinDate,


            roleId: Number(form.RoleId),


            isActive: form.IsActive,


            isEmailVerified: form.IsEmailVerified


        };





        let result;



        if (form.UserId) {


            result = await updateUser(payload);


        }

        else {


            result = await createUser(payload);


        }



        setLoading(false);




        if (result.success) {


            setToast({

                type: "success",

                message:

                    form.UserId

                        ?

                        "User updated successfully"

                        :

                        "User created successfully"


            });



            setMode("list");


            loadUsers();


        }

        else {


            setToast({

                type: "error",

                message: result.message

            });


        }



    };









    return (



        <div className="tenant-root">



            {

                toast &&

                <Toast

                    type={toast.type}

                    message={toast.message}

                    onClose={() => setToast(null)}

                />

            }







            <div className="tenant-header">


                <div>


                    <div className="tenant-eyebrow">

                        <Sparkles size={12} />

                        User Management

                    </div>



                    <h1>

                        Manage <span>Users</span>

                    </h1>


                    <p>

                        Create and manage user accounts

                    </p>



                </div>





                <button

                    className="tenant-btn"

                    onClick={openAdd}

                >


                    <Plus size={15} />

                    Add User


                </button>



            </div>









            {

                mode === "list"


                    ?

                    <div className="tenant-card">


                        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, padding: "12px 16px", borderBottom: "1px solid var(--c-line)" }}>

                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search name, email or phone"
                                aria-label="Search users"
                                style={{ flex: "1 1 240px", minWidth: 0 }}
                            />

                            {
                                roles.length > 0 &&
                                <select
                                    value={roleFilter}
                                    onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
                                    aria-label="Filter by role"
                                    style={{ flex: "0 1 200px" }}
                                >
                                    <option value="">All roles</option>
                                    {roles.map(r => (
                                        <option key={r.roleId} value={String(r.roleId)}>{r.roleName}</option>
                                    ))}
                                </select>
                            }

                            <select
                                value={statusFilter}
                                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                                aria-label="Filter by status"
                                style={{ flex: "0 1 160px" }}
                            >
                                <option value="">All statuses</option>
                                <option value="true">Active</option>
                                <option value="false">Inactive</option>
                            </select>

                            {
                                hasFilters &&
                                <button type="button" className="tenant-btn" onClick={clearFilters}
                                    style={{ background: "transparent", color: "var(--c-ink)", borderColor: "var(--c-line-strong)" }}>
                                    Clear
                                </button>
                            }

                        </div>


                        <div className="tenant-table-wrap"><table>


                            <thead>

                                <tr>

                                    <th>Name</th>

                                    <th>Email</th>

                                    <th>Role</th>

                                    <th>Designation</th>

                                    <th>Status</th>

                                    <th>Action</th>


                                </tr>


                            </thead>



                            <tbody>


                                {

                                    users.map(u => (


                                        <tr key={u.userId}>


                                            <td>

                                                <strong>

                                                    {u.firstName} {u.lastName}

                                                </strong>

                                                <br />

                                                <small>

                                                    {u.phoneNumber}

                                                </small>


                                            </td>



                                            <td>

                                                {u.email}

                                            </td>




                                            <td>

                                                <span className="plan">

                                                    {u.roleName || u.roleId}

                                                </span>


                                            </td>




                                            <td>

                                                {designationNameFor(u)}

                                            </td>




                                            <td>


                                                <span className={

                                                    u.isActive

                                                        ?

                                                        "active"

                                                        :

                                                        "inactive"

                                                }>


                                                    {

                                                        u.isActive

                                                            ?

                                                            "Active"

                                                            :

                                                            "Inactive"

                                                    }


                                                </span>


                                            </td>




                                            <td>


                                                <button

                                                    className="edit"

                                                    onClick={() => openEdit(u)}

                                                >


                                                    <Edit3 size={14} />

                                                    Edit


                                                </button>


                                            </td>


                                        </tr>


                                    ))

                                }



                            </tbody>


                        </table></div>


                        {

                            listLoading && users.length === 0 &&

                            <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: "var(--c-ink-3)" }}>

                                <Loader2 size={16} className="spin" /> Loading users…

                            </div>

                        }


                        {

                            !listLoading && users.length === 0 &&

                            <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: "var(--c-ink-3)" }}>

                                {hasFilters ? "No users match these filters" : "No users found"}

                            </div>

                        }


                        <div className="pagination">

                            <span style={{ fontSize: 13, color: "var(--c-ink-2)" }}>

                                Page {page} of {totalPages}

                                {totalRecords > 0 && ` · ${totalRecords} users`}

                            </span>

                            <div style={{ display: "flex", gap: 8 }}>

                                <button
                                    type="button"
                                    className="tenant-btn"
                                    disabled={page <= 1 || listLoading}
                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                    style={{ opacity: (page <= 1 || listLoading) ? 0.5 : 1 }}
                                >
                                    Previous
                                </button>

                                <button
                                    type="button"
                                    className="tenant-btn"
                                    disabled={page >= totalPages || listLoading}
                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                    style={{ opacity: (page >= totalPages || listLoading) ? 0.5 : 1 }}
                                >
                                    Next
                                </button>

                            </div>

                        </div>


                    </div>



                    :





                    <div className="tenant-form-card">


                        <h2>


                            {

                                form.UserId

                                    ?

                                    "Edit User"

                                    :

                                    "Create User"

                            }


                        </h2>




                        <form onSubmit={save}>


                            <div className="fields">


                                {

                                    [


                                        ["FirstName", "First Name"],

                                        ["LastName", "Last Name"],

                                        ["Email", "Email"],

                                        ["PhoneNumber", "Phone"],

                                        ["Location", "Location"]


                                    ].map(x => (


                                        <div

                                            className="field"

                                            key={x[0]}

                                        >


                                            <label>

                                                {x[1]}

                                            </label>



                                            <input

                                                value={form[x[0]] || ""}

                                                onChange={change(x[0])}

                                                className={errors[x[0]] ? "error-input" : ""}

                                            />


                                            {
                                                errors[x[0]] &&
                                                <small className="error-text">
                                                    {errors[x[0]]}
                                                </small>
                                            }



                                        </div>



                                    ))


                                }


                                {

                                    !form.UserId &&

                                    <div className="field">

                                        <label>
                                            Password
                                        </label>

                                        <input
                                            type="password"
                                            value={form.Password || ""}
                                            onChange={change("Password")}
                                            className={errors.Password ? "error-input" : ""}
                                        />

                                        {
                                            errors.Password &&
                                            <small className="error-text">
                                                {errors.Password}
                                            </small>
                                        }

                                    </div>

                                }



                                <div className="field">


                                    <label>

                                        Role

                                    </label>
                                    <select

                                        value={form.RoleId || ""}

                                        onChange={change("RoleId")}

                                    >

                                        <option value="">
                                            Select Role
                                        </option>


                                        {
                                            roles.map(role => (

                                                <option
                                                    key={role.roleId}
                                                    value={String(role.roleId)}
                                                >

                                                    {role.roleName}

                                                </option>

                                            ))

                                        }

                                    </select>
                                    {
                                        errors.RoleId &&
                                        <small className="error-text">
                                            {errors.RoleId}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Designation

                                    </label>
                                    <select

                                        value={form.DesignationId || ""}

                                        onChange={change("DesignationId")}

                                        disabled={!form.RoleId}

                                    >

                                        <option value="">
                                            {
                                                form.RoleId
                                                    ? "Select Designation"
                                                    : "Select a Role first"
                                            }
                                        </option>


                                        {
                                            designations

                                                .filter(d =>
                                                    String(d.roleId) === String(form.RoleId) ||
                                                    String(d.designationId) === String(form.DesignationId)
                                                )

                                                .map(d => (

                                                    <option
                                                        key={d.designationId}
                                                        value={String(d.designationId)}
                                                    >

                                                        {d.designationName}

                                                    </option>

                                                ))

                                        }

                                    </select>
                                    {
                                        errors.DesignationId &&
                                        <small className="error-text">
                                            {errors.DesignationId}
                                        </small>
                                    }


                                </div>





                                <div className="field">


                                    <label>

                                        Join Date

                                    </label>


                                    <input

                                        type="date"

                                        value={form.JoinDate || ""}

                                        onChange={change("JoinDate")}

                                        className={errors.JoinDate ? "error-input" : ""}

                                    />

                                    {
                                        errors.JoinDate &&
                                        <small className="error-text">
                                            {errors.JoinDate}
                                        </small>
                                    }


                                </div>



                            </div>



                            <div className="switch">


                                <label>

                                    <input
                                        type="checkbox"
                                        checked={form.IsActive}
                                        onChange={change("IsActive")}
                                    />

                                    Active

                                </label>


                                <label>

                                    <input
                                        type="checkbox"
                                        checked={form.IsEmailVerified}
                                        onChange={change("IsEmailVerified")}
                                    />

                                    Email Verified

                                </label>


                            </div>


                            <div className="form-actions">


                                <button

                                    type="button"

                                    className="cancel-btn"

                                    onClick={cancelForm}

                                >

                                    <X size={15} />

                                    Cancel

                                </button>



                                <button

                                    type="submit"

                                    className="save-btn"

                                    disabled={loading}

                                >


                                    {

                                        loading

                                            ?

                                            <Loader2 className="spin" />

                                            :

                                            <Sparkles />

                                    }


                                    {

                                        form.UserId

                                            ?

                                            "Update User"

                                            :

                                            "Save User"

                                    }


                                </button>


                            </div>
                        </form>



                    </div>



            }



        </div>



    )


}
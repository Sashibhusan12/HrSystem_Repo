import React, { useEffect, useState } from "react";
import {
    Sparkles,
    Check,
    AlertCircle,
    Loader2,
    X,
    Plus,
    Edit3,
    ChevronLeft,
    ChevronRight
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import "../../styles/tenant.css";


// Matches a standard GUID/UUID string, e.g. f68b8f48-e8b1-4b7e-baf7-7defb7bc2dcc
const GUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


const INITIAL_FORM = {

    BranchId: null,

    CompanyId: "",

    BranchCode: "",
    BranchName: "",

    Address: "",
    City: "",
    State: "",
    Country: "India",
    PinCode: "",

    Phone: "",
    Email: "",

    ManagerEmployeeId: "",

    IsHeadOffice: false,
    IsActive: true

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




export default function BranchManagement() {



    const {
        getBranches,
        createBranch,
        updateBranch,
        getCompanyProfile
    } = useAuth();



    const [branches, setBranches] = useState([]);
    const [companies, setCompanies] = useState([]);

    const [form, setForm] = useState(INITIAL_FORM);

    const [mode, setMode] = useState("list");

    const [loading, setLoading] = useState(false);

    const [listLoading, setListLoading] = useState(false);

    const [toast, setToast] = useState(null);

    const [errors, setErrors] = useState({});

    const [page, setPage] = useState(1);

    const [pageSize] = useState(10);

    const [totalCount, setTotalCount] = useState(0);

    const [totalPages, setTotalPages] = useState(1);



    useEffect(() => {

        loadCompanies();

    }, []);


    useEffect(() => {

        loadBranches(page);

        // eslint-disable-next-line react-hooks/exhaustive-deps

    }, [page]);




    const loadBranches = async (pageToLoad = page) => {


        setListLoading(true);


        const res = await getBranches({ page: pageToLoad, pageSize });


        if (res.success) {

            const payload = res.data;


            // Support either a plain array or a paged { items, totalCount, ... } shape

            if (Array.isArray(payload)) {

                setBranches(payload);

                setTotalCount(payload.length);

                setTotalPages(1);

            }

            else {

                setBranches(payload?.items || payload?.data || []);

                setTotalCount(payload?.totalCount ?? 0);

                setTotalPages(

                    payload?.totalPages

                    ??

                    Math.max(1, Math.ceil((payload?.totalCount ?? 0) / pageSize))

                );

            }

        }


        setListLoading(false);


    };

    const loadCompanies = async () => {

        const res = await getCompanyProfile();

        console.log("getCompanyProfile raw response:", res);

        if (!res.success) {

            // If this is a "no profile saved yet" 404, that's expected for new
            // tenants - just show an empty dropdown rather than erroring.
            setCompanies([]);

            return;

        }

        const payload = res.data;

        console.log("getCompanyProfile payload shape:", payload);

        // Support: plain array, { items: [...] }, { data: [...] },
        // { company: {...} } single object, or a bare single object.
        let list = [];

        if (Array.isArray(payload)) {

            list = payload;

        }

        else if (Array.isArray(payload?.items)) {

            list = payload.items;

        }

        else if (Array.isArray(payload?.data)) {

            list = payload.data;

        }

        else if (payload?.company && typeof payload.company === "object") {

            list = [payload.company];

        }

        else if (payload && typeof payload === "object") {

            // Bare single company object (what get-profile typically returns)
            list = [payload];

        }

        setCompanies(list);

    };

    const change = (field) => (e) => {

        const value = e.target.type === "checkbox"
            ? e.target.checked
            : e.target.value;


        setForm(prev => ({

            ...prev,
            [field]: value

        }));

    };

    const openAdd = () => {


        setForm({

            ...INITIAL_FORM,

            BranchId: null

        });


        setMode("form");


    };





    const cancelForm = () => {


        setForm(INITIAL_FORM);

        setMode("list");


    };

    const openEdit = (item) => {

        console.log("Edit item:", item);


        setForm({

            BranchId: item.branchId,

            CompanyId: item.companyId != null ? String(item.companyId) : "",


            BranchCode: item.branchCode || "",

            BranchName: item.branchName || "",


            Address: item.address || "",

            City: item.city || "",

            State: item.state || "",

            Country: item.country || "India",

            PinCode: item.pinCode || "",


            Phone: item.phone || "",

            Email: item.email || "",


            ManagerEmployeeId: item.managerEmployeeId || "",


            IsHeadOffice: item.isHeadOffice,


            IsActive: item.isActive

        });


        setMode("form");

    };

    const validateForm = () => {

        let newErrors = {};

        if (!form.CompanyId)
            newErrors.CompanyId = "Company is required";


        if (!form.BranchCode.trim())
            newErrors.BranchCode = "Branch Code is required";


        if (!form.BranchName.trim())
            newErrors.BranchName = "Branch Name is required";


        if (!form.Address.trim())
            newErrors.Address = "Address is required";


        if (!form.City.trim())
            newErrors.City = "City is required";


        if (!form.State.trim())
            newErrors.State = "State is required";


        if (!form.Country.trim())
            newErrors.Country = "Country is required";


        if (!form.PinCode.trim())
            newErrors.PinCode = "Pin Code is required";

        else if (!/^[0-9]{4,10}$/.test(form.PinCode))
            newErrors.PinCode = "Enter a valid Pin Code";


        if (!form.Phone.trim())
            newErrors.Phone = "Phone is required";

        else if (!/^[0-9]{10}$/.test(form.Phone))
            newErrors.Phone = "Enter valid 10 digit phone number";


        if (!form.Email.trim())
            newErrors.Email = "Email is required";

        else if (!/^\S+@\S+\.\S+$/.test(form.Email))
            newErrors.Email = "Invalid email format";


        if (form.ManagerEmployeeId.trim() && !GUID_REGEX.test(form.ManagerEmployeeId.trim()))
            newErrors.ManagerEmployeeId = "Enter a valid Employee ID (GUID), or leave blank";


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

            BranchId: form.BranchId,


            companyId: form.CompanyId || null,


            branchCode: form.BranchCode,

            branchName: form.BranchName,


            address: form.Address,

            city: form.City,

            state: form.State,

            country: form.Country,

            pinCode: form.PinCode,


            phone: form.Phone,

            email: form.Email,


            managerEmployeeId:

                GUID_REGEX.test((form.ManagerEmployeeId || "").trim())

                    ?

                    form.ManagerEmployeeId.trim()

                    :

                    null,


            isHeadOffice: form.IsHeadOffice,


            isActive: form.IsActive


        };


        console.log("Branch save payload:", payload);


        let result;



        if (form.BranchId) {


            result = await updateBranch(payload);


        }

        else {


            result = await createBranch(payload);


        }



        setLoading(false);




        if (result.success) {


            setToast({

                type: "success",

                message:

                    form.BranchId

                        ?

                        "Branch updated successfully"

                        :

                        "Branch created successfully"


            });



            setMode("list");


            if (form.BranchId) {

                loadBranches(page);

            }

            else if (page === 1) {

                loadBranches(1);

            }

            else {

                setPage(1);

            }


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

                        Branch Management

                    </div>



                    <h1>

                        Manage <span>Branches</span>

                    </h1>


                    <p>

                        Create and manage company branch locations

                    </p>



                </div>





                <button

                    className="tenant-btn"

                    onClick={openAdd}

                >


                    <Plus size={15} />

                    Add Branch


                </button>



            </div>









            {

                mode === "list"


                    ?

                    <div className="tenant-card">


                        <div className="tenant-table-wrap"><table>


                            <thead>

                                <tr>

                                    <th>Branch</th>

                                    <th>Location</th>

                                    <th>Phone</th>

                                    <th>Head Office</th>

                                    <th>Status</th>

                                    <th>Action</th>


                                </tr>


                            </thead>



                            <tbody>


                                {

                                    branches.map(b => (


                                        <tr key={b.branchId}>


                                            <td>

                                                <strong>

                                                    {b.branchName}

                                                </strong>

                                                <br />

                                                <small>

                                                    {b.branchCode}

                                                </small>


                                            </td>



                                            <td>

                                                {b.city}, {b.state}

                                                <br />

                                                <small>

                                                    {b.country}

                                                </small>

                                            </td>




                                            <td>

                                                {b.phone}

                                            </td>




                                            <td>

                                                {

                                                    b.isHeadOffice

                                                        ?

                                                        "Yes"

                                                        :

                                                        "No"

                                                }

                                            </td>




                                            <td>


                                                <span className={

                                                    b.isActive

                                                        ?

                                                        "active"

                                                        :

                                                        "inactive"

                                                }>


                                                    {

                                                        b.isActive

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

                                                    onClick={() => openEdit(b)}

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

                            listLoading &&

                            <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--c-ink-2)" }}>

                                <Loader2 className="spin" size={16} />

                                Loading branches...

                            </div>

                        }


                        {

                            !listLoading && branches.length === 0 &&

                            <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: "var(--c-ink-3)" }}>

                                No branches found

                            </div>

                        }


                        <div

                            className="pagination"

                            style={{

                                display: "flex",

                                alignItems: "center",

                                justifyContent: "space-between",

                                marginTop: 16,

                                paddingTop: 12,

                                borderTop: "1px solid var(--c-line)"

                            }}

                        >


                            <span style={{ fontSize: 13, color: "var(--c-ink-2)" }}>

                                Page {page} of {totalPages}

                                {

                                    totalCount > 0 &&

                                    ` · ${totalCount} branches`

                                }

                            </span>


                            <div style={{ display: "flex", gap: 8 }}>


                                <button

                                    type="button"

                                    className="tenant-btn"

                                    disabled={page <= 1 || listLoading}

                                    onClick={() => setPage(p => Math.max(1, p - 1))}

                                    style={{ opacity: (page <= 1 || listLoading) ? 0.5 : 1 }}

                                >

                                    <ChevronLeft size={15} />

                                    Prev

                                </button>


                                <button

                                    type="button"

                                    className="tenant-btn"

                                    disabled={page >= totalPages || listLoading}

                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}

                                    style={{ opacity: (page >= totalPages || listLoading) ? 0.5 : 1 }}

                                >

                                    Next

                                    <ChevronRight size={15} />

                                </button>


                            </div>


                        </div>


                    </div>



                    :





                    <div className="tenant-form-card">


                        <h2>


                            {

                                form.BranchId

                                    ?

                                    "Edit Branch"

                                    :

                                    "Create Branch"

                            }


                        </h2>




                        <form onSubmit={save}>


                            <div className="fields">


                                <div className="field">


                                    <label>

                                        Company

                                    </label>
                                    <select

                                        value={form.CompanyId != null ? String(form.CompanyId) : ""}

                                        onChange={change("CompanyId")}

                                        className={errors.CompanyId ? "error-input" : ""}

                                    >

                                        <option value="">
                                            Select Company
                                        </option>


                                        {
                                            (Array.isArray(companies) ? companies : []).map(c => {

                                                const id = c.companyId ?? c.CompanyId;

                                                const label =
                                                    c.displayName ?? c.DisplayName ??
                                                    c.legalCompanyName ?? c.LegalCompanyName ??
                                                    c.companyName ?? c.CompanyName ??
                                                    `Company #${id}`;

                                                return (

                                                    <option
                                                        key={id}
                                                        value={id != null ? String(id) : ""}
                                                    >

                                                        {label}

                                                    </option>

                                                );

                                            })
                                        }

                                    </select>
                                    {
                                        errors.CompanyId &&
                                        <small className="error-text">
                                            {errors.CompanyId}
                                        </small>
                                    }


                                </div>



                                {

                                    [


                                        ["BranchCode", "Branch Code"],

                                        ["BranchName", "Branch Name"],

                                        ["Address", "Address"],

                                        ["City", "City"],

                                        ["State", "State"],

                                        ["Country", "Country"],

                                        ["PinCode", "Pin Code"],

                                        ["Phone", "Phone"],

                                        ["Email", "Email"],

                                        //["ManagerEmployeeId", "Manager Employee ID"]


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
                                        checked={form.IsHeadOffice}
                                        onChange={change("IsHeadOffice")}
                                    />

                                    Head Office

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

                                        form.BranchId

                                            ?

                                            "Update Branch"

                                            :

                                            "Save Branch"

                                    }


                                </button>


                            </div>
                        </form>



                    </div>



            }



        </div>



    )


}
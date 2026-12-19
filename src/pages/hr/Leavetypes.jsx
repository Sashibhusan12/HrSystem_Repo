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


const GENDER_OPTIONS = ["All", "Male", "Female"];


const INITIAL_FORM = {

    LeaveTypeId: null,

    LeaveCode: "",
    LeaveName: "",

    MaxDays: "",

    CarryForward: false,
    Encashment: false,

    IsPaid: true,

    GenderApplicable: "All",

    Description: "",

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




export default function LeaveTypes() {



    const {
        getLeaveTypes,
        createLeaveType,
        updateLeaveType
    } = useAuth();



    const [leaveTypes, setLeaveTypes] = useState([]);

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

        loadLeaveTypes(page);

        // eslint-disable-next-line react-hooks/exhaustive-deps

    }, [page]);




    const loadLeaveTypes = async (pageToLoad = page) => {


        setListLoading(true);


        const res = await getLeaveTypes({ page: pageToLoad, pageSize });


        console.log("getLeaveTypes raw response:", res);

        if (res?.data?.items?.[0]) {

            console.log("First leave type item:", res.data.items[0]);

            console.log("First leave type item keys:", Object.keys(res.data.items[0]));

        }


        if (res.success) {

            const payload = res.data;


            // Support either a plain array or a paged { items, totalCount, ... } shape

            if (Array.isArray(payload)) {

                setLeaveTypes(payload);

                setTotalCount(payload.length);

                setTotalPages(1);

            }

            else {

                setLeaveTypes(payload?.items || payload?.data || []);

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

            LeaveTypeId: null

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

            LeaveTypeId: item.leaveTypeId,

            LeaveCode: item.leaveCode || "",

            LeaveName: item.leaveName || "",


            MaxDays:

                item.maxDays != null

                    ?

                    String(item.maxDays)

                    :

                    "",


            CarryForward: item.carryForward,

            Encashment: item.encashment,


            IsPaid: item.isPaid,


            GenderApplicable: item.genderApplicable || "All",


            Description: item.description || "",


            IsActive: item.isActive

        });


        setMode("form");

    };

    const validateForm = () => {

        let newErrors = {};

        if (!form.LeaveCode.trim())
            newErrors.LeaveCode = "Leave Code is required";


        if (!form.LeaveName.trim())
            newErrors.LeaveName = "Leave Name is required";


        if (
            form.MaxDays === "" ||
            isNaN(Number(form.MaxDays)) ||
            Number(form.MaxDays) < 0
        )
            newErrors.MaxDays = "Enter a valid number of days";


        if (!form.GenderApplicable)
            newErrors.GenderApplicable = "Gender Applicable is required";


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

            LeaveTypeId: form.LeaveTypeId,


            leaveCode: form.LeaveCode,

            leaveName: form.LeaveName,


            maxDays:

                form.MaxDays !== ""

                    ?

                    Number(form.MaxDays)

                    :

                    0,


            carryForward: form.CarryForward,

            encashment: form.Encashment,


            isPaid: form.IsPaid,


            genderApplicable: form.GenderApplicable,


            description: form.Description,


            isActive: form.IsActive


        };


        console.log("Leave type save payload:", payload);


        let result;



        if (form.LeaveTypeId) {


            result = await updateLeaveType(payload);


        }

        else {


            result = await createLeaveType(payload);


        }



        setLoading(false);




        if (result.success) {


            setToast({

                type: "success",

                message:

                    form.LeaveTypeId

                        ?

                        "Leave type updated successfully"

                        :

                        "Leave type created successfully"


            });



            setMode("list");


            if (form.LeaveTypeId) {

                loadLeaveTypes(page);

            }

            else if (page === 1) {

                loadLeaveTypes(1);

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

                        Leave Types

                    </div>



                    <h1>

                        Manage <span>Leave Types</span>

                    </h1>


                    <p>

                        Create and manage the leave types available to employees

                    </p>



                </div>





                <button

                    className="tenant-btn"

                    onClick={openAdd}

                >


                    <Plus size={15} />

                    Add Leave Type


                </button>



            </div>









            {

                mode === "list"


                    ?

                    <div className="tenant-card">


                        <div className="tenant-table-wrap"><table>


                            <thead>

                                <tr>

                                    <th>Leave Type</th>

                                    <th>Max Days</th>

                                    <th>Paid</th>

                                    <th>Carry Forward</th>

                                    <th>Encashment</th>

                                    <th>Gender</th>

                                    <th>Status</th>

                                    <th>Action</th>


                                </tr>


                            </thead>



                            <tbody>


                                {

                                    leaveTypes.map(l => (


                                        <tr key={l.leaveTypeId}>


                                            <td>

                                                <strong>

                                                    {l.leaveName}

                                                </strong>

                                                <br />

                                                <small>

                                                    {l.leaveCode}

                                                </small>


                                            </td>



                                            <td>

                                                {l.maxDays ?? "-"}

                                            </td>




                                            <td>

                                                {l.isPaid ? "Yes" : "No"}

                                            </td>




                                            <td>

                                                {l.carryForward ? "Yes" : "No"}

                                            </td>




                                            <td>

                                                {l.encashment ? "Yes" : "No"}

                                            </td>




                                            <td>

                                                {l.genderApplicable || "All"}

                                            </td>




                                            <td>


                                                <span className={

                                                    l.isActive

                                                        ?

                                                        "active"

                                                        :

                                                        "inactive"

                                                }>


                                                    {

                                                        l.isActive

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

                                                    onClick={() => openEdit(l)}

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

                                Loading leave types...

                            </div>

                        }


                        {

                            !listLoading && leaveTypes.length === 0 &&

                            <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: "var(--c-ink-3)" }}>

                                No leave types found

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

                                    ` · ${totalCount} leave types`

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

                                form.LeaveTypeId

                                    ?

                                    "Edit Leave Type"

                                    :

                                    "Create Leave Type"

                            }


                        </h2>




                        <form onSubmit={save}>


                            <div className="fields">


                                <div className="field">


                                    <label>

                                        Leave Code

                                    </label>



                                    <input

                                        value={form.LeaveCode || ""}

                                        onChange={change("LeaveCode")}

                                        className={errors.LeaveCode ? "error-input" : ""}

                                    />


                                    {
                                        errors.LeaveCode &&
                                        <small className="error-text">
                                            {errors.LeaveCode}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Leave Name

                                    </label>



                                    <input

                                        value={form.LeaveName || ""}

                                        onChange={change("LeaveName")}

                                        className={errors.LeaveName ? "error-input" : ""}

                                    />


                                    {
                                        errors.LeaveName &&
                                        <small className="error-text">
                                            {errors.LeaveName}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Max Days (per year)

                                    </label>



                                    <input

                                        type="number"

                                        min={0}

                                        value={form.MaxDays}

                                        onChange={change("MaxDays")}

                                        className={errors.MaxDays ? "error-input" : ""}

                                    />


                                    {
                                        errors.MaxDays &&
                                        <small className="error-text">
                                            {errors.MaxDays}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Gender Applicable

                                    </label>


                                    <select

                                        value={form.GenderApplicable}

                                        onChange={change("GenderApplicable")}

                                        className={errors.GenderApplicable ? "error-input" : ""}

                                    >

                                        {
                                            GENDER_OPTIONS.map(g => (

                                                <option key={g} value={g}>
                                                    {g}
                                                </option>

                                            ))
                                        }

                                    </select>
                                    {
                                        errors.GenderApplicable &&
                                        <small className="error-text">
                                            {errors.GenderApplicable}
                                        </small>
                                    }


                                </div>



                            </div>



                            <div className="notes-field">


                                <label>

                                    Description

                                </label>



                                <textarea

                                    placeholder="Enter leave type description..."

                                    value={form.Description || ""}

                                    onChange={change("Description")}


                                />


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
                                        checked={form.IsPaid}
                                        onChange={change("IsPaid")}
                                    />

                                    Paid Leave

                                </label>



                                <label>

                                    <input
                                        type="checkbox"
                                        checked={form.CarryForward}
                                        onChange={change("CarryForward")}
                                    />

                                    Carry Forward Allowed

                                </label>



                                <label>

                                    <input
                                        type="checkbox"
                                        checked={form.Encashment}
                                        onChange={change("Encashment")}
                                    />

                                    Encashment Allowed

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

                                        form.LeaveTypeId

                                            ?

                                            "Update Leave Type"

                                            :

                                            "Save Leave Type"

                                    }


                                </button>


                            </div>
                        </form>



                    </div>



            }



        </div>



    )


}
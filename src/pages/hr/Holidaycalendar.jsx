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
    ChevronRight,
    CalendarDays
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import "../../styles/tenant.css";


const HOLIDAY_TYPE_OPTIONS = [
    "National",
    "Regional",
    "Festival",
    "Restricted",
    "Other"
];


const INITIAL_FORM = {

    HolidayId: null,

    BranchId: "",

    HolidayName: "",

    HolidayDate: "",

    HolidayType: "National",

    Description: "",

    IsOptional: false,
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


// Formats an ISO/date-ish string into YYYY-MM-DD for <input type="date">
const toDateInputValue = (value) => {

    if (!value) return "";

    const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);

    return match ? match[1] : "";

};


const formatDisplayDate = (value) => {

    const iso = toDateInputValue(value);

    if (!iso) return "-";

    const d = new Date(iso + "T00:00:00");

    if (isNaN(d.getTime())) return iso;

    return d.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        weekday: "short"
    });

};




export default function HolidayCalendar() {



    const {
        getHolidays,
        createHoliday,
        updateHoliday,
        getBranches
    } = useAuth();



    const [holidays, setHolidays] = useState([]);
    const [branches, setBranches] = useState([]);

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

        loadBranches();

    }, []);


    useEffect(() => {

        loadHolidays(page);

        // eslint-disable-next-line react-hooks/exhaustive-deps

    }, [page]);




    const loadHolidays = async (pageToLoad = page) => {


        setListLoading(true);


        const res = await getHolidays({ page: pageToLoad, pageSize });


        console.log("getHolidays raw response:", res);

        if (res?.data?.items?.[0]) {

            console.log("First holiday item:", res.data.items[0]);

            console.log("First holiday item keys:", Object.keys(res.data.items[0]));

        }


        if (res.success) {

            const payload = res.data;


            // Support either a plain array or a paged { items, totalCount, ... } shape

            if (Array.isArray(payload)) {

                setHolidays(payload);

                setTotalCount(payload.length);

                setTotalPages(1);

            }

            else {

                setHolidays(payload?.items || payload?.data || []);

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

    const loadBranches = async () => {

        // Pull a large page since this just feeds a dropdown, not a paged table
        const res = await getBranches({ page: 1, pageSize: 500 });

        console.log("getBranches (for dropdown) raw response:", res);

        if (!res.success) {

            setBranches([]);

            return;

        }

        const payload = res.data;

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

        else if (payload && typeof payload === "object") {

            list = [payload];

        }

        setBranches(list);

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

            HolidayId: null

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

            HolidayId: item.holidayId,

            BranchId: item.branchId != null ? String(item.branchId) : "",


            HolidayName: item.holidayName || "",

            HolidayDate: toDateInputValue(item.holidayDate),

            HolidayType: item.holidayType || "National",


            Description: item.description || "",


            IsOptional: item.isOptional,


            IsActive: item.isActive

        });


        setMode("form");

    };

    const validateForm = () => {

        let newErrors = {};

        if (!form.HolidayName.trim())
            newErrors.HolidayName = "Holiday Name is required";


        if (!form.HolidayDate)
            newErrors.HolidayDate = "Holiday Date is required";


        if (!form.HolidayType)
            newErrors.HolidayType = "Holiday Type is required";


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

            HolidayId: form.HolidayId,


            // Blank Branch = applies to all branches for this tenant
            branchId: form.BranchId || null,


            holidayName: form.HolidayName,

            holidayDate: form.HolidayDate,

            holidayType: form.HolidayType,


            description: form.Description,


            isOptional: form.IsOptional,

            isActive: form.IsActive


        };


        console.log("Holiday save payload:", payload);


        let result;



        if (form.HolidayId) {


            result = await updateHoliday(payload);


        }

        else {


            result = await createHoliday(payload);


        }



        setLoading(false);




        if (result.success) {


            setToast({

                type: "success",

                message:

                    form.HolidayId

                        ?

                        "Holiday updated successfully"

                        :

                        "Holiday created successfully"


            });



            setMode("list");


            if (form.HolidayId) {

                loadHolidays(page);

            }

            else if (page === 1) {

                loadHolidays(1);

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


    const branchName = (branchId) => {

        if (!branchId) return "All Branches";

        const b = (Array.isArray(branches) ? branches : []).find(

            br => String(br.branchId ?? br.BranchId) === String(branchId)

        );

        return b ? (b.branchName ?? b.BranchName) : "-";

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

                        <CalendarDays size={12} />

                        Holiday Calendar

                    </div>



                    <h1>

                        Manage <span>Holidays</span>

                    </h1>


                    <p>

                        Create and manage the holiday calendar for your organization

                    </p>



                </div>





                <button

                    className="tenant-btn"

                    onClick={openAdd}

                >


                    <Plus size={15} />

                    Add Holiday


                </button>



            </div>









            {

                mode === "list"


                    ?

                    <div className="tenant-card">


                        <div className="tenant-table-wrap"><table>


                            <thead>

                                <tr>

                                    <th>Holiday</th>

                                    <th>Date</th>

                                    <th>Type</th>

                                    <th>Branch</th>

                                    <th>Status</th>

                                    <th>Action</th>


                                </tr>


                            </thead>



                            <tbody>


                                {

                                    holidays.map(h => (


                                        <tr key={h.holidayId}>


                                            <td>

                                                <strong>

                                                    {h.holidayName}

                                                </strong>

                                                {

                                                    h.isOptional &&

                                                    <>
                                                        <br />
                                                        <small>Optional</small>
                                                    </>

                                                }


                                            </td>



                                            <td>

                                                {formatDisplayDate(h.holidayDate)}

                                            </td>




                                            <td>

                                                <span className="plan">

                                                    {h.holidayType || "-"}

                                                </span>

                                            </td>




                                            <td>

                                                {h.branchName || branchName(h.branchId)}

                                            </td>




                                            <td>


                                                <span className={

                                                    h.isActive

                                                        ?

                                                        "active"

                                                        :

                                                        "inactive"

                                                }>


                                                    {

                                                        h.isActive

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

                                                    onClick={() => openEdit(h)}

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

                                Loading holidays...

                            </div>

                        }


                        {

                            !listLoading && holidays.length === 0 &&

                            <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: "var(--c-ink-3)" }}>

                                No holidays found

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

                                    ` · ${totalCount} holidays`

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

                                form.HolidayId

                                    ?

                                    "Edit Holiday"

                                    :

                                    "Create Holiday"

                            }


                        </h2>




                        <form onSubmit={save}>


                            <div className="fields">


                                <div className="field">


                                    <label>

                                        Branch

                                    </label>
                                    <select

                                        value={form.BranchId != null ? String(form.BranchId) : ""}

                                        onChange={change("BranchId")}

                                    >

                                        <option value="">
                                            All Branches
                                        </option>


                                        {
                                            (Array.isArray(branches) ? branches : []).map(b => {

                                                const id = b.branchId ?? b.BranchId;

                                                const label = b.branchName ?? b.BranchName ?? `Branch #${id}`;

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

                                    <small style={{ color: "var(--c-ink-3)" }}>

                                        Leave as "All Branches" for an organization-wide holiday

                                    </small>


                                </div>



                                <div className="field">


                                    <label>

                                        Holiday Name

                                    </label>



                                    <input

                                        value={form.HolidayName || ""}

                                        onChange={change("HolidayName")}

                                        className={errors.HolidayName ? "error-input" : ""}

                                    />


                                    {
                                        errors.HolidayName &&
                                        <small className="error-text">
                                            {errors.HolidayName}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Holiday Date

                                    </label>



                                    <input

                                        type="date"

                                        value={form.HolidayDate || ""}

                                        onChange={change("HolidayDate")}

                                        className={errors.HolidayDate ? "error-input" : ""}

                                    />


                                    {
                                        errors.HolidayDate &&
                                        <small className="error-text">
                                            {errors.HolidayDate}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Holiday Type

                                    </label>


                                    <select

                                        value={form.HolidayType}

                                        onChange={change("HolidayType")}

                                        className={errors.HolidayType ? "error-input" : ""}

                                    >

                                        {
                                            HOLIDAY_TYPE_OPTIONS.map(type => (

                                                <option key={type} value={type}>
                                                    {type}
                                                </option>

                                            ))
                                        }

                                    </select>
                                    {
                                        errors.HolidayType &&
                                        <small className="error-text">
                                            {errors.HolidayType}
                                        </small>
                                    }


                                </div>



                            </div>



                            <div className="notes-field">


                                <label>

                                    Description

                                </label>



                                <textarea

                                    placeholder="Enter holiday description..."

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
                                        checked={form.IsOptional}
                                        onChange={change("IsOptional")}
                                    />

                                    Optional Holiday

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

                                        form.HolidayId

                                            ?

                                            "Update Holiday"

                                            :

                                            "Save Holiday"

                                    }


                                </button>


                            </div>
                        </form>



                    </div>



            }



        </div>



    )


}
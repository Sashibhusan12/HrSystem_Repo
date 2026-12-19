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


const INITIAL_FORM = {

    AttendanceRuleId: null,

    ShiftId: "",

    RuleName: "",

    LateAfterMinutes: "",
    HalfDayAfterMinutes: "",
    AbsentAfterMinutes: "",
    EarlyExitMinutes: "",
    OvertimeAfterMinutes: "",

    AutoCheckout: false,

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


// Fields treated as non-negative integer minute thresholds
const MINUTE_FIELDS = [
    ["LateAfterMinutes", "Late After (minutes)"],
    ["HalfDayAfterMinutes", "Half Day After (minutes)"],
    ["AbsentAfterMinutes", "Absent After (minutes)"],
    ["EarlyExitMinutes", "Early Exit Threshold (minutes)"],
    ["OvertimeAfterMinutes", "Overtime After (minutes)"]
];




export default function AttendanceRules() {



    const {
        getAttendanceRules,
        createAttendanceRule,
        updateAttendanceRule,
        getShifts
    } = useAuth();



    const [rules, setRules] = useState([]);
    const [shifts, setShifts] = useState([]);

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

        loadShifts();

    }, []);


    useEffect(() => {

        loadRules(page);

        // eslint-disable-next-line react-hooks/exhaustive-deps

    }, [page]);




    const loadRules = async (pageToLoad = page) => {


        setListLoading(true);


        const res = await getAttendanceRules({ page: pageToLoad, pageSize });


        console.log("getAttendanceRules raw response:", res);

        if (res?.data?.items?.[0]) {

            console.log("First attendance rule item:", res.data.items[0]);

            console.log("First attendance rule item keys:", Object.keys(res.data.items[0]));

        }


        if (res.success) {

            const payload = res.data;


            // Support either a plain array or a paged { items, totalCount, ... } shape

            if (Array.isArray(payload)) {

                setRules(payload);

                setTotalCount(payload.length);

                setTotalPages(1);

            }

            else {

                setRules(payload?.items || payload?.data || []);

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

    const loadShifts = async () => {

        // Pull a large page since this just feeds a dropdown, not a paged table
        const res = await getShifts({ page: 1, pageSize: 500 });

        console.log("getShifts (for dropdown) raw response:", res);

        if (!res.success) {

            setShifts([]);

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

        setShifts(list);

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

            AttendanceRuleId: null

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

            AttendanceRuleId: item.attendanceRuleId,

            ShiftId: item.shiftId != null ? String(item.shiftId) : "",


            RuleName: item.ruleName || "",


            LateAfterMinutes:

                item.lateAfterMinutes != null ? String(item.lateAfterMinutes) : "",

            HalfDayAfterMinutes:

                item.halfDayAfterMinutes != null ? String(item.halfDayAfterMinutes) : "",

            AbsentAfterMinutes:

                item.absentAfterMinutes != null ? String(item.absentAfterMinutes) : "",

            EarlyExitMinutes:

                item.earlyExitMinutes != null ? String(item.earlyExitMinutes) : "",

            OvertimeAfterMinutes:

                item.overtimeAfterMinutes != null ? String(item.overtimeAfterMinutes) : "",


            AutoCheckout: item.autoCheckout,


            IsActive: item.isActive

        });


        setMode("form");

    };

    const validateForm = () => {

        let newErrors = {};

        if (!form.ShiftId)
            newErrors.ShiftId = "Shift is required";


        if (!form.RuleName.trim())
            newErrors.RuleName = "Rule Name is required";


        // Each minute threshold, if provided, must be a valid non-negative number
        MINUTE_FIELDS.forEach(([field, label]) => {

            const value = form[field];

            if (value !== "" && (isNaN(Number(value)) || Number(value) < 0)) {

                newErrors[field] = `${label} must be a valid non-negative number`;

            }

        });


        // Logical ordering: Late < Half Day < Absent, since each threshold
        // should trigger progressively later than the one before it
        const late = form.LateAfterMinutes !== "" ? Number(form.LateAfterMinutes) : null;

        const halfDay = form.HalfDayAfterMinutes !== "" ? Number(form.HalfDayAfterMinutes) : null;

        const absent = form.AbsentAfterMinutes !== "" ? Number(form.AbsentAfterMinutes) : null;

        if (

            late != null &&

            halfDay != null &&

            !newErrors.LateAfterMinutes &&

            !newErrors.HalfDayAfterMinutes &&

            late >= halfDay

        ) {

            newErrors.HalfDayAfterMinutes =
                "Half Day threshold must be greater than the Late threshold";

        }

        if (

            halfDay != null &&

            absent != null &&

            !newErrors.HalfDayAfterMinutes &&

            !newErrors.AbsentAfterMinutes &&

            halfDay >= absent

        ) {

            newErrors.AbsentAfterMinutes =
                "Absent threshold must be greater than the Half Day threshold";

        }

        if (

            late != null &&

            absent != null &&

            halfDay == null &&

            !newErrors.LateAfterMinutes &&

            !newErrors.AbsentAfterMinutes &&

            late >= absent

        ) {

            newErrors.AbsentAfterMinutes =
                "Absent threshold must be greater than the Late threshold";

        }


        setErrors(newErrors);


        return Object.keys(newErrors).length === 0;

    };
    const save = async (e) => {


        e.preventDefault();

        if (!validateForm()) {
            return;
        }
        setLoading(true);


        const toIntOrNull = (value) => (value !== "" ? Number(value) : null);


        const payload = {

            AttendanceRuleId: form.AttendanceRuleId,


            shiftId: form.ShiftId || null,


            ruleName: form.RuleName,


            lateAfterMinutes: toIntOrNull(form.LateAfterMinutes),

            halfDayAfterMinutes: toIntOrNull(form.HalfDayAfterMinutes),

            absentAfterMinutes: toIntOrNull(form.AbsentAfterMinutes),

            earlyExitMinutes: toIntOrNull(form.EarlyExitMinutes),

            overtimeAfterMinutes: toIntOrNull(form.OvertimeAfterMinutes),


            autoCheckout: form.AutoCheckout,


            isActive: form.IsActive


        };


        console.log("Attendance rule save payload:", payload);


        let result;



        if (form.AttendanceRuleId) {


            result = await updateAttendanceRule(payload);


        }

        else {


            result = await createAttendanceRule(payload);


        }



        setLoading(false);




        if (result.success) {


            setToast({

                type: "success",

                message:

                    form.AttendanceRuleId

                        ?

                        "Attendance rule updated successfully"

                        :

                        "Attendance rule created successfully"


            });



            setMode("list");


            if (form.AttendanceRuleId) {

                loadRules(page);

            }

            else if (page === 1) {

                loadRules(1);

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


    const shiftName = (shiftId) => {

        const s = (Array.isArray(shifts) ? shifts : []).find(

            sh => String(sh.shiftId ?? sh.ShiftId) === String(shiftId)

        );

        return s ? (s.shiftName ?? s.ShiftName) : "-";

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

                        Attendance Rules

                    </div>



                    <h1>

                        Manage <span>Attendance Rules</span>

                    </h1>


                    <p>

                        Define late, half-day, absent, and overtime thresholds per shift

                    </p>



                </div>





                <button

                    className="tenant-btn"

                    onClick={openAdd}

                >


                    <Plus size={15} />

                    Add Rule


                </button>



            </div>









            {

                mode === "list"


                    ?

                    <div className="tenant-card">


                        <div className="tenant-table-wrap"><table>


                            <thead>

                                <tr>

                                    <th>Rule</th>

                                    <th>Shift</th>

                                    <th>Late / Half Day / Absent</th>

                                    <th>Early Exit / OT</th>

                                    <th>Status</th>

                                    <th>Action</th>


                                </tr>


                            </thead>



                            <tbody>


                                {

                                    rules.map(r => (


                                        <tr key={r.attendanceRuleId}>


                                            <td>

                                                <strong>

                                                    {r.ruleName}

                                                </strong>

                                                {

                                                    r.autoCheckout &&

                                                    <>
                                                        <br />
                                                        <small>Auto Checkout</small>
                                                    </>

                                                }


                                            </td>



                                            <td>

                                                {r.shiftName || shiftName(r.shiftId)}

                                            </td>




                                            <td>

                                                {r.lateAfterMinutes ?? "-"}m / {r.halfDayAfterMinutes ?? "-"}m / {r.absentAfterMinutes ?? "-"}m

                                            </td>




                                            <td>

                                                {r.earlyExitMinutes ?? "-"}m / {r.overtimeAfterMinutes ?? "-"}m

                                            </td>




                                            <td>


                                                <span className={

                                                    r.isActive

                                                        ?

                                                        "active"

                                                        :

                                                        "inactive"

                                                }>


                                                    {

                                                        r.isActive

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

                                                    onClick={() => openEdit(r)}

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

                                Loading attendance rules...

                            </div>

                        }


                        {

                            !listLoading && rules.length === 0 &&

                            <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: "var(--c-ink-3)" }}>

                                No attendance rules found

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

                                    ` · ${totalCount} rules`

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

                                form.AttendanceRuleId

                                    ?

                                    "Edit Attendance Rule"

                                    :

                                    "Create Attendance Rule"

                            }


                        </h2>




                        <form onSubmit={save}>


                            <div className="fields">


                                <div className="field">


                                    <label>

                                        Shift

                                    </label>
                                    <select

                                        value={form.ShiftId != null ? String(form.ShiftId) : ""}

                                        onChange={change("ShiftId")}

                                        className={errors.ShiftId ? "error-input" : ""}

                                    >

                                        <option value="">
                                            Select Shift
                                        </option>


                                        {
                                            (Array.isArray(shifts) ? shifts : []).map(s => {

                                                const id = s.shiftId ?? s.ShiftId;

                                                const label = s.shiftName ?? s.ShiftName ?? `Shift #${id}`;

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
                                        errors.ShiftId &&
                                        <small className="error-text">
                                            {errors.ShiftId}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Rule Name

                                    </label>



                                    <input

                                        value={form.RuleName || ""}

                                        onChange={change("RuleName")}

                                        className={errors.RuleName ? "error-input" : ""}

                                    />


                                    {
                                        errors.RuleName &&
                                        <small className="error-text">
                                            {errors.RuleName}
                                        </small>
                                    }


                                </div>



                                {

                                    MINUTE_FIELDS.map(([field, label]) => (

                                        <div

                                            className="field"

                                            key={field}

                                        >


                                            <label>

                                                {label}

                                            </label>



                                            <input

                                                type="number"

                                                min={0}

                                                value={form[field]}

                                                onChange={change(field)}

                                                className={errors[field] ? "error-input" : ""}

                                            />


                                            {
                                                errors[field] &&
                                                <small className="error-text">
                                                    {errors[field]}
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
                                        checked={form.AutoCheckout}
                                        onChange={change("AutoCheckout")}
                                    />

                                    Auto Checkout (at shift end)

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

                                        form.AttendanceRuleId

                                            ?

                                            "Update Rule"

                                            :

                                            "Save Rule"

                                    }


                                </button>


                            </div>
                        </form>



                    </div>



            }



        </div>



    )


}
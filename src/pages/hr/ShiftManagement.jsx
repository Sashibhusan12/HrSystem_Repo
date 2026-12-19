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


const WEEKLY_OFF_OPTIONS = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday"
];


const INITIAL_FORM = {

    ShiftId: null,

    BranchId: "",

    ShiftName: "",

    StartTime: "",
    EndTime: "",

    BreakMinutes: "",
    GraceMinutes: "",

    WeeklyOff: [],

    IsNightShift: false,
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


// HH:mm:ss / HH:mm / TimeSpan-ish string -> HH:mm for <input type="time">
const toTimeInputValue = (value) => {

    if (!value) return "";

    const match = String(value).match(/^(\d{1,2}):(\d{2})/);

    if (!match) return "";

    return `${match[1].padStart(2, "0")}:${match[2]}`;

};


// "HH:mm" -> minutes since midnight, or null if invalid/empty
const timeToMinutes = (value) => {

    if (!value) return null;

    const match = String(value).match(/^(\d{1,2}):(\d{2})/);

    if (!match) return null;

    const hours = Number(match[1]);

    const minutes = Number(match[2]);

    if (isNaN(hours) || isNaN(minutes)) return null;

    return hours * 60 + minutes;

};


// Duration in minutes between two "HH:mm" times, accounting for a shift
// that crosses midnight (end time numerically before/equal start time)
const shiftDurationMinutes = (startTime, endTime) => {

    const start = timeToMinutes(startTime);

    const end = timeToMinutes(endTime);

    if (start == null || end == null) return null;

    if (end > start) return end - start;

    // Crosses midnight (or exactly 24h if equal, treated separately elsewhere)
    return (24 * 60 - start) + end;

};


const formatDuration = (minutes) => {

    if (minutes == null) return "";

    const h = Math.floor(minutes / 60);

    const m = minutes % 60;

    return `${h}h ${m}m`;

};




export default function ShiftManagement() {



    const {
        getShifts,
        createShift,
        updateShift,
        getBranches
    } = useAuth();



    const [shifts, setShifts] = useState([]);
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

        loadShifts(page);

        // eslint-disable-next-line react-hooks/exhaustive-deps

    }, [page]);




    const loadShifts = async (pageToLoad = page) => {


        setListLoading(true);


        const res = await getShifts({ page: pageToLoad, pageSize });


        console.log("getShifts raw response:", res);

        if (res?.data?.items?.[0]) {

            console.log("First shift item:", res.data.items[0]);

            console.log("First shift item keys:", Object.keys(res.data.items[0]));

        }


        if (res.success) {

            const payload = res.data;


            // Support either a plain array or a paged { items, totalCount, ... } shape

            if (Array.isArray(payload)) {

                setShifts(payload);

                setTotalCount(payload.length);

                setTotalPages(1);

            }

            else {

                setShifts(payload?.items || payload?.data || []);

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

    const toggleWeeklyOff = (day) => (e) => {

        setForm(prev => ({

            ...prev,

            WeeklyOff:

                e.target.checked

                    ?

                    [...prev.WeeklyOff, day]

                    :

                    prev.WeeklyOff.filter(d => d !== day)

        }));

    };

    const openAdd = () => {


        setForm({

            ...INITIAL_FORM,

            ShiftId: null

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

            ShiftId: item.shiftId,

            BranchId: item.branchId != null ? String(item.branchId) : "",


            ShiftName: item.shiftName || "",


            StartTime: toTimeInputValue(item.startTime),

            EndTime: toTimeInputValue(item.endTime),


            BreakMinutes:

                item.breakMinutes != null

                    ?

                    String(item.breakMinutes)

                    :

                    "",


            GraceMinutes:

                item.graceMinutes != null

                    ?

                    String(item.graceMinutes)

                    :

                    "",


            WeeklyOff:

                item.weeklyOff

                    ?

                    String(item.weeklyOff).split(",").map(d => d.trim()).filter(Boolean)

                    :

                    [],


            IsNightShift: item.isNightShift,


            IsActive: item.isActive

        });


        setMode("form");

    };

    const validateForm = () => {

        let newErrors = {};

        if (!form.BranchId)
            newErrors.BranchId = "Branch is required";


        if (!form.ShiftName.trim())
            newErrors.ShiftName = "Shift Name is required";


        if (!form.StartTime)
            newErrors.StartTime = "Start Time is required";


        if (!form.EndTime)
            newErrors.EndTime = "End Time is required";


        if (form.StartTime && form.EndTime) {

            if (form.StartTime === form.EndTime) {

                newErrors.EndTime = "Start Time and End Time cannot be the same";

            }

            else {

                const startMin = timeToMinutes(form.StartTime);

                const endMin = timeToMinutes(form.EndTime);

                const crossesMidnight = endMin <= startMin;

                // A day shift (not flagged as Night Shift) must end after it starts,
                // on the same clock day. If it doesn't, either the times are wrong
                // or this shift actually needs the Night Shift flag.
                if (!form.IsNightShift && crossesMidnight) {

                    newErrors.EndTime =
                        "End Time must be after Start Time for a day shift. " +
                        "If this shift runs past midnight, mark it as a Night Shift.";

                }

                // A shift genuinely flagged as crossing midnight should actually
                // cross midnight - catches the flag being left on by mistake.
                if (form.IsNightShift && !crossesMidnight) {

                    newErrors.EndTime =
                        "This is marked as a Night Shift, but End Time is after Start Time " +
                        "on the same day. Uncheck Night Shift, or set an End Time earlier " +
                        "than Start Time to indicate it crosses midnight.";

                }

                // Break can't consume the entire shift (or more of it)
                const duration = shiftDurationMinutes(form.StartTime, form.EndTime);

                if (

                    duration != null &&

                    form.BreakMinutes !== "" &&

                    !isNaN(Number(form.BreakMinutes)) &&

                    Number(form.BreakMinutes) >= duration

                ) {

                    newErrors.BreakMinutes =
                        "Break time cannot be equal to or longer than the total shift duration.";

                }

            }

        }


        if (

            form.BreakMinutes !== "" &&

            (isNaN(Number(form.BreakMinutes)) || Number(form.BreakMinutes) < 0)

        )
            newErrors.BreakMinutes = "Enter a valid number of minutes";


        if (

            form.GraceMinutes !== "" &&

            (isNaN(Number(form.GraceMinutes)) || Number(form.GraceMinutes) < 0)

        )
            newErrors.GraceMinutes = "Enter a valid number of minutes";


        if (!form.WeeklyOff || form.WeeklyOff.length === 0)
            newErrors.WeeklyOff = "Select at least one Weekly Off day";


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

            ShiftId: form.ShiftId,


            branchId: form.BranchId || null,


            shiftName: form.ShiftName,


            // <input type="time"> gives "HH:mm" - append seconds for a
            // TimeSpan-friendly "HH:mm:ss" string
            startTime: form.StartTime ? `${form.StartTime}:00` : null,

            endTime: form.EndTime ? `${form.EndTime}:00` : null,


            breakMinutes:

                form.BreakMinutes !== ""

                    ?

                    Number(form.BreakMinutes)

                    :

                    0,


            graceMinutes:

                form.GraceMinutes !== ""

                    ?

                    Number(form.GraceMinutes)

                    :

                    0,


            weeklyOff: (form.WeeklyOff || []).join(","),


            isNightShift: form.IsNightShift,


            isActive: form.IsActive


        };


        console.log("Shift save payload:", payload);


        let result;



        if (form.ShiftId) {


            result = await updateShift(payload);


        }

        else {


            result = await createShift(payload);


        }



        setLoading(false);




        if (result.success) {


            setToast({

                type: "success",

                message:

                    form.ShiftId

                        ?

                        "Shift updated successfully"

                        :

                        "Shift created successfully"


            });



            setMode("list");


            if (form.ShiftId) {

                loadShifts(page);

            }

            else if (page === 1) {

                loadShifts(1);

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

                        <Sparkles size={12} />

                        Shift Management

                    </div>



                    <h1>

                        Manage <span>Shifts</span>

                    </h1>


                    <p>

                        Create and manage work shifts for each branch

                    </p>



                </div>





                <button

                    className="tenant-btn"

                    onClick={openAdd}

                >


                    <Plus size={15} />

                    Add Shift


                </button>



            </div>









            {

                mode === "list"


                    ?

                    <div className="tenant-card">


                        <div className="tenant-table-wrap"><table>


                            <thead>

                                <tr>

                                    <th>Shift</th>

                                    <th>Branch</th>

                                    <th>Timing</th>

                                    <th>Weekly Off</th>

                                    <th>Status</th>

                                    <th>Action</th>


                                </tr>


                            </thead>



                            <tbody>


                                {

                                    shifts.map(s => (


                                        <tr key={s.shiftId}>


                                            <td>

                                                <strong>

                                                    {s.shiftName}

                                                </strong>

                                                {

                                                    s.isNightShift &&

                                                    <>
                                                        <br />
                                                        <small>Night Shift</small>
                                                    </>

                                                }


                                            </td>



                                            <td>

                                                {s.branchName || branchName(s.branchId)}

                                            </td>




                                            <td>

                                                {toTimeInputValue(s.startTime)} - {toTimeInputValue(s.endTime)}

                                                <br />

                                                <small>

                                                    Break {s.breakMinutes ?? 0}m · Grace {s.graceMinutes ?? 0}m

                                                </small>

                                            </td>




                                            <td>

                                                {s.weeklyOff || "-"}

                                            </td>




                                            <td>


                                                <span className={

                                                    s.isActive

                                                        ?

                                                        "active"

                                                        :

                                                        "inactive"

                                                }>


                                                    {

                                                        s.isActive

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

                                                    onClick={() => openEdit(s)}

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

                                Loading shifts...

                            </div>

                        }


                        {

                            !listLoading && shifts.length === 0 &&

                            <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: "var(--c-ink-3)" }}>

                                No shifts found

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

                                    ` · ${totalCount} shifts`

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

                                form.ShiftId

                                    ?

                                    "Edit Shift"

                                    :

                                    "Create Shift"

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

                                        className={errors.BranchId ? "error-input" : ""}

                                    >

                                        <option value="">
                                            Select Branch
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
                                    {
                                        errors.BranchId &&
                                        <small className="error-text">
                                            {errors.BranchId}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Shift Name

                                    </label>



                                    <input

                                        value={form.ShiftName || ""}

                                        onChange={change("ShiftName")}

                                        className={errors.ShiftName ? "error-input" : ""}

                                    />


                                    {
                                        errors.ShiftName &&
                                        <small className="error-text">
                                            {errors.ShiftName}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Start Time

                                    </label>



                                    <input

                                        type="time"

                                        value={form.StartTime || ""}

                                        onChange={change("StartTime")}

                                        className={errors.StartTime ? "error-input" : ""}

                                    />


                                    {
                                        errors.StartTime &&
                                        <small className="error-text">
                                            {errors.StartTime}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        End Time

                                    </label>



                                    <input

                                        type="time"

                                        value={form.EndTime || ""}

                                        onChange={change("EndTime")}

                                        className={errors.EndTime ? "error-input" : ""}

                                    />


                                    {
                                        errors.EndTime &&
                                        <small className="error-text">
                                            {errors.EndTime}
                                        </small>
                                    }


                                    {

                                        !errors.EndTime &&

                                        form.StartTime &&

                                        form.EndTime &&

                                        form.StartTime !== form.EndTime &&

                                        <small style={{ color: "var(--c-ink-2)" }}>

                                            Duration: {formatDuration(shiftDurationMinutes(form.StartTime, form.EndTime))}

                                            {

                                                timeToMinutes(form.EndTime) <= timeToMinutes(form.StartTime) &&

                                                " (crosses midnight)"

                                            }

                                        </small>

                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Break (minutes)

                                    </label>



                                    <input

                                        type="number"

                                        min={0}

                                        value={form.BreakMinutes}

                                        onChange={change("BreakMinutes")}

                                        className={errors.BreakMinutes ? "error-input" : ""}

                                    />


                                    {
                                        errors.BreakMinutes &&
                                        <small className="error-text">
                                            {errors.BreakMinutes}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Grace (minutes)

                                    </label>



                                    <input

                                        type="number"

                                        min={0}

                                        value={form.GraceMinutes}

                                        onChange={change("GraceMinutes")}

                                        className={errors.GraceMinutes ? "error-input" : ""}

                                    />


                                    {
                                        errors.GraceMinutes &&
                                        <small className="error-text">
                                            {errors.GraceMinutes}
                                        </small>
                                    }


                                </div>



                                <div className="field" style={{ gridColumn: "1 / -1" }}>


                                    <label>

                                        Weekly Off

                                    </label>


                                    <div

                                        style={{

                                            display: "flex",

                                            flexWrap: "wrap",

                                            gap: "10px 16px",

                                            padding: "8px 0"

                                        }}

                                    >

                                        {
                                            WEEKLY_OFF_OPTIONS.map(day => (

                                                <label

                                                    key={day}

                                                    style={{

                                                        display: "flex",

                                                        alignItems: "center",

                                                        gap: 6,

                                                        fontSize: 13.5,

                                                        fontWeight: "normal",

                                                        cursor: "pointer"

                                                    }}

                                                >

                                                    <input
                                                        type="checkbox"
                                                        checked={form.WeeklyOff.includes(day)}
                                                        onChange={toggleWeeklyOff(day)}
                                                    />

                                                    {day}

                                                </label>

                                            ))
                                        }

                                    </div>

                                    {
                                        errors.WeeklyOff &&
                                        <small className="error-text">
                                            {errors.WeeklyOff}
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
                                        checked={form.IsNightShift}
                                        onChange={change("IsNightShift")}
                                    />

                                    Night Shift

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

                                        form.ShiftId

                                            ?

                                            "Update Shift"

                                            :

                                            "Save Shift"

                                    }


                                </button>


                            </div>
                        </form>



                    </div>



            }



        </div>



    )


}
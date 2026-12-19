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

    DesignationId: null,

    DepartmentId: "",

    DesignationCode: "",
    DesignationName: "",

    DesignationLevel: "",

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




export default function DesignationManagement() {



    const {
        getDesignationshr,
        createDesignation,
        updateDesignation,
        getDepartments
    } = useAuth();



    const [designations, setDesignations] = useState([]);
    const [departments, setDepartments] = useState([]);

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

        loadDepartments();

    }, []);


    useEffect(() => {

        loadDesignations(page);

        // eslint-disable-next-line react-hooks/exhaustive-deps

    }, [page]);




    const loadDesignations = async (pageToLoad = page) => {


        setListLoading(true);


        const res = await getDesignationshr({ page: pageToLoad, pageSize });


        console.log("getDesignations raw response:", res);

        if (res?.data?.items?.[0]) {

            console.log("First designation item:", res.data.items[0]);

            console.log("First designation item keys:", Object.keys(res.data.items[0]));

        }


        if (res.success) {

            const payload = res.data;


            // Support either a plain array or a paged { items, totalCount, ... } shape

            if (Array.isArray(payload)) {

                setDesignations(payload);

                setTotalCount(payload.length);

                setTotalPages(1);

            }

            else {

                setDesignations(payload?.items || payload?.data || []);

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

    const loadDepartments = async () => {

        // Pull a large page since this just feeds a dropdown, not a paged table
        const res = await getDepartments({ page: 1, pageSize: 500 });

        console.log("getDepartments (for dropdown) raw response:", res);

        if (!res.success) {

            setDepartments([]);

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

        setDepartments(list);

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

            DesignationId: null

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

            DesignationId: item.designationId,

            DepartmentId: item.departmentId != null ? String(item.departmentId) : "",


            DesignationCode: item.designationCode || "",

            DesignationName: item.designationName || "",


            DesignationLevel:

                item.designationLevel != null

                    ?

                    String(item.designationLevel)

                    :

                    "",


            Description: item.description || "",


            IsActive: item.isActive

        });


        setMode("form");

    };

    const validateForm = () => {

        let newErrors = {};

        if (!form.DepartmentId)
            newErrors.DepartmentId = "Department is required";


        if (!form.DesignationCode.trim())
            newErrors.DesignationCode = "Designation Code is required";


        if (!form.DesignationName.trim())
            newErrors.DesignationName = "Designation Name is required";


        if (

            form.DesignationLevel !== "" &&

            (isNaN(Number(form.DesignationLevel)) || Number(form.DesignationLevel) < 0)

        )
            newErrors.DesignationLevel = "Enter a valid level (0 or higher)";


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

            DesignationId: form.DesignationId,


            departmentId: form.DepartmentId || null,


            designationCode: form.DesignationCode,

            designationName: form.DesignationName,


            designationLevel:

                form.DesignationLevel !== ""

                    ?

                    Number(form.DesignationLevel)

                    :

                    null,


            description: form.Description,


            isActive: form.IsActive


        };


        console.log("Designation save payload:", payload);


        let result;



        if (form.DesignationId) {


            result = await updateDesignation(payload);


        }

        else {


            result = await createDesignation(payload);


        }



        setLoading(false);




        if (result.success) {


            setToast({

                type: "success",

                message:

                    form.DesignationId

                        ?

                        "Designation updated successfully"

                        :

                        "Designation created successfully"


            });



            setMode("list");


            if (form.DesignationId) {

                loadDesignations(page);

            }

            else if (page === 1) {

                loadDesignations(1);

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


    const departmentName = (departmentId) => {

        const d = (Array.isArray(departments) ? departments : []).find(

            dep => String(dep.departmentId ?? dep.DepartmentId) === String(departmentId)

        );

        return d ? (d.departmentName ?? d.DepartmentName) : "-";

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

                        Designation Management

                    </div>



                    <h1>

                        Manage <span>Designations</span>

                    </h1>


                    <p>

                        Create and manage designations within each department

                    </p>



                </div>





                <button

                    className="tenant-btn"

                    onClick={openAdd}

                >


                    <Plus size={15} />

                    Add Designation


                </button>



            </div>









            {

                mode === "list"


                    ?

                    <div className="tenant-card">


                        <div className="tenant-table-wrap"><table>


                            <thead>

                                <tr>

                                    <th>Designation</th>

                                    <th>Department</th>

                                    <th>Level</th>

                                    <th>Status</th>

                                    <th>Action</th>


                                </tr>


                            </thead>



                            <tbody>


                                {

                                    designations.map(d => (


                                        <tr key={d.designationId}>


                                            <td>

                                                <strong>

                                                    {d.designationName}

                                                </strong>

                                                <br />

                                                <small>

                                                    {d.designationCode}

                                                </small>


                                            </td>



                                            <td>

                                                {d.departmentName || departmentName(d.departmentId)}

                                            </td>




                                            <td>

                                                {d.designationLevel ?? "-"}

                                            </td>




                                            <td>


                                                <span className={

                                                    d.isActive

                                                        ?

                                                        "active"

                                                        :

                                                        "inactive"

                                                }>


                                                    {

                                                        d.isActive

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

                                                    onClick={() => openEdit(d)}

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

                                Loading designations...

                            </div>

                        }


                        {

                            !listLoading && designations.length === 0 &&

                            <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: "var(--c-ink-3)" }}>

                                No designations found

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

                                    ` · ${totalCount} designations`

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

                                form.DesignationId

                                    ?

                                    "Edit Designation"

                                    :

                                    "Create Designation"

                            }


                        </h2>




                        <form onSubmit={save}>


                            <div className="fields">


                                <div className="field">


                                    <label>

                                        Department

                                    </label>
                                    <select

                                        value={form.DepartmentId != null ? String(form.DepartmentId) : ""}

                                        onChange={change("DepartmentId")}

                                        className={errors.DepartmentId ? "error-input" : ""}

                                    >

                                        <option value="">
                                            Select Department
                                        </option>


                                        {
                                            (Array.isArray(departments) ? departments : []).map(dep => {

                                                const id = dep.departmentId ?? dep.DepartmentId;

                                                const label = dep.departmentName ?? dep.DepartmentName ?? `Department #${id}`;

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
                                        errors.DepartmentId &&
                                        <small className="error-text">
                                            {errors.DepartmentId}
                                        </small>
                                    }


                                </div>



                                {

                                    [


                                        ["DesignationCode", "Designation Code"],

                                        ["DesignationName", "Designation Name"],

                                        ["DesignationLevel", "Designation Level"]


                                    ].map(x => (


                                        <div

                                            className="field"

                                            key={x[0]}

                                        >


                                            <label>

                                                {x[1]}

                                            </label>



                                            <input

                                                type={x[0] === "DesignationLevel" ? "number" : "text"}

                                                min={x[0] === "DesignationLevel" ? 0 : undefined}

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



                            <div className="notes-field">


                                <label>

                                    Description

                                </label>



                                <textarea

                                    placeholder="Enter designation description..."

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

                                        form.DesignationId

                                            ?

                                            "Update Designation"

                                            :

                                            "Save Designation"

                                    }


                                </button>


                            </div>
                        </form>



                    </div>



            }



        </div>



    )


}
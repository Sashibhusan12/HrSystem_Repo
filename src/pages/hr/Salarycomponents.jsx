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


const COMPONENT_TYPE_OPTIONS = ["Earning", "Deduction"];

const CALCULATION_TYPE_OPTIONS = ["Fixed", "Percentage"];


const INITIAL_FORM = {

    SalaryComponentId: null,

    ComponentCode: "",
    ComponentName: "",

    ComponentType: "Earning",
    CalculationType: "Fixed",

    DefaultAmount: "",
    Percentage: "",

    IsTaxable: true,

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




export default function SalaryComponents() {



    const {
        getSalaryComponents,
        createSalaryComponent,
        updateSalaryComponent
    } = useAuth();



    const [components, setComponents] = useState([]);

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

        loadComponents(page);

        // eslint-disable-next-line react-hooks/exhaustive-deps

    }, [page]);




    const loadComponents = async (pageToLoad = page) => {


        setListLoading(true);


        const res = await getSalaryComponents({ page: pageToLoad, pageSize });


        console.log("getSalaryComponents raw response:", res);

        if (res?.data?.items?.[0]) {

            console.log("First salary component item:", res.data.items[0]);

            console.log("First salary component item keys:", Object.keys(res.data.items[0]));

        }


        if (res.success) {

            const payload = res.data;


            // Support either a plain array or a paged { items, totalCount, ... } shape

            if (Array.isArray(payload)) {

                setComponents(payload);

                setTotalCount(payload.length);

                setTotalPages(1);

            }

            else {

                setComponents(payload?.items || payload?.data || []);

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


        setForm(prev => {

            let updated = {
                ...prev,
                [field]: value
            };


            // Clear the value that no longer applies when the calculation
            // method changes, so a stale amount/percentage can't be submitted
            if (field === "CalculationType") {

                if (value === "Fixed") updated.Percentage = "";

                if (value === "Percentage") updated.DefaultAmount = "";

            }


            return updated;

        });

    };

    const openAdd = () => {


        setForm({

            ...INITIAL_FORM,

            SalaryComponentId: null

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

            SalaryComponentId: item.salaryComponentId,

            ComponentCode: item.componentCode || "",

            ComponentName: item.componentName || "",


            ComponentType: item.componentType || "Earning",

            CalculationType: item.calculationType || "Fixed",


            DefaultAmount:

                item.defaultAmount != null

                    ?

                    String(item.defaultAmount)

                    :

                    "",


            Percentage:

                item.percentage != null

                    ?

                    String(item.percentage)

                    :

                    "",


            IsTaxable: item.isTaxable,


            IsActive: item.isActive

        });


        setMode("form");

    };

    const validateForm = () => {

        let newErrors = {};

        if (!form.ComponentCode.trim())
            newErrors.ComponentCode = "Component Code is required";


        if (!form.ComponentName.trim())
            newErrors.ComponentName = "Component Name is required";


        if (!form.ComponentType)
            newErrors.ComponentType = "Component Type is required";


        if (!form.CalculationType)
            newErrors.CalculationType = "Calculation Type is required";


        // Only the field matching the chosen calculation method is required
        if (form.CalculationType === "Fixed") {

            if (
                form.DefaultAmount === "" ||
                isNaN(Number(form.DefaultAmount)) ||
                Number(form.DefaultAmount) < 0
            )
                newErrors.DefaultAmount = "Enter a valid amount (0 or higher)";

        }

        if (form.CalculationType === "Percentage") {

            if (
                form.Percentage === "" ||
                isNaN(Number(form.Percentage)) ||
                Number(form.Percentage) < 0 ||
                Number(form.Percentage) > 100
            )
                newErrors.Percentage = "Enter a valid percentage (0-100)";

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



        const payload = {

            SalaryComponentId: form.SalaryComponentId,


            componentCode: form.ComponentCode,

            componentName: form.ComponentName,


            componentType: form.ComponentType,

            calculationType: form.CalculationType,


            defaultAmount:

                form.CalculationType === "Fixed" && form.DefaultAmount !== ""

                    ?

                    Number(form.DefaultAmount)

                    :

                    null,


            percentage:

                form.CalculationType === "Percentage" && form.Percentage !== ""

                    ?

                    Number(form.Percentage)

                    :

                    null,


            isTaxable: form.IsTaxable,

            isActive: form.IsActive


        };


        console.log("Salary component save payload:", payload);


        let result;



        if (form.SalaryComponentId) {


            result = await updateSalaryComponent(payload);


        }

        else {


            result = await createSalaryComponent(payload);


        }



        setLoading(false);




        if (result.success) {


            setToast({

                type: "success",

                message:

                    form.SalaryComponentId

                        ?

                        "Salary component updated successfully"

                        :

                        "Salary component created successfully"


            });



            setMode("list");


            if (form.SalaryComponentId) {

                loadComponents(page);

            }

            else if (page === 1) {

                loadComponents(1);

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

                        Salary Components

                    </div>



                    <h1>

                        Manage <span>Salary Components</span>

                    </h1>


                    <p>

                        Define earnings, deductions, and how each is calculated

                    </p>



                </div>





                <button

                    className="tenant-btn"

                    onClick={openAdd}

                >


                    <Plus size={15} />

                    Add Component


                </button>



            </div>









            {

                mode === "list"


                    ?

                    <div className="tenant-card">


                        <div className="tenant-table-wrap"><table>


                            <thead>

                                <tr>

                                    <th>Component</th>

                                    <th>Type</th>

                                    <th>Calculation</th>

                                    <th>Value</th>

                                    <th>Taxable</th>

                                    <th>Status</th>

                                    <th>Action</th>


                                </tr>


                            </thead>



                            <tbody>


                                {

                                    components.map(c => (


                                        <tr key={c.salaryComponentId}>


                                            <td>

                                                <strong>

                                                    {c.componentName}

                                                </strong>

                                                <br />

                                                <small>

                                                    {c.componentCode}

                                                </small>


                                            </td>



                                            <td>

                                                <span className="plan">

                                                    {c.componentType}

                                                </span>

                                            </td>




                                            <td>

                                                {c.calculationType}

                                            </td>




                                            <td>

                                                {

                                                    c.calculationType === "Percentage"

                                                        ?

                                                        `${c.percentage ?? "-"}%`

                                                        :

                                                        (c.defaultAmount ?? "-")

                                                }

                                            </td>




                                            <td>

                                                {c.isTaxable ? "Yes" : "No"}

                                            </td>




                                            <td>


                                                <span className={

                                                    c.isActive

                                                        ?

                                                        "active"

                                                        :

                                                        "inactive"

                                                }>


                                                    {

                                                        c.isActive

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

                                                    onClick={() => openEdit(c)}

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

                                Loading salary components...

                            </div>

                        }


                        {

                            !listLoading && components.length === 0 &&

                            <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: "var(--c-ink-3)" }}>

                                No salary components found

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

                                    ` · ${totalCount} components`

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

                                form.SalaryComponentId

                                    ?

                                    "Edit Salary Component"

                                    :

                                    "Create Salary Component"

                            }


                        </h2>




                        <form onSubmit={save}>


                            <div className="fields">


                                <div className="field">


                                    <label>

                                        Component Code

                                    </label>



                                    <input

                                        value={form.ComponentCode || ""}

                                        onChange={change("ComponentCode")}

                                        className={errors.ComponentCode ? "error-input" : ""}

                                    />


                                    {
                                        errors.ComponentCode &&
                                        <small className="error-text">
                                            {errors.ComponentCode}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Component Name

                                    </label>



                                    <input

                                        value={form.ComponentName || ""}

                                        onChange={change("ComponentName")}

                                        className={errors.ComponentName ? "error-input" : ""}

                                    />


                                    {
                                        errors.ComponentName &&
                                        <small className="error-text">
                                            {errors.ComponentName}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Component Type

                                    </label>


                                    <select

                                        value={form.ComponentType}

                                        onChange={change("ComponentType")}

                                        className={errors.ComponentType ? "error-input" : ""}

                                    >

                                        {
                                            COMPONENT_TYPE_OPTIONS.map(t => (

                                                <option key={t} value={t}>
                                                    {t}
                                                </option>

                                            ))
                                        }

                                    </select>
                                    {
                                        errors.ComponentType &&
                                        <small className="error-text">
                                            {errors.ComponentType}
                                        </small>
                                    }


                                </div>



                                <div className="field">


                                    <label>

                                        Calculation Type

                                    </label>


                                    <select

                                        value={form.CalculationType}

                                        onChange={change("CalculationType")}

                                        className={errors.CalculationType ? "error-input" : ""}

                                    >

                                        {
                                            CALCULATION_TYPE_OPTIONS.map(t => (

                                                <option key={t} value={t}>
                                                    {t}
                                                </option>

                                            ))
                                        }

                                    </select>
                                    {
                                        errors.CalculationType &&
                                        <small className="error-text">
                                            {errors.CalculationType}
                                        </small>
                                    }


                                </div>



                                {

                                    form.CalculationType === "Fixed" &&

                                    <div className="field">


                                        <label>

                                            Default Amount

                                        </label>



                                        <input

                                            type="number"

                                            min={0}

                                            step="0.01"

                                            value={form.DefaultAmount}

                                            onChange={change("DefaultAmount")}

                                            className={errors.DefaultAmount ? "error-input" : ""}

                                        />


                                        {
                                            errors.DefaultAmount &&
                                            <small className="error-text">
                                                {errors.DefaultAmount}
                                            </small>
                                        }


                                    </div>

                                }



                                {

                                    form.CalculationType === "Percentage" &&

                                    <div className="field">


                                        <label>

                                            Percentage (%)

                                        </label>



                                        <input

                                            type="number"

                                            min={0}

                                            max={100}

                                            step="0.01"

                                            value={form.Percentage}

                                            onChange={change("Percentage")}

                                            className={errors.Percentage ? "error-input" : ""}

                                        />


                                        {
                                            errors.Percentage &&
                                            <small className="error-text">
                                                {errors.Percentage}
                                            </small>
                                        }


                                    </div>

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
                                        checked={form.IsTaxable}
                                        onChange={change("IsTaxable")}
                                    />

                                    Taxable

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

                                        form.SalaryComponentId

                                            ?

                                            "Update Component"

                                            :

                                            "Save Component"

                                    }


                                </button>


                            </div>
                        </form>



                    </div>



            }



        </div>



    )


}
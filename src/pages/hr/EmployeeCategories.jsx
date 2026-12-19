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

    CategoryId: null,

    CategoryName: "",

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




export default function EmployeeCategories() {



    const {
        getEmployeeCategories,
        createEmployeeCategory,
        updateEmployeeCategory
    } = useAuth();



    const [categories, setCategories] = useState([]);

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

        loadCategories(page);

        // eslint-disable-next-line react-hooks/exhaustive-deps

    }, [page]);




    const loadCategories = async (pageToLoad = page) => {


        setListLoading(true);


        const res = await getEmployeeCategories({ page: pageToLoad, pageSize });


        console.log("getEmployeeCategories raw response:", res);

        if (res?.data?.items?.[0]) {

            console.log("First category item:", res.data.items[0]);

            console.log("First category item keys:", Object.keys(res.data.items[0]));

        }


        if (res.success) {

            const payload = res.data;


            // Support either a plain array or a paged { items, totalCount, ... } shape

            if (Array.isArray(payload)) {

                setCategories(payload);

                setTotalCount(payload.length);

                setTotalPages(1);

            }

            else {

                setCategories(payload?.items || payload?.data || []);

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

            CategoryId: null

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

            CategoryId: item.categoryId,

            CategoryName: item.categoryName || "",

            Description: item.description || "",

            IsActive: item.isActive

        });


        setMode("form");

    };

    const validateForm = () => {

        let newErrors = {};

        if (!form.CategoryName.trim())
            newErrors.CategoryName = "Category Name is required";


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

            CategoryId: form.CategoryId,


            categoryName: form.CategoryName,

            description: form.Description,

            isActive: form.IsActive


        };


        console.log("Category save payload:", payload);


        let result;



        if (form.CategoryId) {


            result = await updateEmployeeCategory(payload);


        }

        else {


            result = await createEmployeeCategory(payload);


        }



        setLoading(false);




        if (result.success) {


            setToast({

                type: "success",

                message:

                    form.CategoryId

                        ?

                        "Category updated successfully"

                        :

                        "Category created successfully"


            });



            setMode("list");


            if (form.CategoryId) {

                loadCategories(page);

            }

            else if (page === 1) {

                loadCategories(1);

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

                        Employee Categories

                    </div>



                    <h1>

                        Manage <span>Categories</span>

                    </h1>


                    <p>

                        Create and manage employee category types

                    </p>



                </div>





                <button

                    className="tenant-btn"

                    onClick={openAdd}

                >


                    <Plus size={15} />

                    Add Category


                </button>



            </div>









            {

                mode === "list"


                    ?

                    <div className="tenant-card">


                        <div className="tenant-table-wrap"><table>


                            <thead>

                                <tr>

                                    <th>Category</th>

                                    <th>Description</th>

                                    <th>Status</th>

                                    <th>Action</th>


                                </tr>


                            </thead>



                            <tbody>


                                {

                                    categories.map(c => (


                                        <tr key={c.categoryId}>


                                            <td>

                                                <strong>

                                                    {c.categoryName}

                                                </strong>


                                            </td>



                                            <td>

                                                {c.description || "-"}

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

                                Loading categories...

                            </div>

                        }


                        {

                            !listLoading && categories.length === 0 &&

                            <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: "var(--c-ink-3)" }}>

                                No categories found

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

                                    ` · ${totalCount} categories`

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

                                form.CategoryId

                                    ?

                                    "Edit Category"

                                    :

                                    "Create Category"

                            }


                        </h2>




                        <form onSubmit={save}>


                            <div className="fields">


                                <div

                                    className="field"

                                >


                                    <label>

                                        Category Name

                                    </label>



                                    <input

                                        value={form.CategoryName || ""}

                                        onChange={change("CategoryName")}

                                        className={errors.CategoryName ? "error-input" : ""}

                                    />


                                    {
                                        errors.CategoryName &&
                                        <small className="error-text">
                                            {errors.CategoryName}
                                        </small>
                                    }



                                </div>



                            </div>



                            <div className="notes-field">


                                <label>

                                    Description

                                </label>



                                <textarea

                                    placeholder="Enter category description..."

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

                                        form.CategoryId

                                            ?

                                            "Update Category"

                                            :

                                            "Save Category"

                                    }


                                </button>


                            </div>
                        </form>



                    </div>



            }



        </div>



    )


}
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

  DepartmentId: null,

  BranchId: "",

  DepartmentCode: "",
  DepartmentName: "",

  DepartmentHeadId: "",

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




export default function DepartmentManagement() {



  const {
    getDepartments,
    createDepartment,
    updateDepartment,
    getBranches
  } = useAuth();



  const [departments, setDepartments] = useState([]);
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

    loadDepartments(page);

    // eslint-disable-next-line react-hooks/exhaustive-deps

  }, [page]);




  const loadDepartments = async (pageToLoad = page) => {


    setListLoading(true);


    const res = await getDepartments({ page: pageToLoad, pageSize });


    console.log("getDepartments raw response:", res);

    if (res?.data?.items?.[0]) {

      console.log("First department item:", res.data.items[0]);

      console.log("First department item keys:", Object.keys(res.data.items[0]));

    }


    if (res.success) {

      const payload = res.data;


      // Support either a plain array or a paged { items, totalCount, ... } shape

      if (Array.isArray(payload)) {

        setDepartments(payload);

        setTotalCount(payload.length);

        setTotalPages(1);

      }

      else {

        setDepartments(payload?.items || payload?.data || []);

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

      DepartmentId: null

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

      DepartmentId: item.departmentId,

      BranchId: item.branchId != null ? String(item.branchId) : "",


      DepartmentCode: item.departmentCode || "",

      DepartmentName: item.departmentName || "",


      DepartmentHeadId: item.departmentHeadId || "",


      Description: item.description || "",


      IsActive: item.isActive

    });


    setMode("form");

  };

  const validateForm = () => {

    let newErrors = {};

    if (!form.BranchId)
      newErrors.BranchId = "Branch is required";


    if (!form.DepartmentCode.trim())
      newErrors.DepartmentCode = "Department Code is required";


    if (!form.DepartmentName.trim())
      newErrors.DepartmentName = "Department Name is required";


    if (form.DepartmentHeadId.trim() && !GUID_REGEX.test(form.DepartmentHeadId.trim()))
      newErrors.DepartmentHeadId = "Enter a valid Employee ID (GUID), or leave blank";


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

      DepartmentId: form.DepartmentId,


      branchId: form.BranchId || null,


      departmentCode: form.DepartmentCode,

      departmentName: form.DepartmentName,


      departmentHeadId:

        GUID_REGEX.test((form.DepartmentHeadId || "").trim())

          ?

          form.DepartmentHeadId.trim()

          :

          null,


      description: form.Description,


      isActive: form.IsActive


    };


    console.log("Department save payload:", payload);


    let result;



    if (form.DepartmentId) {


      result = await updateDepartment(payload);


    }

    else {


      result = await createDepartment(payload);


    }



    setLoading(false);




    if (result.success) {


      setToast({

        type: "success",

        message:

          form.DepartmentId

            ?

            "Department updated successfully"

            :

            "Department created successfully"


      });



      setMode("list");


      if (form.DepartmentId) {

        loadDepartments(page);

      }

      else if (page === 1) {

        loadDepartments(1);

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

            Department Management

          </div>



          <h1>

            Manage <span>Departments</span>

          </h1>


          <p>

            Create and manage departments within each branch

          </p>



        </div>





        <button

          className="tenant-btn"

          onClick={openAdd}

        >


          <Plus size={15} />

          Add Department


        </button>



      </div>









      {

        mode === "list"


          ?

          <div className="tenant-card">


            <div className="tenant-table-wrap"><table>


              <thead>

                <tr>

                  <th>Department</th>

                  <th>Branch</th>

                  <th>Description</th>

                  <th>Status</th>

                  <th>Action</th>


                </tr>


              </thead>



              <tbody>


                {

                  departments.map(d => (


                    <tr key={d.departmentId}>


                      <td>

                        <strong>

                          {d.departmentName}

                        </strong>

                        <br />

                        <small>

                          {d.departmentCode}

                        </small>


                      </td>



                      <td>

                        {d.branchName || branchName(d.branchId)}

                      </td>




                      <td>

                        {d.description || "-"}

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

                Loading departments...

              </div>

            }


            {

              !listLoading && departments.length === 0 &&

              <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: "var(--c-ink-3)" }}>

                No departments found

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

                  ` · ${totalCount} departments`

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

                form.DepartmentId

                  ?

                  "Edit Department"

                  :

                  "Create Department"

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



                {

                  [


                    ["DepartmentCode", "Department Code"],

                    ["DepartmentName", "Department Name"],

                    ["DepartmentHeadId", "Department Head ID"]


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



              <div className="notes-field">


                <label>

                  Description

                </label>



                <textarea

                  placeholder="Enter department description..."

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

                    form.DepartmentId

                      ?

                      "Update Department"

                      :

                      "Save Department"

                  }


                </button>


              </div>
            </form>



          </div>



      }



    </div>



  )


}
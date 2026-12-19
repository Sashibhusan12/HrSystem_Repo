import React, { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Check,
  AlertCircle,
  Loader2,
  X,
  Plus,
  Edit3,
  Copy
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import "../../styles/tenant.css";


const INITIAL_FORM = {

  TenantId: null,

  CompanyName: "",
  CompanyEmail: "",
  CompanyPhone: "",
  Domain: "",


  DisplayName: "",
  Slug: "",

  MaxUsers: "",
  StorageLimitGB: "",

  PlanType: "",
  Region: "India",

  Notes: "",

  IsActive: true,
  IsTrial: false,
  CustomDomain: false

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




/** The new company's first login. The password can't be shown again, so this stays until it is closed. */
function NewLogin({ login, onClose }) {
  const [copied, setCopied] = useState(null); // null | true | false (copying failed)
  const panel = useRef(null);

  // Save is at the bottom of a long form, so bring the password into view.
  useEffect(() => {
    panel.current.focus({ preventScroll: true });
    panel.current.scrollIntoView({ block: "start" });
  }, [login]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Email: ${login.email}\nPassword: ${login.password}`);
      setCopied(true);
    } catch {
      setCopied(false); // needs https or localhost
    }
  };

  return (
    <section ref={panel} tabIndex={-1} className="tenant-card tenant-login" aria-labelledby="tenant-login-title">
      <h2 id="tenant-login-title">First login for {login.company}</h2>
      <p>
        Save this password now. It won't be shown again. Send it to the company's admin privately and ask them to change it after signing in.
        {!login.active && " The company is inactive, so they can't sign in until you make it active."}
      </p>
      <dl>
        <div><dt>Email</dt><dd>{login.email}</dd></div>
        <div><dt>Password</dt><dd className="tenant-login-password">{login.password}</dd></div>
      </dl>
      <div className="tenant-login-actions">
        <button type="button" className="tenant-btn" onClick={copy}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? "Copied" : "Copy login"}
        </button>
        <button type="button" className="cancel-btn" onClick={onClose}>I've saved it</button>
        <span role="status">{copied === false && "Couldn't copy. Select the text and copy it yourself."}</span>
      </div>
    </section>
  );
}

export default function TenantManagement() {



  const {
    getTenants,
    createTenant,
    updateTenant,
    getPlans
  } = useAuth();



  const [tenants, setTenants] = useState([]);
  const [plans, setPlans] = useState([]);

  const [form, setForm] = useState(INITIAL_FORM);

  const [mode, setMode] = useState("list");

  const [loading, setLoading] = useState(false);

  const [toast, setToast] = useState(null);

  const [newLogin, setNewLogin] = useState(null);

  const [errors, setErrors] = useState({});



  useEffect(() => {

    const load = async () => {

      await loadPlans();

      await loadTenants();

    };

    load();

  }, []);




  const loadTenants = async () => {


    const res = await getTenants();


    if (res.success) {

      setTenants(res.data || []);

    }


  };

  const loadPlans = async () => {

    const res = await getPlans();

    if (res.success) {
      setPlans(res.data || []);
    }
    console.log("Load Plans:", res);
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


      // Only one can be selected
      if (field === "IsTrial" && value === true) {
        updated.CustomDomain = false;
      }


      if (field === "CustomDomain" && value === true) {
        updated.IsTrial = false;
      }


      return updated;

    });

  };

  const openAdd = () => {


    setForm({

      ...INITIAL_FORM,

      TenantId: null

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

      TenantId: item.tenantId,


      CompanyName: item.companyName || "",

      CompanyEmail: item.companyEmail || "",

      CompanyPhone: item.companyPhone || "",

      Domain: item.domain || "",


      DisplayName: item.displayName || "",

      Slug: item.slug || "",


      MaxUsers: item.maxUsers || "",

      StorageLimitGB: item.storageLimitGB || "",


      // FIX
      PlanType: item.planType || "",


      Region: item.region || "India",


      Notes: item.notes || "",


      IsActive: item.isActive,


      IsTrial: item.isTrial,


      CustomDomain: item.customDomain

    });


    setMode("form");

  };

  const validateForm = () => {

    let newErrors = {};

    if (!form.CompanyName.trim())
      newErrors.CompanyName = "Company Name is required";


    if (!form.DisplayName.trim())
      newErrors.DisplayName = "Display Name is required";


    if (!form.CompanyEmail.trim())
      newErrors.CompanyEmail = "Email is required";

    else if (!/^\S+@\S+\.\S+$/.test(form.CompanyEmail))
      newErrors.CompanyEmail = "Invalid email format";


    if (!form.CompanyPhone.trim())
      newErrors.CompanyPhone = "Phone is required";

    else if (!/^[0-9]{10}$/.test(form.CompanyPhone))
      newErrors.CompanyPhone = "Enter valid 10 digit phone number";


    if (!form.Domain.trim())
      newErrors.Domain = "Domain is required";


    if (!form.MaxUsers)
      newErrors.MaxUsers = "Max Users is required";

    else if (Number(form.MaxUsers) <= 0)
      newErrors.MaxUsers = "Max Users must be greater than 0";


    if (!form.PlanType)
      newErrors.PlanType = "Plan Type is required";


    if (!form.Region)
      newErrors.Region = "Region is required";


    // Trial and Custom Domain validation
    if (!form.IsTrial && !form.CustomDomain)
      newErrors.Type =
        "Please select either Trial or Custom Domain";


    if (form.IsTrial && form.CustomDomain)
      newErrors.Type =
        "You can select only one: Trial or Custom Domain";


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

      TenantId: form.TenantId,


      companyName: form.CompanyName,


      companyEmail: form.CompanyEmail,


      companyPhone: form.CompanyPhone,


      domain: form.Domain,


      displayName: form.DisplayName,


      slug: form.Slug,


      maxUsers:

        form.MaxUsers

          ?

          Number(form.MaxUsers)

          :

          null,


      storageLimitGB:

        form.StorageLimitGB

          ?

          Number(form.StorageLimitGB)

          :

          null,

      planType: form.PlanType,
      region: form.Region,


      notes: form.Notes,


      isActive: form.IsActive,


      isTrial: form.IsTrial,


      customDomain: form.CustomDomain


    };





    let result;



    if (form.TenantId) {


      result = await updateTenant(payload);


    }

    else {


      result = await createTenant(payload);


    }



    setLoading(false);




    if (result.success) {


      setToast({

        type: "success",

        message:

          form.TenantId

            ?

            "Tenant updated successfully"

            :

            "Tenant created successfully"


      });



      if (!form.TenantId && result.data?.temporaryPassword) {
        setNewLogin({
          company: result.data.companyName,
          email: result.data.companyEmail,
          password: result.data.temporaryPassword,
          active: result.data.isActive
        });
      }


      setMode("list");


      loadTenants();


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







      {newLogin && <NewLogin login={newLogin} onClose={() => setNewLogin(null)} />}

      <div className="tenant-header">


        <div>


          <div className="tenant-eyebrow">

            <Sparkles size={12} />

            Tenant Management

          </div>



          <h1>

            Manage <span>Tenants</span>

          </h1>


          <p>

            Create and manage SaaS company accounts

          </p>



        </div>





        <button

          className="tenant-btn"

          onClick={openAdd}

        >


          <Plus size={15} />

          Add Tenant


        </button>



      </div>









      {

        mode === "list"


          ?

          <div className="tenant-card">


            <div className="tenant-table-wrap"><table>


              <thead>

                <tr>

                  <th>Company</th>

                  <th>Email</th>

                  <th>Plan</th>

                  <th>Users</th>

                  <th>Status</th>

                  <th>Action</th>


                </tr>


              </thead>



              <tbody>


                {

                  tenants.map(t => (


                    <tr key={t.tenantId}>


                      <td>

                        <strong>

                          {t.companyName}

                        </strong>

                        <br />

                        <small>

                          {t.domain}

                        </small>


                      </td>



                      <td>

                        {t.companyEmail}

                      </td>




                      <td>

                        <span className="plan">

                          {t.planType}

                        </span>


                      </td>




                      <td>

                        {t.maxUsers || "-"}

                      </td>




                      <td>


                        <span className={

                          t.isActive

                            ?

                            "active"

                            :

                            "inactive"

                        }>


                          {

                            t.isActive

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

                          onClick={() => openEdit(t)}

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


          </div>



          :





          <div className="tenant-form-card">


            <h2>


              {

                form.TenantId

                  ?

                  "Edit Tenant"

                  :

                  "Create Tenant"

              }


            </h2>




            <form onSubmit={save}>


              <div className="fields">


                {

                  [


                    ["CompanyName", "Company Name"],

                    ["DisplayName", "Display Name"],

                    ["CompanyEmail", "Email"],

                    ["CompanyPhone", "Phone"],

                    ["Domain", "Domain"],

                    ["Slug", "Slug"],

                    ["MaxUsers", "Max Users"],

                    ["StorageLimitGB", "Storage GB"]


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



                <div className="field">


                  <label>

                    Plan Type

                  </label>
                  <select

                    value={form.PlanType}

                    onChange={change("PlanType")}

                  >

                    <option value="">
                      Select Plan
                    </option>


                    {
                      plans.map(plan => (

                        <option
                          key={plan.planName}
                          value={plan.planName}
                        >

                          {plan.planName}
                          (₹{plan.price})

                        </option>

                      ))

                    }

                  </select>
                  {
                    errors.PlanType &&
                    <small className="error-text">
                      {errors.PlanType}
                    </small>
                  }


                </div>





                <div className="field">


                  <label>

                    Region

                  </label>


                  <select

                    value={form.Region}

                    onChange={change("Region")}

                  >


                    <option>

                      India

                    </option>


                    <option>

                      US

                    </option>


                  </select>


                </div>



              </div>








              <div className="notes-field">


                <label>

                  Notes

                </label>



                <textarea

                  placeholder="Enter tenant notes..."

                  value={form.Notes || ""}

                  onChange={change("Notes")}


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
                    checked={form.IsTrial}
                    onChange={(e) => {

                      setForm(prev => ({

                        ...prev,

                        IsTrial: e.target.checked,

                        CustomDomain: false

                      }));

                    }}
                  />

                  Trial

                </label>



                <label>

                  <input
                    type="checkbox"
                    checked={form.CustomDomain}
                    onChange={(e) => {

                      setForm(prev => ({

                        ...prev,

                        CustomDomain: e.target.checked,

                        IsTrial: false

                      }));

                    }}
                  />

                  Custom Domain

                </label>


              </div>


              {
                form.IsTrial && form.CustomDomain === false &&
                <small style={{ color: "var(--c-green)" }}>
                  Trial selected
                </small>
              }


              {
                form.CustomDomain && form.IsTrial === false &&
                <small style={{ color: "var(--c-sky)" }}>
                  Custom Domain selected
                </small>
              }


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

                    form.TenantId

                      ?

                      "Update Tenant"

                      :

                      "Save Tenant"

                  }


                </button>


              </div>
            </form>



          </div>



      }



    </div>



  )


}